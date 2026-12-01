export type PlanId = "student" | "designer" | "team";

export type PlanFeature = { text: string; available?: boolean };

export type Plan = {
  id: PlanId;
  name: string;
  audience: string;
  /** Display price in USD. Checkout charges the Stripe price configured for the plan, never this number. */
  price: number;
  period: string;
  features: PlanFeature[];
  /** Paid plans go through Stripe checkout after sign-up. */
  paid: boolean;
  /** Whether the plan can be bought today. */
  purchasable: boolean;
  cta: string;
  featured?: boolean;
};

// Allowance numbers here are the defaults in lib/limits.ts; keep them in step.
export const PLANS: Plan[] = [
  {
    id: "student",
    name: "Student",
    audience: "For coursework and capstone projects",
    price: 0,
    period: "/ month",
    features: [
      { text: "25 analyses a month" },
      { text: "Performance indices with derivations" },
      { text: "Standard property charts" },
      { text: "For students with a school email (not yet verified automatically)" },
    ],
    paid: false,
    purchasable: true,
    cta: "Start free",
  },
  {
    id: "designer",
    name: "Designer",
    audience: "For independent designers and engineers",
    price: 19,
    period: "/ month",
    features: [
      { text: "100 analyses a month" },
      { text: "Interactive charts and manufacturing checks" },
      { text: "Printable reports" },
      { text: "Saved project history" },
    ],
    paid: true,
    purchasable: true,
    cta: "Choose Designer",
    featured: true,
  },
  {
    id: "team",
    name: "Team",
    audience: "For studios, labs and engineering teams",
    price: 49,
    period: "/ seat / month",
    features: [
      { text: "300 analyses per seat a month" },
      { text: "Everything in Designer" },
      { text: "Shared projects and material libraries", available: false },
      { text: "Custom in-house material data", available: false },
      { text: "Priority support", available: false },
    ],
    paid: true,
    purchasable: false,
    cta: "Not available yet",
  },
];

export function getPlan(id: unknown): Plan | undefined {
  return PLANS.find((plan) => plan.id === id);
}
