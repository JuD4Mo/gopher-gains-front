import type { ExerciseSet, SetUnit, Side } from '../models/exercise-set.model';
import { plural } from '../core/i18n/i18n';
import { amount } from './unit';

/** The best set of one session with one exercise. reps counts what the line's unit says. */
export interface ProgressPoint { sessionId: number; date: string; weight: number; reps: number; }

/** The best set of each session with one exercise, on one side (or none) and in one unit, oldest first. */
export interface ProgressLine { key: string; exerciseId: number; side: Side | null; unit: SetUnit; points: ProgressPoint[]; }

/** How a set compares with the same set last time: today minus last. */
export interface SetMark { dir: 'up' | 'same' | 'down'; kg: number; reps: number; unit?: SetUnit; }

/** Heavier wins; at the same weight, more reps (or longer). */
const better = (a: ExerciseSet, b: ExerciseSet) => a.weight > b.weight || (a.weight === b.weight && a.repetitions > b.repetitions);

/**
 * One line per exercise, side and unit, one point per session with its best set.
 * A point is dated by the session start (startOf), else by the set. Only the
 * last `limit` sessions are kept. The line trained most recently comes first.
 */
export function bestPerSession(sets: ExerciseSet[], startOf: Map<number, string>, limit = 8): ProgressLine[] {
  const best = new Map<string, Map<number, ExerciseSet>>();
  for (const s of sets) {
    const key = `${s.exerciseId}:${s.side ?? ''}${s.unit === 'seconds' ? ':s' : ''}`;
    const bySession = best.get(key) ?? new Map<number, ExerciseSet>();
    const prev = bySession.get(s.wsessionId);
    if (!prev || better(s, prev)) bySession.set(s.wsessionId, s);
    best.set(key, bySession);
  }
  const time = (d: string) => new Date(d).getTime() || 0;
  const lines: ProgressLine[] = [];
  for (const [key, bySession] of best) {
    const points = [...bySession.values()]
      .map((s) => ({ sessionId: s.wsessionId, date: startOf.get(s.wsessionId) ?? s.createdAt, weight: s.weight, reps: s.repetitions }))
      .sort((a, b) => time(a.date) - time(b.date) || a.sessionId - b.sessionId)
      .slice(-limit);
    const first = [...bySession.values()][0];
    lines.push({ key, exerciseId: first.exerciseId, side: first.side ?? null, unit: first.unit ?? 'reps', points });
  }
  return lines.sort((a, b) => time(b.points.at(-1)!.date) - time(a.points.at(-1)!.date));
}

/**
 * How many lines went up in the last `days` days: their last point, if it is
 * that recent, against the last point from before. Heavier wins; at the same
 * weight, more reps. Lines with nothing recent or nothing older are left out.
 */
export function goingUp(lines: ProgressLine[], now: number, days = 28): { up: number; total: number } {
  const since = now - days * 86400000;
  let up = 0, total = 0;
  for (const l of lines) {
    const last = l.points.at(-1);
    const before = l.points.filter((p) => Date.parse(p.date) < since).at(-1);
    if (!last || !before || Date.parse(last.date) < since) continue;
    total += 1;
    if (last.weight > before.weight || (last.weight === before.weight && last.reps > before.reps)) up += 1;
  }
  return { up, total };
}

/** Compares a set with the set of the same number, side and unit last time; null when there was none. */
export function compareSet(today: ExerciseSet, last: ExerciseSet[]): SetMark | null {
  const same = last.find((s) => s.stepNumber === today.stepNumber && (s.side ?? null) === (today.side ?? null) && (s.unit ?? 'reps') === (today.unit ?? 'reps'));
  if (!same) return null;
  const kg = Math.round((today.weight - same.weight) * 100) / 100;
  const reps = today.repetitions - same.repetitions;
  const dir = (kg > 0 && reps >= 0) || (kg === 0 && reps > 0) ? 'up' : kg === 0 && reps === 0 ? 'same' : 'down';
  return { dir, kg, reps, unit: today.unit };
}

/** The change in a few characters: +2.5 kg, +1 rep, +5 s, =, −1 rep. */
export function markText(m: SetMark): string {
  if (m.dir === 'same') return '=';
  const sign = (n: number) => (n > 0 ? '+' : '−');
  const useKg = m.dir === 'up' ? m.kg > 0 : m.kg < 0;
  if (useKg) return `${sign(m.kg)}${Math.abs(m.kg)} kg`;
  if (m.unit === 'seconds') return `${sign(m.reps)}${amount(Math.abs(m.reps), m.unit)}`;
  return `${sign(m.reps)}${plural(Math.abs(m.reps), '{n} rep', '{n} reps')}`;
}

/** A line of holds at one weight draws its seconds: the kilos would be flat. */
export function drawsSeconds(points: ProgressPoint[], unit: SetUnit): boolean {
  return unit === 'seconds' && points.every((p) => p.weight === points[0].weight);
}
