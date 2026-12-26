import type { Muscle, MuscleGroup } from './api-response.model';

export interface Exercise {
  id: number;
  name: string;
  description: string;
  executionTip: string;
  muscleGroup: MuscleGroup;
  /** The muscle it works most. The person's own choice, like unilateral. Missing on their own exercises from before there were muscles. */
  muscle?: Muscle | null;
  /** The member who made it for themselves; null for the shared catalog. */
  ownerId?: number | null;
  /** The English name of a translated catalog exercise, so it is found by either. */
  originalName?: string;
  /** Its sets are logged per side. For a catalog exercise, the person's own choice if they made one. */
  unilateral?: boolean;
  /** Its sets are logged in seconds. The person's own choice, like unilateral. */
  timed?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** An estimate of the most weight lifted once, from the best recent set. */
export interface OneRepMax {
  oneRm: number;
  weight: number;
  repetitions: number;
  date: string;
}

export interface CreateExerciseDto {
  name: string;
  description: string;
  executionTip: string;
  muscleGroup: MuscleGroup;
  muscle?: Muscle;
  unilateral?: boolean;
  timed?: boolean;
}

export interface UpdateExerciseDto {
  name?: string;
  description?: string;
  executionTip?: string;
  muscleGroup?: MuscleGroup;
  muscle?: Muscle;
  unilateral?: boolean;
  timed?: boolean;
}
