import { describe, expect, it } from 'vitest';
import type { ExerciseSet, Side } from '../models/exercise-set.model';
import { bestPerSession, compareSet, drawsSeconds, goingUp, markText, type ProgressLine } from './progress';

let next = 1;
const set = (step: number, weight: number, reps: number, side: Side | null = null, session = 1, exerciseId = 1): ExerciseSet => ({
  id: next++, wsessionId: session, exerciseId, stepNumber: step, weight, repetitions: reps, rir: 2, toFailure: false,
  effortScale: 'rir', createdAt: `2026-01-${String(session).padStart(2, '0')}T10:00:00Z`, side,
});

describe('bestPerSession', () => {
  it('picks the heaviest set, then the one with most reps', () => {
    const [line] = bestPerSession([set(1, 60, 8), set(2, 62.5, 5), set(3, 62.5, 6)], new Map());
    expect(line.points).toHaveLength(1);
    expect(line.points[0]).toMatchObject({ sessionId: 1, weight: 62.5, reps: 6 });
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
  const last = [set(1, 60, 8, null, 1), set(2, 60, 8, null, 1)];
  const today = (w: number, r: number, step = 1, side: Side | null = null) => compareSet(set(step, w, r, side, 2), last);

  it('is up with more weight and the same reps or more', () => {
    expect(today(62.5, 8)).toEqual({ dir: 'up', kg: 2.5, reps: 0 });
    expect(today(62.5, 9)).toEqual({ dir: 'up', kg: 2.5, reps: 1 });
  });
  it('is up with the same weight and more reps', () => expect(today(60, 9)).toEqual({ dir: 'up', kg: 0, reps: 1 }));
  it('is the same with the same numbers', () => expect(today(60, 8)).toEqual({ dir: 'same', kg: 0, reps: 0 }));
  it('is down otherwise', () => {
    expect(today(60, 7)?.dir).toBe('down');
    expect(today(62.5, 6)?.dir).toBe('down');
    expect(today(57.5, 10)?.dir).toBe('down');
  });
  it('rounds the weight change', () => expect(today(61.25, 8)?.kg).toBe(1.25));
  it('has no mark when last time had no such set', () => {
    expect(today(60, 8, 3)).toBeNull();
    expect(today(60, 8, 1, 'left')).toBeNull();
  });
  it('compares by side', () => {
    const bySide = [set(1, 10, 8, 'left', 1), set(1, 12, 8, 'right', 1)];
    expect(compareSet(set(1, 12, 8, 'left', 2), bySide)?.dir).toBe('up');
    expect(compareSet(set(1, 12, 8, 'right', 2), bySide)?.dir).toBe('same');
  });
});

describe('markText', () => {
  it('names the weight when it went up, else the reps', () => {
    expect(markText({ dir: 'up', kg: 2.5, reps: 0 })).toBe('+2.5 kg');
    expect(markText({ dir: 'up', kg: 1.25, reps: 3 })).toBe('+1.25 kg');
    expect(markText({ dir: 'up', kg: 0, reps: 1 })).toBe('+1 rep');
    expect(markText({ dir: 'up', kg: 0, reps: 2 })).toBe('+2 reps');
  });
  it('is = when nothing changed', () => expect(markText({ dir: 'same', kg: 0, reps: 0 })).toBe('='));
  it('names the weight first when it went down, else the reps', () => {
    expect(markText({ dir: 'down', kg: 0, reps: -1 })).toBe('−1 rep');
    expect(markText({ dir: 'down', kg: -2.5, reps: 2 })).toBe('−2.5 kg');
    expect(markText({ dir: 'down', kg: 2.5, reps: -2 })).toBe('−2 reps');
  });
});

describe('goingUp', () => {
  const now = Date.parse('2026-12-22T12:00:00Z');
  const line = (key: string, ...pts: [string, number, number][]): ProgressLine => ({
    key, exerciseId: 1, side: null, unit: 'reps',
    points: pts.map(([date, weight, reps], i) => ({ sessionId: i + 1, date: `${date}T18:00:00Z`, weight, reps })),
  });

  it('compares the last point with the last one from before the 4 weeks', () => {
    const lines = [
      line('a', ['2026-11-01', 50, 8], ['2026-11-20', 55, 8], ['2026-12-20', 57.5, 8]), // up against 55
      line('b', ['2026-11-20', 80, 8], ['2026-12-18', 80, 8]),                         // same: not up
      line('c', ['2026-11-20', 60, 8], ['2026-12-18', 60, 9]),                         // more reps: up
      line('d', ['2026-11-20', 60, 8], ['2026-12-18', 57.5, 10]),                      // lighter: not up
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
    expect(markText(compareSet(hold(1, 0, 50, 2), [hold(1, 0, 45)])!)).toBe('+5 s');
    expect(markText(compareSet(hold(1, 0, 40, 2), [hold(1, 0, 45)])!)).toBe('−5 s');
    expect(compareSet(hold(1, 0, 50, 2), [set(1, 0, 8)])).toBeNull();
  });
  it('draw seconds unless the weight changes', () => {
    const at = (weight: number) => ({ sessionId: 1, date: '', weight, reps: 45 });
    expect(drawsSeconds([at(0), at(0)], 'seconds')).toBe(true);
    expect(drawsSeconds([at(0), at(5)], 'seconds')).toBe(false);
    expect(drawsSeconds([at(0), at(0)], 'reps')).toBe(false);
  });
});
