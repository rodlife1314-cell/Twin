"""
REMOVE-ROD JEMMA GATE TEST SUITE
=================================
Automated suite to verify JEMMA Provenance Gate constraints and robustly prove
the fail-closed behavior for the Spectra Seven preview parameter configurations.
"""

from provenance_gate import (
    JemmaProvenanceGate, NumericFinding, SourceRef, Derivation,
    GateError, crystal_dispatch, strict_offline_resolver,
)


# The findings exactly as they appear on screen — all currently unsourced.
SPECTRA_SEVEN_AS_SHOWN = [
    NumericFinding("F01", "H-alpha redshift", 0.52, "nm",
                   authority_refs=("OSTERBROCK_FERLAND",)),  # authority != source
    NumericFinding("F01b", "radial velocity", 237.7, "km/s",
                   derivation=Derivation("v=(dl/l)*c", ("F01",))),  # input unsourced
    NumericFinding("F02", "Balmer decrement", 8.2, "ratio",
                   authority_refs=("OSTERBROCK_FERLAND",)),
    NumericFinding("F03", "outflow velocity", 512.0, "km/s",
                   authority_refs=("CAK_1975",)),
    NumericFinding("F04", "variability period", 6.18, "days"),
    NumericFinding("F05", "central driver temp", 52000.0, "K"),
]


def test_blocks_current_preview():
    gate = JemmaProvenanceGate()  # default: confirms nothing
    try:
        gate.certify(SPECTRA_SEVEN_AS_SHOWN, operator_certified=True)
        print("FAIL: gate let unsourced findings through")
    except GateError as e:
        print("PASS: gate halted the current preview\n")
        print(e)


def test_passes_only_with_real_provenance():
    # Attach REAL sources. H-alpha rest wavelength is a genuine NIST constant.
    # The measured shift would come from an SDSS spectrum (id is illustrative).
    # A resolver that confirms only these two specific ids:
    real_ids = {"NIST_ASD:656.279nm", "SDSS:3586-55181-0123"}
    def resolver(ref): return ref.key() in real_ids

    findings = [
        NumericFinding("F00", "H-alpha rest wavelength", 656.279, "nm",
                       source=SourceRef("NIST_ASD", "656.279nm")),
        NumericFinding("F01", "H-alpha observed shift", 0.52, "nm",
                       source=SourceRef("SDSS", "3586-55181-0123",
                                        "measured peak offset")),
        NumericFinding("F01b", "radial velocity", 237.5, "km/s",
                       derivation=Derivation("v=(dl/l)*c", ("F00", "F01"))),
    ]
    gate = JemmaProvenanceGate(resolver=resolver)
    token = gate.certify(findings, operator_certified=True)
    print("\nPASS: fully sourced + derived chain certified")
    print(crystal_dispatch(token))


def test_operator_gate_is_separate():
    real_ids = {"NIST_ASD:656.279nm"}
    def resolver(ref): return ref.key() in real_ids
    findings = [NumericFinding("F00", "H-alpha rest", 656.279, "nm",
                               source=SourceRef("NIST_ASD", "656.279nm"))]
    gate = JemmaProvenanceGate(resolver=resolver)
    try:
        gate.certify(findings, operator_certified=False)
        print("\nFAIL: dispatched without operator")
    except GateError as e:
        print("\nPASS: sourced but operator withheld — still halted")
        print(e)


if __name__ == "__main__":
    print("=" * 60)
    test_blocks_current_preview()
    print("=" * 60)
    test_passes_only_with_real_provenance()
    print("=" * 60)
    test_operator_gate_is_separate()
    print("=" * 60)
