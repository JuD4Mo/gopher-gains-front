/** The side of a set of an exercise logged by side. */
export type Side = 'left' | 'right';

/** What a set's repetitions count. */
export type SetUnit = 'reps' | 'seconds';

/** How a weight was written. */
export type WeightUnit = 'kg' | 'lb';

export interface ExerciseSet {
  id: number;
  wsessionId: number;
  exerciseId: number;
  stepNumber: number;
  /** Always kilos; weightUnit says how to show it. */
  weight: number;
  /** Missing means kg. */
  weightUnit?: WeightUnit;
  /** A warm-up set does not count for progress, 1RM or volume. Missing means effective. */
  warmup?: boolean;
  /** Counted in unit. */
  repetitions: number;
  /** Missing means reps: a set kept on the device from before there were seconds. */
  unit?: SetUnit;
  rir: number;
  /** The last repetition was tried and missed. Not the same as RIR 0. */
  toFailure: boolean;
  /** How the effort was written. rir holds the value either way: RPE = 10 - RIR. */
  effortScale: 'rir' | 'rpe';
  /** Left or right for a unilateral exercise; null (or missing) when not by side. */
  side?: Side | null;
  createdAt: string;
  clientId?: string;
  updatedAt?: string;
}

export interface CreateExerciseSetDto {
  wsessionId: number;
  exerciseId: number;
  /** Always kilos. */
  weight: number;
  weightUnit?: WeightUnit;
  warmup?: boolean;
  repetitions: number;
  /** Fixed once logged, like the side. */
  unit?: SetUnit;
  rir?: number;
  toFailure?: boolean;
  effortScale?: 'rir' | 'rpe';
  /** Fixed once logged: a set on the wrong side is deleted and logged again. */
  side?: Side;
  stepNumber: number;
}

export interface UpdateExerciseSetDto {
  /** Always kilos. */
  weight?: number;
  weightUnit?: WeightUnit;
  warmup?: boolean;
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
