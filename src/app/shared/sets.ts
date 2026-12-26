import type { ExerciseSet, Side } from '../models/exercise-set.model';
import { t } from '../core/i18n/i18n';

type Numbered = Pick<ExerciseSet, 'stepNumber' | 'warmup'>;

/** Only the warm-up mark leaves a set out; its RIR does not. */
export const effective = (s: { warmup?: boolean }): boolean => !s.warmup;

/** The place of a step among the sets of its kind, warm-up or effective, of one exercise in one session. Both sides of a set share it. */
export function ordinal(step: number, warmup: boolean, sets: Numbered[]): number {
  const before = new Set(sets.filter((s) => !!s.warmup === warmup && s.stepNumber < step).map((s) => s.stepNumber));
  return before.size + 1;
}

/** "2" for the second effective set, "W1" for the first warm-up. */
export function setNumber(step: number, warmup: boolean, sets: Numbered[]): string {
  const n = ordinal(step, warmup, sets);
  return warmup ? t('W{n}', { n }) : String(n);
}

/** Effective sets. Left and right of the same set are one. */
export function countSets(sets: ExerciseSet[], warmup = false): number {
  return new Set(sets.filter((s) => !!s.warmup === warmup).map((s) => `${s.wsessionId}:${s.exerciseId}:${s.stepNumber}`)).size;
}

/** Tonnage: weight times reps of the effective sets, in kilos, both sides added. Holding a weight moves none. */
export function volume(sets: Pick<ExerciseSet, 'weight' | 'repetitions' | 'unit' | 'warmup'>[]): number {
  return sets.reduce((sum, s) => (s.unit === 'seconds' || !effective(s) ? sum : sum + s.weight * s.repetitions), 0);
}

/** One row of a past session: a set, with its left and right when it was logged by side. */
export interface SetRow { label: string; warmup: boolean; both: ExerciseSet | null; left: ExerciseSet | null; right: ExerciseSet | null; }

export function setRows(sets: ExerciseSet[]): SetRow[] {
  const rows = new Map<string, SetRow>();
  for (const s of [...sets].sort((a, b) => a.stepNumber - b.stepNumber)) {
    const warmup = !!s.warmup, key = `${s.stepNumber}:${warmup}`;
    const row = rows.get(key) ?? { label: setNumber(s.stepNumber, warmup, sets), warmup, both: null, left: null, right: null };
    row[(s.side as Side | null | undefined) ?? 'both'] = s;
    rows.set(key, row);
  }
  return [...rows.values()];
}

export interface Volume { sets: number; kg: number; }
/** A week of training, from its Monday, and what each exercise added to it. */
export interface Week extends Volume { start: Date; byExercise: Map<number, Volume>; }

/** The same weeks with only some exercises, such as those of one muscle. */
export function weeksOf(weeks: Week[], keep: (exerciseId: number) => boolean): Week[] {
  return weeks.map(({ start, byExercise }) => {
    const kept = new Map([...byExercise].filter(([id]) => keep(id)));
    return { start, ...total(kept.values()), byExercise: kept };
  });
}

/** Volumes added up. No set belongs to two exercises, so the parts give the whole. */
export function total(parts: Iterable<Volume>): Volume {
  let sets = 0, kg = 0;
  for (const p of parts) { sets += p.sets; kg += p.kg; }
  return { sets, kg };
}

const monday = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));

/**
 * Up to the last `count` weeks, oldest first and this one last. They begin with
 * the first week that has a set: before it there was no log, so a 0 would not
 * mean a week off. After it, weeks without training stay. A set belongs to the
 * week its session started.
 */
export function weeklyVolume(sets: ExerciseSet[], startOf: Map<number, string>, now: Date, count = 8): Week[] {
  const byWeek = new Map<number, ExerciseSet[]>();
  for (const s of sets) {
    const at = monday(new Date(startOf.get(s.wsessionId) ?? s.createdAt)).getTime();
    byWeek.set(at, [...(byWeek.get(at) ?? []), s]);
  }
  const last = monday(now);
  const first = Math.min(last.getTime(), ...byWeek.keys());
  const starts = Array.from({ length: count }, (_, i) => new Date(last.getFullYear(), last.getMonth(), last.getDate() - 7 * (count - 1 - i)));
  return starts.filter((start) => start.getTime() >= first).map((start) => {
    const byExercise = new Map<number, Volume>();
    const list = (byWeek.get(start.getTime()) ?? []).filter(effective);
    for (const id of new Set(list.map((s) => s.exerciseId))) {
      const own = list.filter((s) => s.exerciseId === id);
      byExercise.set(id, { sets: countSets(own), kg: volume(own) });
    }
    return { start, ...total(byExercise.values()), byExercise };
  });
}
