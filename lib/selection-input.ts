/** Design-brief fields, limits and validation. Safe to import from client components. */

export const DESIRED_PROPERTIES = {
  weight: "Low weight",
  stiffness: "Stiffness",
  strength: "Strength",
  toughness: "Toughness",
  fatigue: "Fatigue life",
  corrosion: "Corrosion resistance",
  temperature: "High-temperature capability",
  conductivity: "Thermal conductivity",
  cost: "Low cost",
  sustainability: "Low environmental impact",
} as const;

export type DesiredProperty = keyof typeof DESIRED_PROPERTIES;

/** Optional details. Every one can be left blank; the brief alone is enough. */
export const DETAIL_FIELDS = {
  componentFunction: { label: "Component function", placeholder: "e.g. Tube in a frame, carries bending and torsion" },
  loading: { label: "Loading conditions", placeholder: "e.g. Cyclic bending, peak 1.5 kN, about 10⁷ cycles" },
  environment: { label: "Operating environment", placeholder: "e.g. Outdoors, rain and road salt" },
  temperature: { label: "Operating temperature", placeholder: "e.g. −20 to 50 °C" },
  weightConstraint: { label: "Weight constraint", placeholder: "e.g. Tube set under 1.2 kg" },
  costConstraint: { label: "Cost constraint", placeholder: "e.g. Material under $20/kg" },
  process: { label: "Manufacturing process", placeholder: "e.g. TIG welding, small batch of 50" },
  otherProperties: { label: "Other property requirements", placeholder: "e.g. Must be non-magnetic" },
} as const;

export type DetailField = keyof typeof DETAIL_FIELDS;
export const DETAIL_KEYS = Object.keys(DETAIL_FIELDS) as DetailField[];

export type SelectionInput = {
  title: string;
  brief: string;
  details: Partial<Record<DetailField, string>>;
  desiredProperties: DesiredProperty[];
};

export type SelectionStatus = "draft" | "running" | "complete" | "failed";

export type SelectionSummary = {
  id: string;
  title: string;
  status: SelectionStatus;
  createdAt: string;
};

export const BRIEF_MIN = 20;
export const BRIEF_MAX = 4000;
export const TITLE_MAX = 120;
export const DETAIL_MAX = 500;

type Validation = { ok: true; value: SelectionInput } | { ok: false; errors: Record<string, string> };

function isKey<T extends object>(map: T, value: unknown): value is keyof T {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(map, value);
}

/** Runs on the server for every request; the form's own checks are only a convenience. */
export function validateSelectionInput(raw: unknown): Validation {
  const body = (raw ?? {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (title.length > TITLE_MAX) errors.title = `Keep the name under ${TITLE_MAX} characters.`;

  const brief = typeof body.brief === "string" ? body.brief.trim() : "";
  if (brief.length < BRIEF_MIN) errors.brief = `Describe the part in at least ${BRIEF_MIN} characters.`;
  else if (brief.length > BRIEF_MAX) errors.brief = `Keep the brief under ${BRIEF_MAX} characters.`;

  const rawDetails = (typeof body.details === "object" && body.details !== null ? body.details : {}) as Record<string, unknown>;
  const details: Partial<Record<DetailField, string>> = {};
  for (const key of DETAIL_KEYS) {
    const value = rawDetails[key];
    if (value === undefined || value === null || value === "") continue;
    if (typeof value !== "string") {
      errors[key] = "Enter text.";
      continue;
    }
    const trimmed = value.trim();
    if (trimmed.length > DETAIL_MAX) errors[key] = `Keep this under ${DETAIL_MAX} characters.`;
    else if (trimmed) details[key] = trimmed;
  }

  const desired = Array.isArray(body.desiredProperties) ? body.desiredProperties : [];
  if (!desired.every((p) => isKey(DESIRED_PROPERTIES, p))) errors.desiredProperties = "Choose properties from the list.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { title, brief, details, desiredProperties: [...new Set(desired as DesiredProperty[])] },
  };
}
