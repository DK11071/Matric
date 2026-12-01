import type { PlanId } from "@/lib/plans";

/**
 * Analysis allowances. Each can be changed per environment without a code
 * change, e.g. MATRIC_LIMIT_DESIGNER=150 in Vercel, as real API costs become clear.
 */
function envInt(name: string, fallback: number): number {
  const value = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

export function monthlyLimit(plan: PlanId): number {
  switch (plan) {
    case "designer":
      return envInt("MATRIC_LIMIT_DESIGNER", 100);
    case "team":
      // Per seat. Team is one seat until multi-seat billing exists.
      return envInt("MATRIC_LIMIT_TEAM", 300);
    default:
      return envInt("MATRIC_LIMIT_STUDENT", 25);
  }
}

export const LIMITS = {
  /** Analyses per rolling window, for every account. */
  burst: { count: envInt("MATRIC_LIMIT_BURST", 5), minutes: 10 },
  /** Shared demo login: a daily cap across everyone using it. */
  demoDaily: envInt("MATRIC_LIMIT_DEMO_DAILY", 10),
  /** A run older than this is treated as abandoned. */
  staleRunMinutes: 6,
};

export function demoEmail(): string {
  return (process.env.DEMO_ACCOUNT_EMAIL || "demo@demo.com").toLowerCase();
}

/** Approximate Anthropic list prices per million tokens, for cost estimates only. */
const MODEL_PRICES: Record<string, { input: number; output: number }> = {
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
};

export function estimateCostUsd(model: string, usage: { inputTokens: number; outputTokens: number }): number | null {
  const price = MODEL_PRICES[Object.keys(MODEL_PRICES).find((id) => model.startsWith(id)) ?? ""];
  if (!price) return null;
  return (usage.inputTokens * price.input + usage.outputTokens * price.output) / 1_000_000;
}
