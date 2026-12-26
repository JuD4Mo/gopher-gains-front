import { describe, expect, it } from 'vitest';
import { daysLeft, freeSteps } from './trash';

describe('daysLeft', () => {
  const at = '2026-12-01T10:00:00.000Z', after = (days: number) => Date.parse(at) + days * 86_400_000;
  it('counts down from 30 and stays at 1 on the last day', () => {
    expect([0, 0.5, 1, 29.5, 31].map((d) => daysLeft({ deletedAt: at }, after(d)))).toEqual([30, 30, 29, 1, 1]);
  });
});

describe('freeSteps', () => {
  const s = (stepNumber: number, side: 'left' | 'right' | null = null) => ({ stepNumber, side });
  it('keeps the step when nobody took it', () => expect([...freeSteps([s(2)], [s(1), s(3)])]).toEqual([[2, 2]]));
  it('moves to the end when another set took it', () => expect([...freeSteps([s(3)], [s(1), s(2), s(3)])]).toEqual([[3, 4]]));
  it('puts a side back next to the other', () => expect([...freeSteps([s(2, 'left')], [s(2, 'right')])]).toEqual([[2, 2]]));
  it('moves both sides of a set together', () => expect([...freeSteps([s(1, 'left'), s(1, 'right')], [s(1)])]).toEqual([[1, 2]]));
});
