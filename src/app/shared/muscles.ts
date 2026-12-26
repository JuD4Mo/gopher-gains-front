import type { Muscle, MuscleGroup } from '../models/api-response.model';
import type { Exercise } from '../models/exercise.model';

/** The group each muscle belongs to, in the order they are listed. Same as the API's. */
export const GROUP_OF: Record<Muscle, MuscleGroup> = {
  chest: 'chest', lats: 'back', 'upper back': 'back', traps: 'back', 'lower back': 'back', delts: 'delts',
  biceps: 'arms', triceps: 'arms', forearms: 'arms',
  quads: 'legs', hamstrings: 'legs', glutes: 'legs', calves: 'legs', adductors: 'legs', abs: 'abs',
};
export const MUSCLES = Object.keys(GROUP_OF) as Muscle[];

export const isMuscle = (m: string): m is Muscle => Object.hasOwn(GROUP_OF, m);

/** What an exercise counts for: the muscle it works most, or its group when that is all there is (a person's own exercise from before muscles). */
export const muscleOf = (e: Pick<Exercise, 'muscle' | 'muscleGroup'>): Muscle | MuscleGroup => e.muscle ?? e.muscleGroup;
