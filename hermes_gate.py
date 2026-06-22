"""
JEMMA // THREE-BINDING HERMES CONTRACT
======================================
Outer enforcement layer over the existing provenance gate. Does NOT redesign
Pathfinder: the inner JemmaProvenanceGate.certify() remains the provenance
choke point. This layer adds HERMES transport integrity around it.

THE UPGRADE IS NOT "MORE NVIDIA". It is transport integrity enforcement.

INVARIANT 1 — three-binding
    A numeric finding is invalid unless source_id, packet_id, and evidence_id
    all exist, all resolve, and evidence_id belongs to / derives from the same
    source registry chain as source_id, and packet_id matches the active
    custody packet. Accelerated transforms must preserve all three.

INVARIANT 2 — ledger certification
    Every accelerated output records: model_id, caller_role, call_purpose,
    input_hash, output_hash, timestamp, acceleration_provider, cert_status.

INVARIANT 3 — SIMON / JEMMA separation
    SIMON synthesis and JEMMA challenge must be DISTINCT call events with
    distinct call_ids and distinct output_hashes. JEMMA may not certify or
    clear an output produced by the same call event it challenged. Collapse
    of synthesis and challenge into one call event => fail closed.

DOCTRINE LINE
    HERMES may accelerate movement. The Resolver alone certifies provenance.
    JEMMA challenges interpretation. OCTAGON governs use. The Operator decides
    action. Acceleration != Authority.
"""

from __future__ import annotations
from dataclasses import dataclass, field
from enum import Enum
from typing import Callable, Optional
import hashlib
import time

from provenance_gate import (
    JemmaProvenanceGate, NumericFinding, SourceRef, GateError, DispatchToken,
    crystal_dispatch,
)


# ---------------------------------------------------------------------------
# Roles. Caller role is recorded on every accelerated call and is the axis on
# which SIMON/JEMMA separation is enforced.
# ---------------------------------------------------------------------------

class CallerRole(Enum):
    AETHER = "AETHER"      # inquiry capture — no value authority
    RAPIDS = "RAPIDS"      # field structure — may reduce, must not invent
    HERMES = "HERMES"      # transport/retrieval/transform/accelerate
    SIMON = "SIMON"        # synthesis / interpretation (NOT fact)
    JEMMA = "JEMMA"        # adversarial challenge (cannot clear its own output)
    OCTAGON = "OCTAGON"    # governance — deterministic, operator-bound
    LEDGER = "LEDGER"      # append-only history
    OPERATOR = "OPERATOR"  # final authority


# ---------------------------------------------------------------------------
# Evidence registry. Distinct from the DATA_SOURCE registries: a source_id says
# "this catalog entry exists"; an evidence_id says "this specific evidence
# record (the retrieved artifact / packet payload) exists and is bound to that
# source". Both must resolve, and the evidence must chain to the same source.
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class EvidenceRef:
    """A claim that a specific evidence record backs a value."""
    evidence_id: str
    source_chain: str   # the source registry:identifier this evidence derives from

    def key(self) -> str:
        return f"EVID:{self.evidence_id}"


# Resolver contracts. Each returns True ONLY on a confirmed registry hit, and
# fails closed (False) on any error. Same posture as the source resolver.
EvidenceResolver = Callable[[EvidenceRef], bool]
PacketResolver = Callable[[str], bool]   # packet_id -> is this the active custody packet?


def strict_offline_evidence_resolver(ref: EvidenceRef) -> bool:
    return False


def strict_offline_packet_resolver(packet_id: str) -> bool:
    return False


# ---------------------------------------------------------------------------
# The three-binding wrapper around a NumericFinding. The existing NumericFinding
# is untouched; we attach transport bindings alongside it.
# ---------------------------------------------------------------------------

@dataclass
class BoundFinding:
    """A NumericFinding plus its HERMES transport bindings."""
    finding: NumericFinding
    packet_id: Optional[str] = None
    evidence: Optional[EvidenceRef] = None
    # which call event produced this value, if it came from an accelerated call
    produced_by_call_id: Optional[str] = None


