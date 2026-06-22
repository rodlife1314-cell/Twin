export type Domain = "REGIME_VACUUM" | "REGIME_ATMOSPHERE";

export interface PipelineLayer {
  id: string;
  label: string;
  sub: string;
}

export interface AetherState {
  tensionTitle: string;
  tensionSummary: string;
  coreConflictingForces: string[];
}

export interface HermesState {
  summary: string;
  gapsIdentified: string[];
}

export interface TraceableFinding {
  statement: string;
  status: "evidenced" | "assumed";
  source?: string | null;
  quote?: string | null;
}

export interface SimonPathway {
  id: string;
  name: string;
  type: "conservative" | "standard" | "aggressive";
  description: string;
  pros: string[];
  cons: string[];
  governingRule: string;
  traceableFindings: TraceableFinding[];
}

export interface OctagonAudit {
  complianceLevel: "COMPLIANT" | "ADVISORY" | "BREACH";
  guidelinesChecked: string[];
  operatorSovereigntyNotes: string;
}

export interface OperatorDecisionOption {
  id: string;
  label: string;
  description: string;
}

export interface CompiledCognition {
  workingUnderstanding: string;
  confidenceLevel: "HIGH" | "MEDIUM" | "LOW";
  confidenceRationale: string;
  evidenceChain: string[];
  activeContradictions: string[];
  remainingGaps: string[];
  nextBestAction: string;
  operatorDecisionOptions?: OperatorDecisionOption[];
}

export interface PipelineResponse {
  aether: AetherState;
  evidenceAnalysis: HermesState;
  pathways: SimonPathway[];
  octagonAudit: OctagonAudit;
  compiledCognition: CompiledCognition;
}

export interface DispatchRecord {
  id: string;
  timestamp: string;
  operatorName: string;
  signature: string;
  asset: string;
  directive: string;
  status: string;
  origin: string;
  domain: Domain;
}

export interface SpectralObservation {
  flux_h_alpha: number;
  flux_h_beta: number;
  peak_wavelength_nm: number;
  rest_wavelength_nm: number;
  fwhm_kms: number;
  expected_fwhm_kms: number;
  profile_asymmetry: number;
  ratio_h_alpha_nii: number;
  he_ii_4686_present: number;
  balmer_series_complete: number;
  temporal_variability_days: number;
  blue_absorption_velocity: number;
  x_ray_association: number;
  radio_flux_mjy: number;
}

export interface SourceRef {
  registry: string;
  identifier: string;
  note?: string;
}

export interface Derivation {
  method: string;
  input_finding_ids: string[];
}

export interface NumericFinding {
  finding_id: string;
  label: string;
  value: number;
  unit: string;
  source?: SourceRef | null;
  derivation?: Derivation | null;
  authority_refs?: string[];
}

export interface ResolutionResult {
  finding_id: string;
  ok: boolean;
  reason: string;
}

export interface DispatchToken {
  issued_at: number;
  findings_digest: string;
  operator_certified: boolean;
}

