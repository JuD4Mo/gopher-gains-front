import { describe, expect, it } from 'vitest';
import type { ExerciseSet, Side } from '../models/exercise-set.model';
import { bySetThenSide, catalogUnilateral, nextSlot, oneRm, trainedOrder } from './sides';

const set = (stepNumber: number, side: Side | null = null, id = stepNumber * 10 + (side === 'right' ? 2 : side === 'left' ? 1 : 0)): ExerciseSet => ({
  id, wsessionId: 1, exerciseId: 1, stepNumber, weight: 10, repetitions: 8, rir: 2, toFailure: false, effortScale: 'rir', createdAt: '', side,
});

describe('catalogUnilateral', () => {
  it('marks one arm, single leg, unilateral and pistol by the English name', () => {
    expect(catalogUnilateral('Dumbbell one arm row')).toBe(true);
    expect(catalogUnilateral('Single leg press')).toBe(true);
    expect(catalogUnilateral('Cable unilateral raise')).toBe(true);
    expect(catalogUnilateral('Pistol squat')).toBe(true);
  });
  it('leaves lunges and alternating exercises alone', () => {
    expect(catalogUnilateral('Barbell lunge')).toBe(false);
    expect(catalogUnilateral('Band alternating biceps curl')).toBe(false);
  });
});

describe('nextSlot', () => {
  it('starts at set 1', () => {
    expect(nextSlot([], true)).toEqual({ step: 1, side: 'left' });
    expect(nextSlot([], true, 'right')).toEqual({ step: 1, side: 'right' });
    expect(nextSlot([], false)).toEqual({ step: 1, side: null });
  });
  it('finishes the other side of a half logged set', () => {
    expect(nextSlot([set(1, 'left')], true)).toEqual({ step: 1, side: 'right' });
    expect(nextSlot([set(1, 'right')], true)).toEqual({ step: 1, side: 'left' });
  });
  it('opens a new set once both sides are in', () => {
    expect(nextSlot([set(1, 'left'), set(1, 'right')], true)).toEqual({ step: 2, side: 'left' });
    expect(nextSlot([set(1, 'left'), set(1, 'right')], true, 'right')).toEqual({ step: 2, side: 'right' });
  });
  it('goes on after sets logged before the exercise was by side', () => {
    expect(nextSlot([set(1), set(2)], true)).toEqual({ step: 3, side: 'left' });
  });
  it('counts on without sides when not unilateral', () => {
    expect(nextSlot([set(1)], false)).toEqual({ step: 2, side: null });
    expect(nextSlot([set(1, 'left')], false)).toEqual({ step: 2, side: null });
  });
});

describe('bySetThenSide', () => {
  it('orders by set, then no side, left, right', () => {
    const sorted = [set(2, 'right'), set(1, 'right'), set(2, 'left'), set(1, 'left'), set(1)].sort(bySetThenSide);
    expect(sorted.map((s) => `${s.stepNumber}${s.side ?? '-'}`)).toEqual(['1-', '1left', '1right', '2left', '2right']);
  });
});

describe('oneRm', () => {
  it('averages Epley and Brzycki for 1 to 12 reps', () => {
    const epley = 100 * (1 + 5 / 30), brzycki = 100 / (1.0278 - 0.0278 * 5);
    expect(oneRm(100, 5)).toBeCloseTo((epley + brzycki) / 2, 6);
  });
  it('gives nothing outside 1 to 12 reps or without weight', () => {
    expect(oneRm(100, 13)).toBeNull();
    expect(oneRm(100, 0)).toBeNull();
    expect(oneRm(0, 5)).toBeNull();
  });
});

describe('trainedOrder', () => {
  const at = (id: number, exerciseId: number, minute: number) => ({ id, exerciseId, createdAt: `2026-12-22T18:${String(minute).padStart(2, '0')}:00Z` });

  it('follows the time, not the ids: those made on the device go down', () => {
    expect(trainedOrder([at(-30, 7, 20), at(-20, 5, 10), at(-10, 9, 0)])).toEqual([9, 5, 7]);
  });
  it('places an exercise by its first set, also when some sets are synced', () => {
    expect(trainedOrder([at(-40, 5, 30), at(-20, 7, 10), at(12, 5, 0)])).toEqual([5, 7]);
  });
});
