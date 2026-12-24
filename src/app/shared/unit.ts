import type { SetUnit } from '../models/exercise-set.model';

/** Catalog exercises held for a time, by their English name: the same list as the API's migration 012. */
const HOLDS = new Set(['back lever', 'bodyweight incline side plank', 'front lever', 'handstand', 'isometric chest squeeze', 'l-sit on floor', 'power point plank', 'weighted front plank']);

export function catalogTimed(englishName: string): boolean {
  return HOLDS.has(englishName.toLowerCase());
}

/** The most the sync takes for one set. One set over it would hold back all the others. */
export const MOST: Record<SetUnit, number> = { reps: 1000, seconds: 36000 };

/** "45 s" or "8". */
export function amount(n: number, unit?: SetUnit): string {
  return unit === 'seconds' ? `${n} s` : String(n);
}

/** "60 kg × 8", "10 kg × 45 s", or only "45 s" for a hold without weight. */
export function setText(weight: number, n: number, unit?: SetUnit): string {
  return unit === 'seconds' && weight === 0 ? amount(n, unit) : `${weight} kg × ${amount(n, unit)}`;
}

/** Kilos moved. Holding a weight moves none. */
export function volume(sets: { weight: number; repetitions: number; unit?: SetUnit }[]): number {
  return sets.reduce((sum, s) => (s.unit === 'seconds' ? sum : sum + s.weight * s.repetitions), 0);
}