# ---------------------------------------------------------------------------
# Ledger. Append-only. NVIDIA may not rewrite history; only append metadata.
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class LedgerEntry:
    call_id: str
    model_id: str
    caller_role: str
    call_purpose: str
    input_hash: str
    output_hash: str
    timestamp: float
    acceleration_provider: Optional[str]   # e.g. "NVIDIA", or None if unaccelerated
    certification_status: str              # "CERTIFIED" | "BLOCKED" | "RECORDED"


class Ledger:
    """Append-only. No method mutates or removes an existing entry."""
    def __init__(self):
        self._entries: list[LedgerEntry] = []

    def append(self, entry: LedgerEntry) -> None:
        self._entries.append(entry)

    def entries(self) -> tuple[LedgerEntry, ...]:
        return tuple(self._entries)

    def output_hashes(self) -> set[str]:
        return {e.output_hash for e in self._entries}

    def call_ids(self) -> set[str]:
        return {e.call_id for e in self._entries}


def hash_payload(payload: str) -> str:
    return hashlib.sha256(payload.encode()).hexdigest()


# ---------------------------------------------------------------------------
# Accelerated call record — what SIMON or JEMMA submits when it used HERMES/NVIDIA.
# ---------------------------------------------------------------------------

@dataclass
class AcceleratedCall:
    call_id: str
    caller_role: CallerRole
    call_purpose: str
    model_id: str
    input_payload: str
    output_payload: str
    acceleration_provider: Optional[str] = "NVIDIA"

    def input_hash(self) -> str:
        return hash_payload(self.input_payload)

    def output_hash(self) -> str:
        return hash_payload(self.output_payload)


# ---------------------------------------------------------------------------
# THE HERMES GATE
# ---------------------------------------------------------------------------

class HermesContractError(GateError):
    """Raised when transport integrity or call separation is violated."""


