import { describe, expect, it } from 'vitest';
import type { ExerciseSet, Side } from '../models/exercise-set.model';
import { sessionText } from './share-text';

let id = 0;
const set = (stepNumber: number, weight: number, repetitions: number, more: Partial<ExerciseSet> = {}): ExerciseSet => ({
  id: ++id, wsessionId: 1, exerciseId: 1, stepNumber, weight, repetitions, rir: 2, toFailure: false, effortScale: 'rir', createdAt: '', ...more,
});
const side = (s: Side) => ({ side: s });

describe('sessionText', () => {
  it('writes each exercise with its sets in order', () => {
    const text = sessionText('Chest · Dec 20, 2026', [
      { name: 'Bench press', sets: [set(2, 100, 8, { rir: 1 }), set(1, 100, 10)] },
    ]);
    expect(text).toBe('Chest · Dec 20, 2026\n\nBench press:\nSet 1: 100 kg x 10 reps RIR 2\nSet 2: 100 kg x 8 reps RIR 1');
  });

  it('leaves out exercises with nothing logged yet', () => {
    const text = sessionText('Today', [{ name: 'Bench press', sets: [set(1, 60, 5)] }, { name: 'Row', sets: [] }]);
    expect(text).not.toContain('Row');
  });

  it('names warm-ups apart and keeps pounds', () => {
    const text = sessionText('Today', [{ name: 'Row', sets: [set(1, 20, 10, { warmup: true }), set(2, 54.43, 8, { weightUnit: 'lb' })] }]);
    expect(text).toBe('Today\n\nRow:\nSet W1: 20 kg x 10 reps RIR 2\nSet 1: 120 lb x 8 reps RIR 2');
  });

  it('writes holds in seconds', () => {
    const text = sessionText('Today', [{ name: 'Plank', sets: [set(1, 0, 45, { unit: 'seconds' }), set(2, 10, 30, { unit: 'seconds' })] }]);
    expect(text).toBe('Today\n\nPlank:\nSet 1: 45 s RIR 2\nSet 2: 10 kg x 30 s RIR 2');
  });

  it('keeps RPE, failure, sides and the note', () => {
    const text = sessionText('Today', [
      { name: 'One arm row', note: 'Shoulder felt tight', sets: [set(1, 12, 10, side('right')), set(1, 12.5, 8, { ...side('left'), effortScale: 'rpe', rir: 1.5 })] },
      { name: 'Dips', sets: [set(1, 0, 12, { toFailure: true, rir: 0 })] },
    ]);
    expect(text).toBe([
      'Today', '',
      'One arm row:', 'Shoulder felt tight',
      'Set 1 Left: 12.5 kg x 8 reps RPE 8.5',
      'Set 1 Right: 12 kg x 10 reps RIR 2', '',
      'Dips:', 'Set 1: 0 kg x 12 reps to failure',
    ].join('\n'));
  });
});
