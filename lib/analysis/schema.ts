import { z } from "zod";
import { FAMILIES, INDEXABLE_KEYS, PROPERTY_KEYS } from "@/lib/analysis/properties";

/**
 * The structured result the model must return. Structured outputs guarantee the
 * shape; numeric sanity (ranges, units, index values) is checked afterwards in
 * lib/analysis/compute.ts. Avoid min/max/length constraints here: the API's
 * JSON schema subset doesn't support them.
 */
const propertyKey = z.enum(PROPERTY_KEYS as [string, ...string[]]);
const indexableKey = z.enum(INDEXABLE_KEYS as [string, ...string[]]);

export const AnalysisSchema = z.object({
  title: z.string().describe("Short project title, at most 8 words, e.g. 'Lightweight bicycle frame tube'."),
  summary: z.string().describe("Two to four sentences restating the engineering problem."),
  framing: z.object({
    function: z.string().describe("What the component does, in Ashby's terms (e.g. 'beam loaded in bending')."),
    constraints: z.array(z.string()).describe("Fixed requirements that must be met."),
    objectives: z.array(z.string()).describe("What is minimized or maximized."),
    freeVariables: z.array(z.string()).describe("Dimensions or choices the designer may vary, including the material."),
  }),
  missingRequirements: z.array(z.string()).describe("Information the brief lacks that would change the answer."),
  assumptions: z.array(
    z.object({
      statement: z.string(),
      source: z.enum(["stated_in_brief", "assumed"]).describe("stated_in_brief only if the brief says it explicitly."),
    }),
  ),
  performanceIndex: z.object({
    name: z.string().describe("e.g. 'Light, stiff beam'."),
    expression: z.string().describe("Plain-text formula, e.g. 'M = E^(1/2) / ρ'."),
    terms: z
      .array(z.object({ property: indexableKey, exponent: z.number() }))
      .describe("The index as a product of properties raised to exponents, e.g. E^0.5 · ρ^-1."),
    goal: z.enum(["maximize", "minimize"]),
    derivation: z.array(z.string()).describe("Ordered derivation steps from the objective and constraint equations."),
    explanation: z.string().describe("What the index means physically and why it suits this problem."),
  }),
  screeningLimits: z
    .array(
      z.object({
        property: propertyKey,
        limit: z.enum(["at_least", "at_most"]),
        value: z.number().describe("In the property's fixed unit."),
        reason: z.string(),
      }),
    )
    .describe("Hard limits that rule materials out (e.g. max_service_temp at_least 120). Empty if none apply."),
  candidates: z
    .array(
      z.object({
        name: z.string().describe("A specific, common grade, e.g. 'Aluminium 6061-T6'."),
        family: z.enum(FAMILIES),
        properties: z
          .array(z.object({ property: propertyKey, low: z.number(), high: z.number() }))
          .describe("Typical ranges in the fixed units. Include every property used in the index and the screening limits."),
        advantages: z.array(z.string()),
        disadvantages: z.array(z.string()),
        manufacturing: z.object({
          feasibility: z.enum(["good", "moderate", "poor"]),
          notes: z.string(),
        }),
        cost: z.string(),
        environmental: z.string(),
        durability: z.string(),
      }),
    )
    .describe("Four to six candidates, best first in your judgement."),
  recommendation: z.object({
    material: z.string().describe("Must match one candidate name exactly."),
    justification: z.string(),
    nextSteps: z.array(z.string()).describe("What to verify before committing, e.g. supplier data, testing."),
  }),
});

export type Analysis = z.infer<typeof AnalysisSchema>;
