import { NumericFinding, ResolutionResult, SourceRef, DispatchToken } from "./types";
import crypto from "crypto";

export const DATA_SOURCE_REGISTRIES: Record<string, string> = {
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
  "CERN_HEPD": "CERN High-Energy Physics Database (Coil Superconducting Flux)"
};

export const AUTHORITY_REGISTRIES: Record<string, string> = {
  "OSTERBROCK_FERLAND": "AGN^2 — recombination / Balmer decrement theory",
  "CAK_1975":           "Castor, Abbott & Klein — radiation-driven winds",
};

export const LIVE_REGISTRY_DATABASE = new Set<string>([
  // Vacuum-G sensors & loops
  "CERN_HEPD:flux-coils-990b",
  "AG_SENS:core-neg-intensity",
  "AG_SENS:core-mass-fraction",
  
  // Atmosphere-G sensors & loops
  "CERN_HEPD:flux-coils-atmos",
  "AG_SENS:core-temp-sensor",
  "AG_SENS:core-neg-coefficient",
  "AG_SENS:core-atmos-drag",
]);

export type Resolver = (ref: SourceRef) => boolean;

export const liveVerifiedResolver: Resolver = (ref: SourceRef): boolean => {
  const key = `${ref.registry}:${ref.identifier}`;
  return LIVE_REGISTRY_DATABASE.has(key);
};

export const strictOfflineResolver: Resolver = (ref: SourceRef): boolean => {
  return false;
};

export class JemmaProvenanceGate {
  private _resolver: Resolver;

  constructor(resolver: Resolver = liveVerifiedResolver) {
    this._resolver = resolver;
  }

  public audit(findings: NumericFinding[]): ResolutionResult[] {
    const byId: Record<string, NumericFinding> = {};
    findings.forEach(f => {
      byId[f.finding_id] = f;
    });

    return findings.map(f => this.resolveFinding(f, byId, new Set()));
  }

  private resolveFinding(
    finding: NumericFinding,
    byId: Record<string, NumericFinding>,
    seen: Set<string>
  ): ResolutionResult {
    if (seen.has(finding.finding_id)) {
      return { finding_id: finding.finding_id, ok: false, reason: "circular derivation dependency" };
    }
    const newSeen = new Set(seen);
    newSeen.add(finding.finding_id);

    // Rule 1: MEASURED value path
    if (finding.source && !finding.derivation) {
      const isDataSource = finding.source.registry in DATA_SOURCE_REGISTRIES;
      if (!isDataSource) {
        return {
          finding_id: finding.finding_id,
          ok: false,
          reason: `source registry '${finding.source.registry}' is not a DATA_SOURCE (authority/theory cannot source a measurement)`
        };
      }
      if (!this._resolver(finding.source)) {
        return {
          finding_id: finding.finding_id,
          ok: false,
          reason: `source_id '${finding.source.registry}:${finding.source.identifier}' did not resolve against live registry`
        };
      }
      return { finding_id: finding.finding_id, ok: true, reason: "measured: resolved" };
    }

    // Rule 2: DERIVED value path — every input must itself pass.
    if (finding.derivation) {
      if (finding.source) {
        return {
          finding_id: finding.finding_id,
          ok: false,
          reason: "finding claims both a direct source and a derivation; ambiguous — a value is either measured or computed"
        };
      }
      if (!finding.derivation.input_finding_ids || finding.derivation.input_finding_ids.length === 0) {
        return {
          finding_id: finding.finding_id,
          ok: false,
          reason: "derivation declares no inputs — computed from nothing = prior"
        };
      }
      for (const inId of finding.derivation.input_finding_ids) {
        const dep = byId[inId];
        if (!dep) {
          return {
            finding_id: finding.finding_id,
            ok: false,
            reason: `derivation input '${inId}' not present in finding set`
          };
        }
        const depResult = this.resolveFinding(dep, byId, newSeen);
        if (!depResult.ok) {
          return {
            finding_id: finding.finding_id,
            ok: false,
            reason: `derivation input '${inId}' failed: ${depResult.reason}`
          };
        }
      }
      return { finding_id: finding.finding_id, ok: true, reason: "derived: all inputs resolved" };
    }

    // Rule 3: neither source nor derivation = unsourced assertion = fiction.
    return {
      finding_id: finding.finding_id,
      ok: false,
      reason: "no source and no derivation — unsourced numeric assertion"
    };
  }

  public certify(findings: NumericFinding[], operatorCertified: boolean): DispatchToken {
    if (!findings || findings.length === 0) {
      throw new Error("refusing to certify an empty finding set");
    }

    const results = this.audit(findings);
    const failures = results.filter(r => !r.ok);

    if (failures.length > 0) {
      const lines = failures.map(r => `  [BLOCK] ${r.finding_id}: ${r.reason}`).join("\n");
      throw new Error(
        `CRYSTAL DISPATCH HALTED — provenance contradictions:\n${lines}`
      );
    }

    if (!operatorCertified) {
      throw new Error(
        "CRYSTAL DISPATCH HALTED — all points sourced, but operator has not certified judgment. Provenance != authorization."
      );
    }

    const valueString = findings.map(f => {
      const srcKey = f.source ? f.source.registry + ":" + f.source.identifier : "derived";
      return `${f.finding_id}=${f.value}${f.unit}@${srcKey}`;
    }).join("|");

    const digest = crypto.createHash("sha256").update(valueString).digest("hex");

    return {
      issued_at: Date.now() / 1000,
      findings_digest: digest,
      operator_certified: true
    };
  }
}
