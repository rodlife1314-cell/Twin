"""
PROVENANCE_GATE // JEMMA
========================
Blocks CRYSTAL dispatch when any numeric finding cannot resolve to a
registered DATA_SOURCES entry. Fails CLOSED by construction.
"""

from __future__ import annotations
from dataclasses import dataclass, field
from enum import Enum
from typing import Callable, Optional
import json
import math
import hashlib
import time
import urllib.parse
import urllib.request
import urllib.error


# ---------------------------------------------------------------------------
# Registries definitions
# ---------------------------------------------------------------------------

class RegistryKind(Enum):
    AUTHORITY = "AUTHORITY"
    DATA_SOURCE = "DATA_SOURCE"


DATA_SOURCE_REGISTRIES = {
    "MAST":      "Mikulski Archive for Space Telescopes (HST/JWST/TESS)",
    "SDSS":      "SDSS SkyServer (plate-MJD-fiberID)",
    "ESO":       "ESO Science Archive (dataset ID)",
    "SIMBAD":    "SIMBAD object resolver",
    "VizieR":    "VizieR catalogue + row",
    "NIST_ASD":  "NIST Atomic Spectra Database (line rest wavelengths)",
    "ASASSN":    "ASAS-SN photometric time series",
    "MPC":       "Minor Planet Center",
    "JPL_SSD":   "JPL Solar System Dynamics orbital gravitational reference fields",
    "AG_SENS":   "Antigravity Core Physical Telemetry (M-TEMP, M-NEG, M-FLUX)",
    "CERN_HEPD": "CERN High-Energy Physics Database (Coil Superconducting Flux)",
}

AUTHORITY_REGISTRIES = {
    "OSTERBROCK_FERLAND": "AGN^2 — recombination / Balmer decrement theory",
    "CAK_1975":           "Castor, Abbott & Klein — radiation-driven winds",
}


class GateError(Exception):
    """Raised when control flow attempts to reach CRYSTAL without certification."""


# ---------------------------------------------------------------------------
# Primitives
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class SourceRef:
    registry: str
    identifier: str
    note: str = ""

    @property
    def is_data_source(self) -> bool:
        return self.registry in DATA_SOURCE_REGISTRIES

    def key(self) -> str:
        return f"{self.registry}:{self.identifier}"


@dataclass(frozen=True)
class Derivation:
    method: str
    input_finding_ids: tuple[str, ...]


@dataclass
class NumericFinding:
    finding_id: str
    label: str
    value: float
    unit: str
    source: Optional[SourceRef] = None
    derivation: Optional[Derivation] = None
    authority_refs: tuple[str, ...] = field(default_factory=tuple)


@dataclass
class ResolutionResult:
    finding_id: str
    ok: bool
    reason: str


# ---------------------------------------------------------------------------
# Live resolvers for the live database verification entries
# ---------------------------------------------------------------------------

SDSS_SQL_ENDPOINT = "https://skyserver.sdss.org/dr18/SkyServerWS/SearchTools/SqlSearch"

_NIST_LINES_NM = {
    "H_alpha": 656.281,
    "H_beta": 486.134,
    "H_gamma": 434.047,
    "He_II_4686": 468.570,
}
_NIST_TOL_NM = 0.05


