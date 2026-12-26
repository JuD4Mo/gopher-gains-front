export interface PaginationMeta {
  page: number;
  perPage: number;
  pageCount: number;
  totalCount: number;
}

export interface ApiResponse<T> {
  status: number;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiError {
  code: string;
  message: string;
  status: number;
  errors: ValidationError[];
}

export interface ValidationError {
  field: string;
  error: string;
}

export type MuscleGroup = 'chest' | 'back' | 'legs' | 'arms' | 'delts' | 'abs';
/** The muscle an exercise works most, finer than its group. Weekly volume is counted by it. */
export type Muscle = 'chest' | 'lats' | 'upper back' | 'traps' | 'lower back' | 'delts' | 'biceps' | 'triceps' | 'forearms' | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'adductors' | 'abs';
export type SessionStatus = 'in_progress' | 'finished';
export type RoutineType = 'default' | 'customized';
