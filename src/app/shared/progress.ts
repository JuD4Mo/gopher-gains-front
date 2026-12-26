import type { ExerciseSet, SetUnit, Side, WeightUnit } from '../models/exercise-set.model';
import { convert, scaleOf, type EffortScale } from '../core/services/effort.service';
import { plural } from '../core/i18n/i18n';
import { effective, ordinal } from './sets';
import { amount, decimal, fromKg } from './unit';

/** The best set of one session with one exercise. reps counts what the line's unit says; weight is kilos. */
export interface ProgressPoint { sessionId: number; date: string; weight: number; reps: number; rir: number; weightUnit?: WeightUnit; effortScale?: ExerciseSet['effortScale']; }

/** The best set of each session with one exercise, on one side (or none) and in one unit, oldest first. */
export interface ProgressLine { key: string; exerciseId: number; side: Side | null; unit: SetUnit; points: ProgressPoint[]; }

/** How a set compares with the same set last time: today minus last. More rir is less effort. */
export interface SetMark { dir: 'up' | 'same' | 'down'; kg: number; reps: number; rir: number; unit?: SetUnit; weightUnit?: WeightUnit; scale?: EffortScale; }

interface Lift { weight: number; reps: number; rir: number; }
const lift = (s: ExerciseSet): Lift => ({ weight: s.weight, reps: s.repetitions, rir: s.rir });

/**
 * The most that could be lifted once, in kilos (Epley), counting the reps left
 * in reserve as done: it puts weight, reps and effort in one number.
 */
export function strength({ weight, reps, rir }: Lift): number {
  return weight * (1 + (reps + rir) / 30);
}

/** Estimates closer than this are the same: 100 kg × 10 with one left, and × 11 with none. */
const TIE = 0.005;

/**
 * Above 0 when a is the better set, 0 when they are worth the same. By
 * strength; without weight, by the reps it could reach. Holds: heavier, then
 * longer, then easier.
 */
export function rank(a: Lift, b: Lift, unit: SetUnit = 'reps'): number {
  if (unit === 'seconds') return a.weight - b.weight || a.reps - b.reps || a.rir - b.rir;
  if (!a.weight && !b.weight) return a.reps + a.rir - (b.reps + b.rir);
  const x = strength(a), y = strength(b);
  return Math.abs(x - y) <= TIE * Math.max(x, y) ? 0 : x - y;
}

/**
 * One line per exercise, side and unit, one point per session with its best
 * effective set. A point is dated by the session start (startOf), else by the
 * set. Only the last `limit` sessions are kept. The line trained most recently
 * comes first.
 */
export function bestPerSession(sets: ExerciseSet[], startOf: Map<number, string>, limit = 8): ProgressLine[] {
  const best = new Map<string, Map<number, ExerciseSet>>();
  for (const s of sets.filter(effective)) {
    const key = `${s.exerciseId}:${s.side ?? ''}${s.unit === 'seconds' ? ':s' : ''}`;
    const bySession = best.get(key) ?? new Map<number, ExerciseSet>();
    const prev = bySession.get(s.wsessionId);
    if (!prev || rank(lift(s), lift(prev), s.unit) > 0) bySession.set(s.wsessionId, s);
    best.set(key, bySession);
  }
  const time = (d: string) => new Date(d).getTime() || 0;
  const lines: ProgressLine[] = [];
  for (const [key, bySession] of best) {
    const points = [...bySession.values()]
      .map((s) => ({ sessionId: s.wsessionId, date: startOf.get(s.wsessionId) ?? s.createdAt, ...lift(s), weightUnit: s.weightUnit, effortScale: s.effortScale }))
      .sort((a, b) => time(a.date) - time(b.date) || a.sessionId - b.sessionId)
      .slice(-limit);
    const first = [...bySession.values()][0];
    lines.push({ key, exerciseId: first.exerciseId, side: first.side ?? null, unit: first.unit ?? 'reps', points });
  }
  return lines.sort((a, b) => time(b.points.at(-1)!.date) - time(a.points.at(-1)!.date));
}

/**
 * How many lines went up in the last `days` days: their last point, if it is
 * that recent, against the last point from before. Lines with nothing recent
 * or nothing older are left out.
 */
