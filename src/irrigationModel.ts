import type { Field, WeatherSnapshot } from "./types";

export type IrrigationRequirement = {
  rootDepthMm: number;
  deficitMm: number;
  effectiveRainMm: number;
  netMm: number;
  waterM3: number;
  waterAvoidedM3: number;
  target: number;
};

export function calculateIrrigationRequirement(field: Field & { moisture: number }, forecast: WeatherSnapshot | null): IrrigationRequirement {
  const rootDepthMm = /apple|grape|orchard/i.test(field.crop) ? 550 : /cotton|maize|corn/i.test(field.crop) ? 430 : /wheat/i.test(field.crop) ? 360 : 320;
  const target = 65;
  const soilFactor = /sandy/i.test(field.soil) ? 1.12 : /clay/i.test(field.soil) ? 0.88 : 1;
  const deficitMm = Math.max(0, ((target - field.moisture) / 100) * rootDepthMm * soilFactor);
  const expectedRain = forecast?.daily.slice(0, 3).reduce((sum, day) => sum + day.precipitation_sum, 0) || 0;
  const effectiveRainMm = expectedRain * 0.7;
  const netMm = Math.max(0, deficitMm - effectiveRainMm);
  const waterAvoidedM3 = Math.min(deficitMm, effectiveRainMm) * field.area * 10;

  return {
    rootDepthMm,
    deficitMm,
    effectiveRainMm,
    netMm,
    waterM3: netMm * field.area * 10,
    waterAvoidedM3,
    target,
  };
}