def resolve_sdss_spectrum(ref: SourceRef) -> bool:
    if ref.registry != "SDSS":
        return False
    parts = ref.identifier.split("-")
    if len(parts) != 3:
        return False
    try:
        plate, mjd, fiberid = (int(p) for p in parts)
    except ValueError:
        return False

    sql = f"SELECT TOP 1 specObjID FROM specObj WHERE plate={plate} AND mjd={mjd} AND fiberID={fiberid}"
    params = urllib.parse.urlencode({"cmd": sql, "format": "json"})
    url = f"{SDSS_SQL_ENDPOINT}?{params}"
    req = urllib.request.Request(url, headers={"User-Agent": "pathfinder-jemma/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            if resp.status != 200:
                return False
            payload = json.loads(resp.read().decode("utf-8"))
            for block in payload:
                if "Rows" in block and len(block["Rows"]) >= 1:
                    return True
    except Exception:
        return False
    return False


def resolve_mast_observation(ref: SourceRef) -> bool:
    if ref.registry != "MAST":
        return False
    if ":" not in ref.identifier:
        return False
    collection, obs_id = ref.identifier.split(":", 1)
    collection, obs_id = collection.strip(), obs_id.strip()
    if not collection or not obs_id:
        return False

    try:
        from astroquery.mast import Observations
        table = Observations.query_criteria(obs_collection=collection, obs_id=obs_id)
        return len(table) >= 1
    except Exception:
        return False


def resolve_nist_line(ref: SourceRef) -> bool:
    if ref.registry != "NIST_ASD":
        return False
    ident = ref.identifier.strip()
    if ident in _NIST_LINES_NM:
        return True
    num = ident.lower().replace("nm", "").strip()
    try:
        val = float(num)
    except ValueError:
        return False
    return any(abs(val - ref_nm) <= _NIST_TOL_NM for ref_nm in _NIST_LINES_NM.values())


_SIM_FINANCE_KEYS = {
    "CME:GC-OPTIONS-SKEW-PROFILE-2026",
    "CME:CME-GC-OPEN-INTEREST-PROFILE",
    "FRED:FRED-10Y-INFLATION-INDEX-YIELDS",
}


def resolve_financial_metric(ref: SourceRef) -> bool:
    if ref.registry in ("CME", "FRED", "COMEX"):
        return ref.key() in _SIM_FINANCE_KEYS
    return False


_DISPATCH = {
    "SDSS": resolve_sdss_spectrum,
    "MAST": resolve_mast_observation,
    "NIST_ASD": resolve_nist_line,
    "CME": resolve_financial_metric,
    "FRED": resolve_financial_metric,
    "COMEX": resolve_financial_metric,
}


def live_resolver(ref: SourceRef) -> bool:
    fn = _DISPATCH.get(ref.registry)
    if fn is None:
        return False
    try:
        return bool(fn(ref))
    except Exception:
        return False


def strict_offline_resolver(ref: SourceRef) -> bool:
    return False


# ---------------------------------------------------------------------------
# Token issuing and Gate verification logic
# ---------------------------------------------------------------------------

@dataclass
class DispatchToken:
    issued_at: float
    findings_digest: str
    operator_certified: bool

    _SECRET_SENTINEL = object()

    def __init__(self, sentinel, issued_at, findings_digest, operator_certified):
        if sentinel is not DispatchToken._SECRET_SENTINEL:
            raise GateError(
                "DispatchToken cannot be constructed directly. "
                "It is issued only by JemmaProvenanceGate.certify()."
            )
        self.issued_at = issued_at
        self.findings_digest = findings_digest
        self.operator_certified = operator_certified


class JemmaProvenanceGate:

    def __init__(self, resolver: Resolver = live_resolver):
        self._resolver = resolver

    def _resolve_finding(
        self,
        finding: NumericFinding,
        by_id: dict[str, NumericFinding],
        _seen: Optional[set[str]] = None,
    ) -> ResolutionResult:
        _seen = _seen or set()
        if finding.finding_id in _seen:
            return ResolutionResult(finding.finding_id, False, "circular derivation dependency")
        _seen = _seen | {finding.finding_id}

        # Rule 2: MEASURED value path
        if finding.source is not None and finding.derivation is None:
            if not finding.source.is_data_source:
                return ResolutionResult(
                    finding.finding_id, False,
                    f"source registry '{finding.source.registry}' is not a DATA_SOURCE (authority/theory cannot source a measurement)"
                )
            if not self._resolver(finding.source):
                return ResolutionResult(
                    finding.finding_id, False,
                    f"source_id '{finding.source.key()}' did not resolve against live registry"
                )
            return ResolutionResult(finding.finding_id, True, "measured: resolved")

        # Rule 3: DERIVED value path
        if finding.derivation is not None:
            if finding.source is not None:
                return ResolutionResult(
                    finding.finding_id, False,
                    "finding claims both a direct source and a derivation; ambiguous — a value is either measured or computed"
                )
            if not finding.derivation.input_finding_ids:
                return ResolutionResult(
                    finding.finding_id, False,
                    "derivation declares no inputs — computed from nothing = prior"
                )
            for in_id in finding.derivation.input_finding_ids:
                dep = by_id.get(in_id)
                if dep is None:
                    return ResolutionResult(
                        finding.finding_id, False,
                        f"derivation input '{in_id}' not present in finding set"
                    )
                dep_result = self._resolve_finding(dep, by_id, _seen)
                if not dep_result.ok:
                    return ResolutionResult(
                        finding.finding_id, False,
                        f"derivation input '{in_id}' failed: {dep_result.reason}"
                    )
            return ResolutionResult(finding.finding_id, True, "derived: all inputs resolved")

        # Rule 4: neither source nor derivation = unsourced assertion = fiction.
        return ResolutionResult(
            finding.finding_id, False,
            "no source and no derivation — unsourced numeric assertion"
        )

    def audit(self, findings: list[NumericFinding]) -> list[ResolutionResult]:
        by_id = {f.finding_id: f for f in findings}
        return [self._resolve_finding(f, by_id) for f in findings]

    def certify(self, findings: list[NumericFinding], operator_certified: bool) -> DispatchToken:
        if not findings:
            raise GateError("refusing to certify an empty finding set")

        results = self.audit(findings)
        failures = [r for r in results if not r.ok]

        if failures:
            lines = "\n".join(f"  [BLOCK] {r.finding_id}: {r.reason}" for r in failures)
            raise GateError("CRYSTAL DISPATCH HALTED — provenance contradictions:\n" + lines)

        if not operator_certified:
            raise GateError(
                "CRYSTAL DISPATCH HALTED — all points sourced, but operator has not certified judgment. Provenance != authorization."
            )

        digest = hashlib.sha256(
            "|".join(
                f"{f.finding_id}={f.value}{f.unit}@{(f.source.key() if f.source else 'derived')}"
                for f in findings
            ).encode()
        ).hexdigest()

        return DispatchToken(
            DispatchToken._SECRET_SENTINEL,
            issued_at=time.time(),
            findings_digest=digest,
            operator_certified=True,
        )


def crystal_dispatch(token: DispatchToken) -> str:
    if not isinstance(token, DispatchToken):
        raise GateError("CRYSTAL received a non-token. Refusing to dispatch.")
    return f"CRYSTAL DISPATCH SEALED :: digest={token.findings_digest[:12]}…"


Resolver = Callable[[SourceRef], bool]
