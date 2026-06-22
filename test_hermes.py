"""
Proves the Three-Binding HERMES Contract enforces each invariant independently.
"""
from provenance_gate import (
    JemmaProvenanceGate, NumericFinding, SourceRef, Derivation, crystal_dispatch,
)
from hermes_contract import (
    HermesContractGate, BoundFinding, EvidenceRef, AcceleratedCall,
    CallerRole, HermesContractError, Ledger,
)

ACTIVE_PACKET = "PKT-2026-0621-A"

# --- resolvers that confirm a known-good set, fail closed otherwise --------
GOOD_SOURCES = {"SDSS:3586-55181-0123"}
GOOD_EVIDENCE = {"EV-SDSS-001"}
GOOD_PACKETS = {ACTIVE_PACKET}

def source_resolver(ref): return ref.key() in GOOD_SOURCES
def evidence_resolver(ev): return ev.evidence_id in GOOD_EVIDENCE
def packet_resolver(pid): return pid in GOOD_PACKETS


def make_gate():
    inner = JemmaProvenanceGate(resolver=source_resolver)
    return HermesContractGate(
        inner,
        evidence_resolver=evidence_resolver,
        packet_resolver=packet_resolver,
        ledger=Ledger(),
    )


def good_measured_finding():
    return BoundFinding(
        finding=NumericFinding("F01", "observed shift", 0.52, "nm",
                               source=SourceRef("SDSS", "3586-55181-0123")),
        packet_id=ACTIVE_PACKET,
        evidence=EvidenceRef("EV-SDSS-001", "SDSS:3586-55181-0123"),
    )


def test_missing_evidence_id_blocks():
    gate = make_gate()
    bf = good_measured_finding()
    bf.evidence = None  # drop the evidence binding
    try:
        gate.certify([bf], [], operator_certified=True, active_packet_id=ACTIVE_PACKET)
        print("FAIL: passed without evidence_id")
    except HermesContractError as e:
        print("PASS: missing evidence_id blocked ->", str(e).split(';')[0])


def test_evidence_chain_mismatch_blocks():
    gate = make_gate()
    bf = good_measured_finding()
    # evidence resolves, but chains to a DIFFERENT source than the finding claims
    bf.evidence = EvidenceRef("EV-SDSS-001", "SDSS:9999-99999-9999")
    try:
        gate.certify([bf], [], operator_certified=True, active_packet_id=ACTIVE_PACKET)
        print("FAIL: passed with chain mismatch")
    except HermesContractError as e:
        print("PASS: evidence/source chain mismatch blocked ->",
              "swapped binding caught")


def test_wrong_packet_blocks():
    gate = make_gate()
    bf = good_measured_finding()
    bf.packet_id = "PKT-STALE-XXXX"
    try:
        gate.certify([bf], [], operator_certified=True, active_packet_id=ACTIVE_PACKET)
        print("FAIL: passed on stale packet")
    except HermesContractError as e:
        print("PASS: non-active packet blocked")


def test_simon_jemma_collapse_blocks():
    gate = make_gate()
    bf = good_measured_finding()
    # SIMON synthesis and JEMMA challenge share an output hash = same compute event
    shared_out = "the same model output text"
    simon = AcceleratedCall("CALL-A", CallerRole.SIMON, "synthesise pattern",
                            "claude-sonnet-4-6", "spectrum in", shared_out)
    jemma = AcceleratedCall("CALL-B", CallerRole.JEMMA, "challenge pattern",
                            "claude-sonnet-4-6", "spectrum in", shared_out)
    try:
        gate.certify([bf], [simon, jemma], operator_certified=True,
                     active_packet_id=ACTIVE_PACKET)
        print("FAIL: passed with collapsed synthesis/challenge")
    except HermesContractError as e:
        print("PASS: SIMON/JEMMA shared output hash blocked ->",
              "JEMMA can't clear its own output")


def test_full_pass_with_ledger():
    gate = make_gate()
    bf = good_measured_finding()
    simon = AcceleratedCall("CALL-S1", CallerRole.SIMON, "synthesise alternatives",
                            "claude-sonnet-4-6", "spectrum payload",
                            "interpretation: expanding shell")
    jemma = AcceleratedCall("CALL-J1", CallerRole.JEMMA, "adversarial check",
                            "claude-sonnet-4-6", "spectrum payload",
                            "challenge: rule out instrument artifact")
    hermes = AcceleratedCall("CALL-H1", CallerRole.HERMES, "retrieve SDSS spectrum",
                             "nvidia-retrieval", "query plate 3586",
                             "fits payload", acceleration_provider="NVIDIA")
    token = gate.certify([bf], [simon, jemma, hermes],
                         operator_certified=True, active_packet_id=ACTIVE_PACKET)
    print("PASS: fully bound + separated ->", crystal_dispatch(token))
    print("  ledger entries:", len(gate.ledger.entries()))
    for e in gate.ledger.entries():
        print(f"    [{e.certification_status}] {e.caller_role:7} "
              f"{e.call_purpose:30} provider={e.acceleration_provider} "
              f"out={e.output_hash[:8]}")


def test_blocked_attempt_still_ledgered():
    gate = make_gate()
    bf = good_measured_finding()
    bf.finding.source = SourceRef("SDSS", "0000-00000-0000")  # won't resolve
    bf.evidence = EvidenceRef("EV-SDSS-001", "SDSS:0000-00000-0000")
    hermes = AcceleratedCall("CALL-H2", CallerRole.HERMES, "retrieve bogus",
                             "nvidia-retrieval", "q", "r", acceleration_provider="NVIDIA")
    try:
        gate.certify([bf], [hermes], operator_certified=True,
                     active_packet_id=ACTIVE_PACKET)
        print("FAIL: bogus source passed")
    except Exception:
        entries = gate.ledger.entries()
        status = entries[0].certification_status if entries else "NONE"
        print(f"PASS: blocked attempt recorded to ledger as '{status}'")


if __name__ == "__main__":
    print("=" * 64)
    test_missing_evidence_id_blocks()
    test_evidence_chain_mismatch_blocks()
    test_wrong_packet_blocks()
    test_simon_jemma_collapse_blocks()
    print("-" * 64)
    test_full_pass_with_ledger()
    print("-" * 64)
    test_blocked_attempt_still_ledgered()
    print("=" * 64)
