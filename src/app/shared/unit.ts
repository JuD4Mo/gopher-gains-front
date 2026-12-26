import type { SetUnit, WeightUnit } from '../models/exercise-set.model';
import { locale } from '../core/i18n/i18n';

/** Catalog exercises held for a time, by their English name: the same list as the API's migration 012. */
const HOLDS = new Set(['back lever', 'bodyweight incline side plank', 'front lever', 'handstand', 'isometric chest squeeze', 'l-sit on floor', 'power point plank', 'weighted front plank']);

export function catalogTimed(englishName: string): boolean {
  return HOLDS.has(englishName.toLowerCase());
}

/** The most the sync takes for one set. One set over it would hold back all the others. */
export const MOST: Record<SetUnit, number> = { reps: 1000, seconds: 36000 };
/** The same for a weight, in kilos. */
export const MOST_KG = 9999;

const LB = 0.45359237;

/** A weight as written, in kilos with the two decimals the API keeps. */
export function toKg(weight: number, unit: WeightUnit = 'kg'): number {
  return Math.round(weight * (unit === 'lb' ? LB : 1) * 100) / 100;
}

/** Kilos in the unit they were written in. Pounds round to 0.05, which undoes the rounding of toKg. */
export function fromKg(kg: number, unit: WeightUnit = 'kg'): number {
  return unit === 'lb' ? Math.round(Math.round((kg / LB) * 20) * 5) / 100 : kg;
}

/** "62.5", or "62,5" in Spanish; at most two decimals and no thousands mark, so it can be typed back. */
export function decimal(n: number): string {
  return n.toLocaleString(locale, { maximumFractionDigits: 2, useGrouping: false });
}

/** A number typed with a comma or a point; null when empty and NaN when it is not one. */
export function parseDecimal(text: string): number | null {
  const s = text.trim().replace(',', '.');
  if (!s) return null;
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
}

/** "60 kg" or "120 lb": kilos, in the unit they were written in. */
export function weightText(kg: number, unit: WeightUnit = 'kg'): string {
  return `${decimal(fromKg(kg, unit))} ${unit}`;
}

/** The unit written last, for the first set of an exercise. */
export function lastWeightUnit(): WeightUnit {
  try { return localStorage.getItem('gg_weight_unit') === 'lb' ? 'lb' : 'kg'; } catch { return 'kg'; }
}

export function rememberWeightUnit(unit: WeightUnit) {
  try { localStorage.setItem('gg_weight_unit', unit); } catch { /* private mode */ }
}

/** "45 s" or "8". */
export function amount(n: number, unit?: SetUnit): string {
  return unit === 'seconds' ? `${n} s` : String(n);
}

/** "60 kg × 8", "10 kg × 45 s", or only "45 s" for a hold without weight. */
export function setText(weight: number, n: number, unit?: SetUnit, weightUnit?: WeightUnit): string {
  return unit === 'seconds' && weight === 0 ? amount(n, unit) : `${weightText(weight, weightUnit)} × ${amount(n, unit)}`;
}
