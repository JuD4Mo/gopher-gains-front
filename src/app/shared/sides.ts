import type { ExerciseSet, Side } from '../models/exercise-set.model';

/**
 * Catalog exercises worked one side at a time, by their English name. The
 * same rule as the API's migration 010, for the catalog inside the app.
 */
export function catalogUnilateral(englishName: string): boolean {
  return /\b(one|single)[- ](arm|leg|hand)\b|unilateral|\bpistol\b/i.test(englishName);
}

/**
 * Where the next set of one exercise in one session goes. By side: the other
 * side of a half logged set, else a new set starting on `first`.
 */
export function nextSlot(sets: ExerciseSet[], unilateral: boolean, first: Side = 'left'): { step: number; side: Side | null } {
  const last = Math.max(0, ...sets.map((s) => s.stepNumber));
  if (!unilateral) return { step: last + 1, side: null };
  const sides = new Set(sets.filter((s) => s.stepNumber === last).map((s) => s.side ?? null));
  if (sides.has('left') && !sides.has('right')) return { step: last, side: 'right' };
  if (sides.has('right') && !sides.has('left')) return { step: last, side: 'left' };
  return { step: last + 1, side: first };
}

const sideOrder = (s?: Side | null) => (s === 'left' ? 1 : s === 'right' ? 2 : 0);

/** By set number, then not by side, left, right. */
export function bySetThenSide(a: ExerciseSet, b: ExerciseSet): number {
  return a.stepNumber - b.stepNumber || sideOrder(a.side) - sideOrder(b.side);
}

/**
 * The exercises in the order they were trained, each placed by its first set.
 * By time and not by id: ids made on the device are negative and go down.
 */
export function trainedOrder(sets: Pick<ExerciseSet, 'exerciseId' | 'createdAt'>[]): number[] {
  const byTime = [...sets].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return [...new Set(byTime.map((s) => s.exerciseId))];
}

/** Same estimate as the API: Epley and Brzycki averaged, only for 1 to 12 reps. */
export function oneRm(weight: number, reps: number): number | null {
  if (reps < 1 || reps > 12 || weight <= 0) return null;
  return (weight * (1 + reps / 30) + weight / (1.0278 - 0.0278 * reps)) / 2;
}

/** The side a new set starts with: the one the person started with last time. */
export function firstSide(): Side {
  try { return localStorage.getItem('gg_first_side') === 'right' ? 'right' : 'left'; } catch { return 'left'; }
}

export function rememberFirstSide(side: Side) {
  try { localStorage.setItem('gg_first_side', side); } catch { /* private mode */ }
}
