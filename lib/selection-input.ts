/** Selection options, types and validation. Safe to import from client components. */
export const PRIORITIES = {
  weight: "Low weight",
  stiffness: "Stiffness",
  strength: "Strength",
  cost: "Low cost",
  fatigue: "Fatigue life",
  corrosion: "Corrosion resistance",
  temperature: "High temperature",
} as const;

export const PROCESSES = {
  any: "No preference",
  machining: "Machining",
  casting: "Casting",
  moulding: "Injection moulding",
  sheet: "Sheet forming",
  additive: "Additive manufacturing",
  layup: "Composite layup",
} as const;

export const QUANTITIES = {
  prototype: "One-off or prototype",
  batch: "Small batch (up to 1,000)",
  mass: "Mass production",
} as const;

export type Priority = keyof typeof PRIORITIES;
export type Process = keyof typeof PROCESSES;
export type Quantity = keyof typeof QUANTITIES;

export type SelectionInput = {
  title: string;
  brief: string;
  priorities: Priority[];
  process: Process;
  quantity: Quantity;
};

export type Candidate = {
  material: string;
  properties: Record<string, string>;
  reasoning: string;
};

export type SelectionResult = {
  id: string;
  title: string;
  index: { expression: string; explanation: string };
  candidates: Candidate[];
  createdAt: string;
};

export type SelectionStatus = "draft" | "running" | "complete" | "failed";

export type SelectionSummary = Pick<SelectionResult, "id" | "title" | "createdAt"> & { status: SelectionStatus };

export const BRIEF_MIN = 20;
export const BRIEF_MAX = 4000;
export const TITLE_MAX = 120;

type Validation = { ok: true; value: SelectionInput } | { ok: false; errors: Record<string, string> };

function isKey<T extends object>(map: T, value: unknown): value is keyof T {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(map, value);
}

/** Runs on the server for every request; the form's own checks are only a convenience. */
export function validateSelectionInput(raw: unknown): Validation {
  const body = (raw ?? {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) errors.title = "Give the part a name.";
  else if (title.length > TITLE_MAX) errors.title = `Keep the name under ${TITLE_MAX} characters.`;

  const brief = typeof body.brief === "string" ? body.brief.trim() : "";
  if (brief.length < BRIEF_MIN) errors.brief = `Describe the part in at least ${BRIEF_MIN} characters.`;
  else if (brief.length > BRIEF_MAX) errors.brief = `Keep the description under ${BRIEF_MAX} characters.`;

  const priorities = Array.isArray(body.priorities) ? body.priorities : [];
  if (!priorities.every((p) => isKey(PRIORITIES, p))) errors.priorities = "Choose priorities from the list.";

  if (!isKey(PROCESSES, body.process)) errors.process = "Choose a manufacturing process.";
  if (!isKey(QUANTITIES, body.quantity)) errors.quantity = "Choose a production quantity.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      title,
      brief,
      priorities: [...new Set(priorities as Priority[])],
      process: body.process as Process,
      quantity: body.quantity as Quantity,
    },
  };
}
