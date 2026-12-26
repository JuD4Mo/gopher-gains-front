import type { Exercise } from '../../models/exercise.model';
import type { SetUnit, Side, WeightUnit } from '../../models/exercise-set.model';
import Dexie, { type Table } from 'dexie';
import type { SessionStatus } from '../../models/api-response.model';
import type { Routine } from '../../models/routine.model';
import type { RoutineExercise } from '../../models/routine-exercise.model';

/**
 * A session kept on this device. The API's id arrives with the first sync;
 * until then localId (negative) stands for it in links, and stays valid after.
 */
export interface LocalSession {
  clientId: string;
  id: number | null;
  localId: number | null;
  userId: number;
  startTime: string;
  endTime: string | null;
  status: SessionStatus;
  observations: string | null;
  routineId: number | null;
  /** A note on each exercise trained, by exercise id. Not indexed. */
  exerciseNotes?: Record<string, string>;
  updatedAt: string;
  /** 1: changed here and not sent yet. A number, because IndexedDB cannot index booleans. */
  dirty: 0 | 1;
  /** Goes up with every change here, so a sync does not mark a newer edit as sent. */
  rev: number;
}

export interface LocalSet {
  clientId: string;
  id: number | null;
  localId: number | null;
  sessionClientId: string;
  exerciseId: number;
  stepNumber: number;
  weight: number;
  repetitions: number;
  rir: number;
  toFailure: boolean;
  effortScale: 'rir' | 'rpe';
  /** Left or right for a unilateral exercise. Not indexed, so no new schema version. */
  side?: Side | null;
  /** What repetitions counts; missing means reps. Not indexed either. */
  unit?: SetUnit;
  /** Missing means effective, and kg. Not indexed either; weight is always kilos. */
  warmup?: boolean;
  weightUnit?: WeightUnit;
  createdAt: string;
  updatedAt: string;
  dirty: 0 | 1;
  rev: number;
}

/** Something deleted here, to delete in the cloud on the next sync. */
export interface Deletion {
  clientId: string;
  kind: 'session' | 'set';
}

/** How long something deleted stays in the trash. */
export const TRASH_DAYS = 30;
export const trashKey = (kind: 'session' | 'routine', id: string | number): string => `${kind}:${id}`;

/** A deleted routine or session with all it had, to bring it back. sessionIds: the workouts done with the routine. */
export type TrashItem = { key: string; deletedAt: string } & (
  | { kind: 'session'; session: LocalSession; sets: LocalSet[] }
  | { kind: 'routine'; routine: Routine; moves: RoutineExercise[]; sessionIds: string[] });

/** The last answer of an API read, to show it without internet. */
export interface CachedResponse {
  url: string;
  body: unknown;
  at: number;
}

export interface Meta {
  key: string;
  value: unknown;
}

/**
 * One database per person, so two people on one device never mix data.
 * 'guest' is the one used without an account; only it keeps routines, the
 * trash and the person's own exercises here, with negative ids. A signed in member's
 * stay on the API.
 */
export class LocalDb extends Dexie {
  sessions!: Table<LocalSession, string>;
  sets!: Table<LocalSet, string>;
  deletes!: Table<Deletion, string>;
  cache!: Table<CachedResponse, string>;
  meta!: Table<Meta, string>;
  routines!: Table<Routine, number>;
  moves!: Table<RoutineExercise, [number, number]>;
  exercises!: Table<Exercise, number>;
  trash!: Table<TrashItem, string>;

  constructor(owner: number | 'guest') {
    super(LocalDb.nameFor(owner));
    this.version(1).stores({
      sessions: '&clientId, id, localId, dirty',
      sets: '&clientId, id, localId, sessionClientId, exerciseId, dirty',
      deletes: '&clientId',
      cache: '&url',
      meta: '&key',
    });
    this.version(2).stores({
      routines: '&id',
      moves: '&[routineId+exerciseId], routineId',
    });
    this.version(3).stores({
      exercises: '&id',
    });
    this.version(4).stores({
      trash: '&key, deletedAt',
    });
  }

  /** Drops what has been in the trash for longer than its days. */
  async purgeTrash(): Promise<void> {
    await this.trash.where('deletedAt').below(new Date(Date.now() - TRASH_DAYS * 86_400_000).toISOString()).delete();
  }

  static nameFor(owner: number | 'guest'): string { return `gopher-gains-${owner}`; }
}

/** Negative, so it never collides with an id from the API. */
export const newLocalId = (): number => -(Date.now() * 1000 + Math.floor(Math.random() * 1000));
