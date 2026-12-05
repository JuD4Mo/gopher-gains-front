import type { MuscleGroup } from './api-response.model';

export interface Exercise {
  id: number;
  name: string;
  description: string;
  executionTip: string;
  muscleGroup: MuscleGroup;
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
}

export interface UpdateExerciseDto {
  name?: string;
  description?: string;
  executionTip?: string;
  muscleGroup?: MuscleGroup;
}
