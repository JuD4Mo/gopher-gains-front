import { describe, expect, it } from 'vitest';
import type { ExerciseSet, Side } from '../models/exercise-set.model';
import { bestPerSession, compareSet, goingUp, markText, measureOf, strength, valueOf, type ProgressLine } from './progress';

let next = 1;
const set = (step: number, weight: number, reps: number, side: Side | null = null, session = 1, exerciseId = 1): ExerciseSet => ({
  id: next++, wsessionId: session, exerciseId, stepNumber: step, weight, repetitions: reps, rir: 2, toFailure: false,
  effortScale: 'rir', createdAt: `2026-01-${String(session).padStart(2, '0')}T10:00:00Z`, side,
});

describe('bestPerSession', () => {
  it('picks the strongest set: weight, reps and effort together', () => {
    const [line] = bestPerSession([set(1, 60, 8), set(2, 62.5, 5), set(3, 62.5, 8)], new Map());
    expect(line.points).toHaveLength(1);
    expect(line.points[0]).toMatchObject({ sessionId: 1, weight: 62.5, reps: 8, rir: 2 });
    const easier = { ...set(4, 62.5, 8), rir: 4 };
    expect(bestPerSession([set(3, 62.5, 8), easier], new Map())[0].points[0].rir).toBe(4);
  });

  it('leaves out warm-ups, also as the only sets of a session', () => {
    expect(bestPerSession([{ ...set(1, 100, 8), warmup: true }, set(2, 60, 8)], new Map())[0].points[0].weight).toBe(60);
    expect(bestPerSession([{ ...set(1, 100, 8), warmup: true }], new Map())).toEqual([]);
  });

  it('keeps the last 8 sessions, oldest first, dated by the session start', () => {
    const sets = Array.from({ length: 10 }, (_, i) => set(1, 50 + i, 8, null, i + 1));
    const starts = new Map(Array.from({ length: 10 }, (_, i) => [i + 1, `2026-02-${String(i + 1).padStart(2, '0')}T08:00:00Z`] as [number, string]));
    const [line] = bestPerSession(sets, starts);
    expect(line.points.map((p) => p.sessionId)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
    expect(line.points[0].date).toBe('2026-02-03T08:00:00Z');
  });

  it('gives each side its own line, and sets without a side another', () => {
    const lines = bestPerSession([set(1, 10, 8, 'left'), set(1, 10, 8, 'right'), set(1, 10, 8)], new Map());
    expect(lines.map((l) => l.key).sort()).toEqual(['1:', '1:left', '1:right']);
  });

  it('puts the line trained most recently first', () => {
    const lines = bestPerSession([set(1, 10, 8, null, 1, 1), set(1, 10, 8, null, 5, 2), set(1, 10, 8, null, 3, 3)], new Map());
    expect(lines.map((l) => l.exerciseId)).toEqual([2, 3, 1]);
  });
});

describe('compareSet', () => {
  const at = (w: number, r: number, rir = 2, more: Partial<ExerciseSet> = {}) => ({ ...set(1, w, r, null, 2), rir, ...more });
  const against = (last: ExerciseSet, today: ExerciseSet) => compareSet(today, [today], [last]);
  const text = (last: ExerciseSet, today: ExerciseSet) => { const m = against(last, today)!; return `${m.dir} ${markText(m)}`; };

  it('is up when something got better and nothing worse', () => {
    expect(text(at(60, 8), at(62.5, 8))).toBe('up +2.5 kg');
    expect(text(at(60, 8), at(60, 9))).toBe('up +1 rep');
    expect(text(at(150, 11, 5), at(160, 12, 5))).toBe('up +10 kg · +1 rep');
  });
  it('counts less effort as progress, in the scale of the set', () => {
    expect(text(at(150, 10, 5), at(150, 10, 6, { effortScale: 'rpe' }))).toBe('up RPE −1');
    expect(text(at(150, 10, 1), at(150, 10, 2.5))).toBe('up RIR +1.5');
    expect(text(at(150, 10, 2), at(150, 10, 1))).toBe('down RIR −1');
  });
  it('is down when something got worse and nothing better', () => {
    expect(text(at(60, 8), at(60, 7))).toBe('down −1 rep');
    expect(text(at(60, 8), at(57.5, 7))).toBe('down −2.5 kg · −1 rep');
  });
  it('lets the strength decide when it is mixed, and shows it all', () => {
    expect(text(at(140, 11, 1), at(170, 5, 1))).toBe('up +30 kg · −6 reps');
    expect(text(at(60, 12, 1), at(62.5, 6, 1))).toBe('down +2.5 kg · −6 reps');
    expect(text(at(100, 10, 1), at(100, 11, 0))).toBe('same +1 rep · RIR −1');
  });
  it('without weight, goes by the reps it could reach', () => {
    expect(text(at(0, 10, 2), at(0, 13, 0))).toBe('up +3 reps · RIR −2');
    expect(text(at(0, 10, 2), at(0, 11, 0))).toBe('down +1 rep · RIR −2');
  });
  it('is the same with the same numbers', () => expect(text(at(60, 8), at(60, 8))).toBe('same ='));
  it('writes pounds as pounds and ignores the rounding between units', () => {
    expect(text(at(54.43, 8, 2, { weightUnit: 'lb' }), at(56.7, 8, 2, { weightUnit: 'lb' }))).toBe('up +5 lb');
    expect(text(at(54.43, 8, 2, { weightUnit: 'lb' }), at(54.4, 8))).toBe('same =');
  });
  it('matches the effective sets by their place, not counting warm-ups', () => {
    const last = [set(1, 100, 8), set(2, 95, 8)];
    const today = [{ ...set(1, 40, 10, null, 2), warmup: true }, set(2, 102.5, 8, null, 2), set(3, 95, 8, null, 2), set(4, 95, 8, null, 2)];
    expect(today.map((s) => compareSet(s, today, last)?.kg ?? null)).toEqual([null, 2.5, 0, null]);
  });
  it('compares by side', () => {
    const last = [set(1, 10, 8, 'left', 1), set(1, 12, 8, 'right', 1)];
    const today = [set(1, 12, 8, 'left', 2), set(1, 12, 8, 'right', 2), set(1, 12, 8, null, 2)];
    expect(today.map((s) => compareSet(s, today, last)?.dir ?? null)).toEqual(['up', 'same', null]);
  });
});

describe('goingUp', () => {
  const now = Date.parse('2026-12-22T12:00:00Z');
  const line = (key: string, ...pts: [string, number, number][]): ProgressLine => ({
    key, exerciseId: 1, side: null, unit: 'reps',
    points: pts.map(([date, weight, reps], i) => ({ sessionId: i + 1, date: `${date}T18:00:00Z`, weight, reps, rir: 2 })),
  });

  it('compares the last point with the last one from before the 4 weeks', () => {
    const lines = [
      line('a', ['2026-11-01', 50, 8], ['2026-11-20', 55, 8], ['2026-12-20', 57.5, 8]), // up against 55
      line('b', ['2026-11-20', 80, 8], ['2026-12-18', 80, 8]),                         // same: not up
      line('c', ['2026-11-20', 60, 8], ['2026-12-18', 60, 9]),                         // more reps: up
      line('d', ['2026-11-20', 60, 8], ['2026-12-18', 57.5, 8]),                       // lighter: not up
    ];
    expect(goingUp(lines, now)).toEqual({ up: 2, total: 4 });
  });

  it('leaves out lines not trained lately or with nothing older to compare', () => {
    const lines = [
      line('old', ['2026-10-01', 50, 8], ['2026-11-01', 60, 8]),   // nothing in the last 4 weeks
      line('new', ['2026-12-10', 50, 8], ['2026-12-20', 60, 8]),   // nothing before them
    ];
    expect(goingUp(lines, now)).toEqual({ up: 0, total: 0 });
  });
});

describe('sets in seconds', () => {
  const hold = (step: number, weight: number, secs: number, session = 1): ExerciseSet => ({ ...set(step, weight, secs, null, session), unit: 'seconds' });

  it('have a line of their own', () => {
    const lines = bestPerSession([set(1, 0, 8), hold(2, 0, 45), hold(3, 0, 50)], new Map());
    expect(lines.map((l) => [l.key, l.unit, l.points[0].reps])).toEqual(expect.arrayContaining([['1:', 'reps', 8], ['1::s', 'seconds', 50]]));
  });
  it('compare with seconds, never with reps', () => {
    expect(markText(compareSet(hold(1, 0, 50, 2), [hold(1, 0, 50, 2)], [hold(1, 0, 45)])!)).toBe('+5 s');
    expect(markText(compareSet(hold(1, 0, 40, 2), [hold(1, 0, 40, 2)], [hold(1, 0, 45)])!)).toBe('−5 s');
    expect(compareSet(hold(1, 0, 50, 2), [hold(1, 0, 50, 2)], [set(1, 0, 8)])).toBeNull();
  });
  it('draw seconds unless the weight changes', () => {
    const at = (weight: number) => ({ sessionId: 1, date: '', weight, reps: 45, rir: 2 });
    expect(measureOf([at(0), at(0)], 'seconds')).toBe('seconds');
    expect(measureOf([at(0), at(5)], 'seconds')).toBe('weight');
  });
});

describe('measure', () => {
  const p = (weight: number, reps: number, rir: number) => ({ sessionId: 1, date: '', weight, reps, rir });
  it('is the strength, or the reps when there is never weight', () => {
    expect(measureOf([p(0, 10, 2), p(5, 8, 2)], 'reps')).toBe('strength');
    expect(measureOf([p(0, 10, 2)], 'reps')).toBe('reps');
    expect(valueOf(p(0, 10, 2), 'reps')).toBe(12);
    expect(strength(p(150, 10, 5))).toBe(225);
  });
});
