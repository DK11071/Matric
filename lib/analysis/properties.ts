/**
 * Material properties Matric understands, each in one fixed unit. The model
 * must report values in these units, and every index is computed from them
 * here rather than trusting the model's arithmetic.
 */
export const PROPERTIES = {
  density: { label: "Density", symbol: "ρ", unit: "Mg/m³", plausible: [0.005, 23], indexable: true },
  youngs_modulus: { label: "Young's modulus", symbol: "E", unit: "GPa", plausible: [0.0001, 1200], indexable: true },
  yield_strength: { label: "Yield strength", symbol: "σy", unit: "MPa", plausible: [0.01, 6000], indexable: true },
  tensile_strength: { label: "Tensile strength", symbol: "σts", unit: "MPa", plausible: [0.01, 7000], indexable: true },
  fatigue_strength: { label: "Fatigue strength (10⁷ cycles)", symbol: "σe", unit: "MPa", plausible: [0.01, 3000], indexable: true },
  fracture_toughness: { label: "Fracture toughness", symbol: "KIc", unit: "MPa·m½", plausible: [0.001, 300], indexable: true },
  hardness: { label: "Hardness", symbol: "HV", unit: "HV", plausible: [0.1, 10000], indexable: true },
  thermal_conductivity: { label: "Thermal conductivity", symbol: "λ", unit: "W/(m·K)", plausible: [0.005, 2500], indexable: true },
  thermal_expansion: { label: "Thermal expansion", symbol: "α", unit: "10⁻⁶/K", plausible: [0.01, 400], indexable: true },
  specific_heat: { label: "Specific heat", symbol: "Cp", unit: "J/(kg·K)", plausible: [50, 5000], indexable: true },
  electrical_resistivity: { label: "Electrical resistivity", symbol: "ρe", unit: "µΩ·cm", plausible: [1, 1e26], indexable: true },
  max_service_temp: { label: "Max service temperature", symbol: "Tmax", unit: "°C", plausible: [-273, 3500], indexable: false },
  price: { label: "Price", symbol: "Cm", unit: "USD/kg", plausible: [0.005, 100000], indexable: true },
  embodied_co2: { label: "Embodied CO₂", symbol: "CO₂", unit: "kg/kg", plausible: [0.001, 100000], indexable: true },
} as const;

export type PropertyKey = keyof typeof PROPERTIES;
export const PROPERTY_KEYS = Object.keys(PROPERTIES) as PropertyKey[];

/** Properties that can sit in a power-law index (positive, ratio-scale quantities). */
export const INDEXABLE_KEYS = PROPERTY_KEYS.filter((key) => PROPERTIES[key].indexable);

export const FAMILIES = ["metal", "polymer", "ceramic", "glass", "composite", "elastomer", "foam", "natural"] as const;
export type Family = (typeof FAMILIES)[number];
