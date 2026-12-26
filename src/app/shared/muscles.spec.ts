import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../core/offline/catalog';
import { ES } from '../core/i18n/es';
import { GROUP_OF, MUSCLES, isMuscle, muscleOf } from './muscles';

const muscle = (name: string) => EXERCISES.find((e) => e[1].toLowerCase() === name)?.[3];

describe('the catalog', () => {
  it('gives every exercise a muscle of its group', () => {
    expect(EXERCISES.filter(([, , group, m]) => !isMuscle(m) || GROUP_OF[m] !== group)).toEqual([]);
  });
  it('puts each exercise on the muscle it works most', () => {
    expect(['sled hack squat', 'barbell full squat', 'sled 45° leg press', 'barbell romanian deadlift', 'barbell deadlift', 'barbell bench press'].map(muscle))
      .toEqual(['quads', 'quads', 'quads', 'hamstrings', 'glutes', 'chest']);
  });
});

it('has a Spanish name for every muscle', () => {
  expect(MUSCLES.filter((m) => !(m.charAt(0).toUpperCase() + m.slice(1) in ES))).toEqual([]);
});

it('falls back to the group without a muscle', () => {
  expect(muscleOf({ muscleGroup: 'legs' })).toBe('legs');
  expect(muscleOf({ muscleGroup: 'legs', muscle: 'calves' })).toBe('calves');
});
