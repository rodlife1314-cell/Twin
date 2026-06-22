export const MEANING = {
  STRUCTURE: "STRUCTURE" as const,
  FUNCTION: "FUNCTION" as const,
};

export type MeaningType = keyof typeof MEANING;

export interface SimonField {
  meaningType?: MeaningType;
  body?: string;
  label?: string;
  value?: string | number | null;
  boundary?: string | number | null;
  driver?: string | null;
  target?: string | null;
  toward?: string | null;
}

export interface SimonTranslationResult {
  meaningType: MeaningType;
  text: string;
  downgraded?: boolean;
}

// ---- classification -------------------------------------------------------
// If the field already carries an explicit meaningType, trust it.
// Otherwise infer: a body that is a full clause (has a verb phrase / ends as
// a complete statement) is STRUCTURE content and must not be spliced.
export function classify(field: SimonField): MeaningType {
  if (field.meaningType === MEANING.STRUCTURE || field.meaningType === MEANING.FUNCTION) {
    return field.meaningType;
  }
  const body = (field.body || "").trim();
  // Heuristic fallback only — explicit tagging upstream is the real fix.
  const looksLikeClause =
    /\b(is|are|was|were|will|has|have|reached|collapse|collapses|drift|drifted)\b/i.test(body) &&
    body.split(/\s+/).length > 6;
  return looksLikeClause ? MEANING.STRUCTURE : MEANING.FUNCTION;
}

// ---- frames ---------------------------------------------------------------
// STRUCTURE frame: describe/locate the thing as-is. No splicing into a verb slot.
export function renderStructure(field: SimonField): string {
  const subject = field.label ? `${field.label}: ` : "";
  // The body is a complete statement. Present it; do not wrap it in an action verb.
  return `${subject}${(field.body || "").trim()}`;
}

// FUNCTION frame: relate sensor → boundary, or project a trajectory.
// Only consumes structured parts (value / boundary / driver), never a raw clause.
export function renderFunction(field: SimonField): string | null {
  // Constraint-style: "X current sensor reads <value>. Boundary target is <bound>."
  if (field.value != null && field.boundary != null) {
    const name = field.label || "This metric";
    return `${name} current sensor reads ${field.value}. Boundary target is ${field.boundary}.`;
  }
  // Relationship/coupling-style: "<a> drives <b> toward <c>."
  if (field.driver && field.target) {
    const toward = field.toward ? ` toward ${field.toward}` : "";
    return `${field.driver} drives ${field.target}${toward}.`;
  }
  // No valid functional parts — refuse rather than splice a clause in.
  return null;
}

// ---- public entry ---------------------------------------------------------
export function simonTranslate(field: SimonField): SimonTranslationResult {
  const type = classify(field);

  if (type === MEANING.STRUCTURE) {
    return { meaningType: type, text: renderStructure(field) };
  }

  const fn = renderFunction(field);
  if (fn != null) {
    return { meaningType: type, text: fn };
  }

  // GUARD: a field tagged/needed as FUNCTION but carrying only a STRUCTURE
  // clause is the exact splice condition. Fail closed — describe, don't splice.
  // This is consistent with JEMMA II/III: don't fabricate a relationship that
  // the data doesn't actually contain.
  return {
    meaningType: MEANING.STRUCTURE,
    text: renderStructure(field),
    downgraded: true, // surfaces in audit: a FUNCTION frame was denied a clause body
  };
}
