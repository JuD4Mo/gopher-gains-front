export interface ExerciseSet {
  id: number;
  wsessionId: number;
  exerciseId: number;
  stepNumber: number;
  weight: number;
  repetitions: number;
  rir: number;
  /** The last repetition was tried and missed. Not the same as RIR 0. */
  toFailure: boolean;
  /** How the effort was written. rir holds the value either way: RPE = 10 - RIR. */
  effortScale: 'rir' | 'rpe';
  createdAt: string;
  clientId?: string;
  updatedAt?: string;
}

export interface CreateExerciseSetDto {
  wsessionId: number;
  exerciseId: number;
  weight: number;
  repetitions: number;
  rir?: number;
  toFailure?: boolean;
  effortScale?: 'rir' | 'rpe';
  stepNumber: number;
}

export interface UpdateExerciseSetDto {
  weight?: number;
  repetitions?: number;
  rir?: number;
  toFailure?: boolean;
  effortScale?: 'rir' | 'rpe';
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