class HermesContractGate:
    """
    Wraps the inner provenance gate. Order of enforcement at certify():
      1. SIMON/JEMMA call separation across the submitted accelerated calls.
      2. Three-binding check on every finding (source + packet + evidence,
         all resolve, evidence chains to source, packet is active).
      3. Inner provenance gate (the existing certify()) on the raw findings.
      4. Operator certification.
      5. Ledger append with full metadata + output hashes.
    Any failure halts and nothing reaches CRYSTAL.
    """

    def __init__(
        self,
        provenance_gate: JemmaProvenanceGate,
        evidence_resolver: EvidenceResolver = strict_offline_evidence_resolver,
        packet_resolver: PacketResolver = strict_offline_packet_resolver,
        ledger: Optional[Ledger] = None,
    ):
        self._inner = provenance_gate
        self._resolve_evidence = evidence_resolver
        self._resolve_packet = packet_resolver
        self.ledger = ledger or Ledger()

    # -- invariant 3: SIMON / JEMMA separation ----------------------------

    def _check_call_separation(self, calls: list[AcceleratedCall]) -> None:
        synthesis = [c for c in calls if c.caller_role is CallerRole.SIMON]
        challenge = [c for c in calls if c.caller_role is CallerRole.JEMMA]

        # distinct call_ids overall
        ids = [c.call_id for c in calls]
        if len(ids) != len(set(ids)):
            raise HermesContractError(
                "HALT — duplicate call_id across accelerated calls; "
                "call events must be uniquely identified."
            )

        # no SIMON call shares an output_hash with any JEMMA call: if they do,
        # synthesis and challenge collapsed into the same compute event.
        syn_out = {c.output_hash() for c in synthesis}
        chl_out = {c.output_hash() for c in challenge}
        shared = syn_out & chl_out
        if shared:
            raise HermesContractError(
                "HALT — SIMON synthesis and JEMMA challenge share an output "
                "hash. JEMMA cannot clear its own output. Synthesis and "
                "challenge must be distinct call events."
            )

        # a single call_id may not carry both roles (collapse by id)
        by_id: dict[str, set] = {}
        for c in calls:
            by_id.setdefault(c.call_id, set()).add(c.caller_role)
        for cid, roles in by_id.items():
            if CallerRole.SIMON in roles and CallerRole.JEMMA in roles:
                raise HermesContractError(
                    f"HALT — call_id '{cid}' acts as both SIMON and JEMMA. "
                    "Collapse of synthesis and challenge into one call event."
                )

    # -- invariant 1: three-binding ---------------------------------------

    def _check_bindings(self, bound: BoundFinding) -> None:
        f = bound.finding

        # only MEASURED findings carry direct bindings; DERIVED findings inherit
        # provenance through their inputs (checked by the inner gate). But a
        # derived finding must still ride an active packet.
        if bound.packet_id is None:
            raise HermesContractError(
                f"HALT — finding '{f.finding_id}' has no packet_id; "
                "not bound to a custody packet."
            )
        if not self._resolve_packet(bound.packet_id):
            raise HermesContractError(
                f"HALT — finding '{f.finding_id}' packet_id "
                f"'{bound.packet_id}' is not the active custody packet."
            )

        # measured findings additionally require resolving evidence chained to source
        if f.source is not None and f.derivation is None:
            if bound.evidence is None:
                raise HermesContractError(
                    f"HALT — measured finding '{f.finding_id}' has no "
                    "evidence_id; source_id alone is insufficient."
                )
            if not self._resolve_evidence(bound.evidence):
                raise HermesContractError(
                    f"HALT — evidence_id '{bound.evidence.evidence_id}' for "
                    f"'{f.finding_id}' did not resolve against evidence registry."
                )
            # evidence must chain to the SAME source the finding claims
            if bound.evidence.source_chain != f.source.key():
                raise HermesContractError(
                    f"HALT — evidence chain mismatch on '{f.finding_id}': "
                    f"evidence derives from '{bound.evidence.source_chain}' "
                    f"but finding claims source '{f.source.key()}'. "
                    "An accelerated transform may have swapped a binding."
                )

    # -- the certification choke point ------------------------------------

    def certify(
        self,
        bound_findings: list[BoundFinding],
        accelerated_calls: list[AcceleratedCall],
        operator_certified: bool,
        active_packet_id: str,
    ) -> DispatchToken:
        if not bound_findings:
            raise HermesContractError("refusing to certify empty finding set")

        # 1. call separation first — cheapest, and a structural violation
        self._check_call_separation(accelerated_calls)

        # 2. three-binding on every finding; all must ride the active packet
        for bf in bound_findings:
            if bf.packet_id != active_packet_id:
                raise HermesContractError(
                    f"HALT — finding '{bf.finding.finding_id}' packet_id "
                    f"'{bf.packet_id}' != active custody packet "
                    f"'{active_packet_id}'."
                )
            self._check_bindings(bf)

        # 3. inner provenance gate on the raw findings (existing choke point)
        raw = [bf.finding for bf in bound_findings]
        try:
            token = self._inner.certify(raw, operator_certified=operator_certified)
        except GateError:
            # record the blocked attempt to the ledger before re-raising
            self._record_calls(accelerated_calls, "BLOCKED")
            raise

        # 5. success — append ledger metadata for every accelerated call
        self._record_calls(accelerated_calls, "CERTIFIED")
        return token

    def _record_calls(self, calls: list[AcceleratedCall], status: str) -> None:
        now = time.time()
        for c in calls:
            self.ledger.append(LedgerEntry(
                call_id=c.call_id,
                model_id=c.model_id,
                caller_role=c.caller_role.value,
                call_purpose=c.call_purpose,
                input_hash=c.input_hash(),
                output_hash=c.output_hash(),
                timestamp=now,
                acceleration_provider=c.acceleration_provider,
                certification_status=status,
            ))