export function goingUp(lines: ProgressLine[], now: number, days = 28): { up: number; total: number } {
  const since = now - days * 86400000;
  let up = 0, total = 0;
  for (const l of lines) {
    const last = l.points.at(-1);
    const before = l.points.filter((p) => Date.parse(p.date) < since).at(-1);
    if (!last || !before || Date.parse(last.date) < since) continue;
    total += 1;
    if (rank(last, before, l.unit) > 0) up += 1;
  }
  return { up, total };
}

/**
 * Compares an effective set with the one in the same place last time (the
 * second effective with the second effective, same side and unit); null when
 * there was none. Everything better or equal is up, everything worse or equal
 * is down; when some went up and some down, rank() decides.
 */
export function compareSet(today: ExerciseSet, todaySets: ExerciseSet[], lastSets: ExerciseSet[]): SetMark | null {
  if (!effective(today)) return null;
  const place = ordinal(today.stepNumber, false, todaySets);
  const last = lastSets.find((s) => effective(s) && ordinal(s.stepNumber, false, lastSets) === place
    && (s.side ?? null) === (today.side ?? null) && (s.unit ?? 'reps') === (today.unit ?? 'reps'));
  if (!last) return null;
  // Under 0.1 kg it is only the rounding between pounds and kilos.
  const diff = Math.round((today.weight - last.weight) * 100) / 100;
  const kg = Math.abs(diff) < 0.1 ? 0 : diff;
  const reps = today.repetitions - last.repetitions;
  const rir = today.rir - last.rir;
  const changes = [kg, reps, rir];
  const better = changes.some((n) => n > 0), worse = changes.some((n) => n < 0);
  const verdict = better && worse ? rank(lift(today), lift(last), today.unit) : better ? 1 : worse ? -1 : 0;
  return { dir: verdict > 0 ? 'up' : verdict < 0 ? 'down' : 'same', kg, reps, rir, unit: today.unit, weightUnit: today.weightUnit, scale: scaleOf(today.effortScale) };
}

const signed = (n: number, text: string) => `${n > 0 ? '+' : '−'}${text}`;

/** Everything that changed: "+2.5 kg · −1 rep · RIR +1", or "=" when nothing did. Effort in the scale of today's set. */
export function markText(m: SetMark): string {
  const parts: string[] = [];
  if (m.kg) parts.push(signed(m.kg, `${decimal(fromKg(Math.abs(m.kg), m.weightUnit))} ${m.weightUnit ?? 'kg'}`));
  if (m.reps) parts.push(signed(m.reps, m.unit === 'seconds' ? amount(Math.abs(m.reps), m.unit) : plural(Math.abs(m.reps), '{n} rep', '{n} reps')));
  if (m.rir) {
    const scale = m.scale ?? 'RIR';
    // A change, so only the direction turns around: one more in reserve is one RPE less.
    parts.push(`${scale} ${signed(scale === 'RPE' ? -m.rir : m.rir, decimal(Math.abs(m.rir)))}`);
  }
  return parts.join(' · ') || '=';
}

/** What the height of a line's points stands for. */
export type Measure = 'strength' | 'reps' | 'seconds' | 'weight';

/** Strength; the reps it could reach when there is never weight. Holds: seconds, or the weight if it changes. */
export function measureOf(points: ProgressPoint[], unit: SetUnit): Measure {
  if (unit === 'seconds') return points.every((p) => p.weight === points[0].weight) ? 'seconds' : 'weight';
  return points.some((p) => p.weight > 0) ? 'strength' : 'reps';
}

export function valueOf(p: ProgressPoint, measure: Measure): number {
  if (measure === 'strength') return Math.round(strength(p) * 10) / 10;
  return measure === 'weight' ? p.weight : measure === 'seconds' ? p.reps : p.reps + p.rir;
}

/** "82.5 kg", "45 s" or "12 reps". */
export function valueText(n: number, measure: Measure): string {
  if (measure === 'seconds') return amount(n, 'seconds');
  return measure === 'reps' ? plural(n, '{n} rep', '{n} reps') : `${decimal(n)} kg`;
}

/** "RIR 2", "RPE 8": effort in the scale it was written in. */
export function effortText(rir: number, effortScale: string | undefined): string {
  const scale = scaleOf(effortScale);
  return `${scale} ${decimal(convert(scale, rir))}`;
}
