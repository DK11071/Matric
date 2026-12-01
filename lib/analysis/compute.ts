import { PROPERTIES, type Family, type PropertyKey } from "@/lib/analysis/properties";
import type { Analysis } from "@/lib/analysis/schema";

/**
 * Everything numerical shown in a report is derived here from the model's
 * property ranges, so ranking and index values never depend on the model's
 * own arithmetic. Pure functions; safe on the server and in the browser.
 */

export type Range = { low: number; high: number; mid: number };

export type ScreeningResult = {
  property: PropertyKey;
  limit: "at_least" | "at_most";
  value: number;
  reason: string;
  /** null when the candidate has no value for the property. */
  pass: boolean | null;
};

export type ComputedCandidate = {
  name: string;
  family: Family;
  /** Position the model listed it in (1-based). */
  modelRank: number;
  /** Matric's rank by computed index and screening. */
  rank: number;
  properties: Partial<Record<PropertyKey, Range>>;
  index: Range | null;
  missingForIndex: PropertyKey[];
  screening: ScreeningResult[];
  passesScreening: boolean | null;
  warnings: string[];
};

export type ComputedAnalysis = {
  candidates: ComputedCandidate[];
  index: {
    terms: { property: PropertyKey; exponent: number }[];
    goal: "maximize" | "minimize";
    unit: string;
    valid: boolean;
  };
  recommended: ComputedCandidate | undefined;
  topByIndex: ComputedCandidate | undefined;
  warnings: string[];
};

const SUPERSCRIPT: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", ".": "·", "-": "⁻", "/": "ᐟ",
};

const FRACTIONS: [number, string][] = [
  [1 / 2, "1/2"], [1 / 3, "1/3"], [2 / 3, "2/3"], [1 / 4, "1/4"], [3 / 4, "3/4"], [3 / 2, "3/2"], [5 / 2, "5/2"],
];

/** 0.5 → "^(1/2)" style text, rendered as superscript, e.g. "¹ᐟ²". Exponent 1 renders as nothing. */
export function formatExponent(exponent: number): string {
  const magnitude = Math.abs(exponent);
  if (magnitude === 1) return "";
  const fraction = FRACTIONS.find(([value]) => Math.abs(value - magnitude) < 1e-9)?.[1];
  const text = fraction ?? String(Number(magnitude.toPrecision(3)));
  return [...text].map((char) => SUPERSCRIPT[char] ?? char).join("");
}

/** "E¹ᐟ² · ρ⁻¹" from index terms. */
export function formatIndexTerms(terms: { symbol: string; exponent: number }[]): string {
  return terms
    .map(({ symbol, exponent }) => {
      if (exponent === 1) return symbol;
      return `${symbol}${exponent < 0 ? "⁻" : ""}${formatExponent(exponent) || "¹"}`;
    })
    .join(" · ");
}

/** The unit of the index, e.g. "GPa¹ᐟ² / (Mg/m³)". */
export function indexUnit(terms: { property: PropertyKey; exponent: number }[]): string {
  const part = (key: PropertyKey, exponent: number) => {
    const unit = PROPERTIES[key].unit;
    const wrapped = /[/·]/.test(unit) && Math.abs(exponent) !== 1 ? `(${unit})` : unit;
    return `${wrapped}${formatExponent(exponent)}`;
  };
  const top = terms.filter((t) => t.exponent > 0).map((t) => part(t.property, t.exponent));
  const bottom = terms.filter((t) => t.exponent < 0).map((t) => part(t.property, t.exponent));
  const numerator = top.length ? top.join(" · ") : "1";
  if (!bottom.length) return numerator;
  const denominator = bottom.length > 1 || /[/]/.test(bottom[0]) ? `(${bottom.join(" · ")})` : bottom[0];
  return `${numerator} / ${denominator}`;
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const magnitude = Math.abs(value);
  if (magnitude !== 0 && (magnitude >= 1e6 || magnitude < 1e-3)) return value.toExponential(2);
  return Number(value.toPrecision(3)).toLocaleString("en-US", { maximumFractionDigits: 6 });
}

export function formatRange(range: Range | undefined): string {
  if (!range) return "—";
  if (range.low === range.high) return formatNumber(range.low);
  return `${formatNumber(range.low)}–${formatNumber(range.high)}`;
}

function midpoint(key: PropertyKey, low: number, high: number): number {
  // Ratio-scale properties use the geometric mean, as on log-scale charts.
  return low > 0 && high > 0 && PROPERTIES[key].indexable ? Math.sqrt(low * high) : (low + high) / 2;
}

