export interface ExerciseSet {
  id: number;
  wsessionId: number;
  exerciseId: number;
  stepNumber: number;
  weight: number;
  repetitions: number;
  rir: number;
  createdAt: string;
}

export interface CreateExerciseSetDto {
  wsessionId: number;
  exerciseId: number;
  weight: number;
  repetitions: number;
  rir?: number;
  stepNumber: number;
}

export interface UpdateExerciseSetDto {
  weight?: number;
  repetitions?: number;
  rir?: number;
  stepNumber?: number;
}

export interface SetProgress {
  start_time: string;
  weight: number;
  repetitions: number;
  prev_weight: number | null;
  prev_reps: number | null;
  progress_pct: number | null;
}
