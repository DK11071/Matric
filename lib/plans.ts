export type PlanId = "student" | "designer" | "team";

export type Plan = {
  id: PlanId;
  name: string;
  audience: string;
  price: number;
  period: string;
  features: string[];
  /** Paid plans go through Stripe checkout after sign-up. */
  paid: boolean;
  cta: string;
  featured?: boolean;
};

export const PLANS: Plan[] = [
  {
    id: "student",
    name: "Student",
    audience: "For coursework and capstone projects",
    price: 0,
    period: "/ month",
    features: [
      "25 selection briefs a month",
      "Performance indices with derivations",
      "Standard property charts",
      "Requires a school email",
    ],
    paid: false,
    cta: "Start free",
  },
  {
    id: "designer",
    name: "Designer",
    audience: "For independent designers and engineers",
    price: 19,
    period: "/ month",
    features: [
      "Unlimited selection briefs",
      "Interactive charts and manufacturing checks",
      "Report-ready exports",
      "Saved project history",
    ],
    paid: true,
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
      "Everything in Designer",
      "Shared projects and material libraries",
      "Custom in-house material data",
      "Priority support",
    ],
    paid: true,
    cta: "Choose Team",
  },
];

export function getPlan(id: unknown): Plan | undefined {
  return PLANS.find((plan) => plan.id === id);
}