function normaliseTerms(analysis: Analysis, warnings: string[]) {
  const combined = new Map<PropertyKey, number>();
  for (const term of analysis.performanceIndex.terms) {
    const key = term.property as PropertyKey;
    if (!PROPERTIES[key]?.indexable || !Number.isFinite(term.exponent)) {
      warnings.push(`Ignored an invalid index term (${term.property}^${term.exponent}).`);
      continue;
    }
    combined.set(key, (combined.get(key) ?? 0) + term.exponent);
  }
  const terms = [...combined]
    .filter(([, exponent]) => Math.abs(exponent) > 1e-9)
    .map(([property, exponent]) => ({ property, exponent }));
  const valid = terms.length > 0 && terms.every((t) => Math.abs(t.exponent) <= 4);
  if (!valid) warnings.push("The performance index couldn't be evaluated numerically, so candidates keep the model's order.");
  return { terms, valid };
}

export function computeAnalysis(analysis: Analysis): ComputedAnalysis {
  const warnings: string[] = [];
  const { terms, valid } = normaliseTerms(analysis, warnings);
  const goal = analysis.performanceIndex.goal;

  const candidates: ComputedCandidate[] = analysis.candidates.map((candidate, position) => {
    const notes: string[] = [];
    const properties: Partial<Record<PropertyKey, Range>> = {};

    for (const entry of candidate.properties) {
      const key = entry.property as PropertyKey;
      const spec = PROPERTIES[key];
      if (!spec) continue;
      let { low, high } = entry;
      if (!Number.isFinite(low) || !Number.isFinite(high)) {
        notes.push(`${spec.label}: value missing or not a number, ignored.`);
        continue;
      }
      if (low > high) [low, high] = [high, low];
      if (spec.indexable && low <= 0) {
        notes.push(`${spec.label}: values must be positive (${spec.unit}), ignored.`);
        continue;
      }
      const [floor, ceiling] = spec.plausible;
      if (low < floor || high > ceiling) {
        notes.push(`${spec.label}: ${formatNumber(low)}–${formatNumber(high)} ${spec.unit} is outside the expected range for any engineering material. Check the unit.`);
      }
      properties[key] = { low, high, mid: midpoint(key, low, high) };
    }

    const missingForIndex = terms.filter((t) => !properties[t.property]).map((t) => t.property);
    let index: Range | null = null;
    if (valid && missingForIndex.length === 0) {
      let low = 1;
      let high = 1;
      let mid = 1;
      for (const { property, exponent } of terms) {
        const range = properties[property]!;
        low *= (exponent > 0 ? range.low : range.high) ** exponent;
        high *= (exponent > 0 ? range.high : range.low) ** exponent;
        mid *= range.mid ** exponent;
      }
      index = { low, high, mid };
    } else if (valid) {
      notes.push(`No value for ${missingForIndex.map((k) => PROPERTIES[k].label.toLowerCase()).join(", ")}, so the index can't be calculated.`);
    }

    const screening: ScreeningResult[] = analysis.screeningLimits.map((limit) => {
      const key = limit.property as PropertyKey;
      const range = properties[key];
      // Judge on the whole typical range: a material passes if any of its range meets the limit.
      const pass = !range ? null : limit.limit === "at_least" ? range.high >= limit.value : range.low <= limit.value;
      return { property: key, limit: limit.limit, value: limit.value, reason: limit.reason, pass };
    });
    const known = screening.filter((s) => s.pass !== null);
    const passesScreening = screening.length === 0 ? true : known.length === 0 ? null : known.every((s) => s.pass);

    return {
      name: candidate.name,
      family: candidate.family,
      modelRank: position + 1,
      rank: 0,
      properties,
      index,
      missingForIndex,
      screening,
      passesScreening,
      warnings: notes,
    };
  });

  // Passing candidates first, then by index (best first), then the model's order.
  const better = (a: number, b: number) => (goal === "maximize" ? b - a : a - b);
  const ranked = [...candidates].sort((a, b) => {
    const screen = Number(b.passesScreening !== false) - Number(a.passesScreening !== false);
    if (screen !== 0) return screen;
    if (a.index && b.index) return better(a.index.mid, b.index.mid);
    if (a.index || b.index) return a.index ? -1 : 1;
    return a.modelRank - b.modelRank;
  });
  ranked.forEach((candidate, i) => (candidate.rank = i + 1));

  const name = (s: string) => s.trim().toLowerCase();
  const recommended = ranked.find((c) => name(c.name) === name(analysis.recommendation.material));
  if (!recommended) warnings.push("The recommended material isn't one of the listed candidates.");
  const topByIndex = ranked.find((c) => c.index && c.passesScreening !== false);

  if (analysis.candidates.length < 4) warnings.push("Fewer than four candidates were returned.");

  return {
    candidates: ranked,
    index: { terms, goal, unit: valid ? indexUnit(terms) : "", valid },
    recommended,
    topByIndex,
    warnings,
  };
}
