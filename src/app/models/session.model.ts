import type { SessionStatus } from './api-response.model';

export interface WorkoutSession {
  id: number;
  userId: number;
  startTime: string;
  endTime: string | null;
  status: SessionStatus;
  observations: string | null;
  /** The routine this session follows, if any. */
  routineId: number | null;
  /** Made up by the device that created it, so it can sync before it has an id. */
  clientId?: string;
  updatedAt?: string;
}

export interface CreateWorkoutSessionDto {
  /** Only an admin may choose it. */
  userId?: number;
  routineId?: number;
  observations?: string;
}

export interface UpdateWorkoutSessionDto {
  status?: SessionStatus;
  endTime?: string;
  observations?: string;
}
