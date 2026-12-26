import { describe, expect, it } from 'vitest';
import type { ExerciseSet } from '../models/exercise-set.model';
import { countSets, setNumber, setRows, volume, weeklyVolume, weeksOf } from './sets';

let id = 0;
const set = (stepNumber: number, weight: number, repetitions: number, more: Partial<ExerciseSet> = {}): ExerciseSet => ({
  id: ++id, wsessionId: 1, exerciseId: 1, stepNumber, weight, repetitions, rir: 2, toFailure: false, effortScale: 'rir', createdAt: '', ...more,
});

describe('setNumber', () => {
  const sets = [set(1, 40, 10, { warmup: true }), set(2, 60, 5, { warmup: true }), set(4, 100, 8), set(5, 100, 7)];
  it('counts warm-ups and effective sets apart, without gaps', () => {
    expect(sets.map((s) => setNumber(s.stepNumber, !!s.warmup, sets))).toEqual(['W1', 'W2', '1', '2']);
  });
  it('numbers the set that comes next', () => {
    expect(setNumber(6, false, sets)).toBe('3');
    expect(setNumber(6, true, sets)).toBe('W3');
  });
});

describe('volume', () => {
  it('adds weight times reps', () => expect(volume([set(1, 100, 8), set(2, 100, 7)])).toBe(1500));
  it('leaves out seconds and warm-ups, whatever the RIR of the rest', () => {
    expect(volume([set(1, 10, 8), set(2, 10, 60, { unit: 'seconds' }), set(3, 50, 10, { warmup: true }), set(4, 10, 1, { rir: 6 })])).toBe(90);
  });
  it('counts both sides as one set and adds their kilos', () => {
    const sides = [set(1, 14, 10, { side: 'left' }), set(1, 14, 9, { side: 'right' })];
    expect(countSets(sides)).toBe(1);
    expect(volume(sides)).toBe(266);
  });
});

describe('setRows', () => {
  it('puts left and right of a set in one row', () => {
    const rows = setRows([set(2, 14, 9, { side: 'right' }), set(1, 10, 12, { warmup: true, side: 'left' }), set(2, 14, 10, { side: 'left' })]);
    expect(rows.map((r) => [r.label, r.left?.repetitions, r.right?.repetitions])).toEqual([['W1', 12, undefined], ['1', 10, 9]]);
  });
});

describe('weeklyVolume', () => {
  const now = new Date(2026, 11, 26, 12); // a Saturday
  const starts = new Map([[1, new Date(2026, 11, 21, 0, 5).toISOString()], [2, new Date(2026, 11, 20, 23, 50).toISOString()], [3, new Date(2026, 9, 1).toISOString()]]);
  it('goes Monday to Sunday by the start of the session, with empty weeks', () => {
    const weeks = weeklyVolume([set(1, 100, 8), set(2, 100, 7), set(1, 50, 10, { wsessionId: 2 }), set(1, 50, 10, { wsessionId: 3 })], starts, now, 3);
    expect(weeks.map((w) => [w.start.getDate(), w.sets, w.kg])).toEqual([[7, 0, 0], [14, 1, 500], [21, 2, 1500]]);
  });
  it('begins with the first week that has a set, and keeps the empty ones after it', () => {
    const three = new Map([[1, new Date(2026, 11, 8).toISOString()]]);
    expect(weeklyVolume([set(1, 100, 8)], three, now).map((w) => [w.start.getDate(), w.sets])).toEqual([[7, 1], [14, 0], [21, 0]]);
    expect(weeklyVolume([], new Map(), now)).toHaveLength(1);
    expect(weeklyVolume([set(1, 50, 10, { wsessionId: 3 })], starts, now)).toHaveLength(8);
  });
  it('splits a week by exercise, and the parts add up', () => {
    const [week] = weeklyVolume([set(1, 40, 10, { warmup: true }), set(2, 100, 8), set(3, 100, 7), set(1, 20, 12, { exerciseId: 2 }), set(1, 5, 9, { exerciseId: 3, warmup: true })], starts, now, 1);
    expect([...week.byExercise]).toEqual([[1, { sets: 2, kg: 1500 }], [2, { sets: 1, kg: 240 }]]);
    expect([week.sets, week.kg]).toEqual([3, 1740]);
    expect(weeksOf([week], (id) => id === 2)[0]).toMatchObject({ sets: 1, kg: 240 });
  });
});
