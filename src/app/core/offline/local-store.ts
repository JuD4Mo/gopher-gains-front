import { Injectable, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import type { ApiResponse } from '../../models/api-response.model';
import type { CreateExerciseSetDto, ExerciseSet, UpdateExerciseSetDto } from '../../models/exercise-set.model';
import type { CreateWorkoutSessionDto, UpdateWorkoutSessionDto, WorkoutSession } from '../../models/session.model';
import { newLocalId, trashKey, type LocalDb, type LocalSession, type LocalSet } from './local-db';
import { SyncService } from './sync.service';
import { t } from '../i18n/i18n';

/** The API's page size when none is asked for. */
const PAGE = 10;

const problem = (status: number, message: string) => new HttpErrorResponse({ status, error: { status, message } });
const notFound = (what: string) => problem(404, t('{what} not found', { what }));
const locked = () => problem(409, t('This session is finished, so its sets cannot change.'));

/** Same as the API: a blank note is dropped. */
function withoutBlank(notes: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(notes).filter(([, v]) => v.trim()));
}

export function page<T>(rows: T[], limit?: number, pageNo?: number): ApiResponse<T[]> {
  const perPage = limit && limit > 0 ? limit : PAGE;
  const pageCount = Math.ceil(rows.length / perPage);
  const p = Math.max(1, Math.min(pageNo ?? 1, pageCount || 1));
  return { status: 200, data: rows.slice((p - 1) * perPage, p * perPage), meta: { page: p, perPage, pageCount, totalCount: rows.length } };
}

/**
 * The person's own sessions and sets, read and written on the device with the
 * API's rules. The sync sends the changes. Same shapes as the API, so pages do
 * not know the difference.
 */
@Injectable({ providedIn: 'root' })
export class LocalStore {
  private readonly sync = inject(SyncService);

  private session(s: LocalSession): WorkoutSession {
    return { id: s.id ?? s.localId!, userId: s.userId, startTime: s.startTime, endTime: s.endTime, status: s.status, observations: s.observations, routineId: s.routineId, exerciseNotes: s.exerciseNotes ?? {}, clientId: s.clientId, updatedAt: s.updatedAt };
  }

  private set(s: LocalSet, sessionId: number): ExerciseSet {
    return { id: s.id ?? s.localId!, wsessionId: sessionId, exerciseId: s.exerciseId, stepNumber: s.stepNumber, weight: s.weight, repetitions: s.repetitions, rir: s.rir, toFailure: s.toFailure, effortScale: s.effortScale, side: s.side ?? null, unit: s.unit ?? 'reps', warmup: !!s.warmup, weightUnit: s.weightUnit ?? 'kg', createdAt: s.createdAt, clientId: s.clientId, updatedAt: s.updatedAt };
  }

  /** By the API's id or by the local one that stood for it. */
  private async findSession(db: LocalDb, id: number): Promise<LocalSession> {
    const s = id < 0 ? await db.sessions.where('localId').equals(id).first() : await db.sessions.where('id').equals(id).first();
    if (!s) throw notFound(t('Session with id {id}', { id }));
    return s;
  }

  private async findSet(db: LocalDb, id: number): Promise<LocalSet> {
    const s = id < 0 ? await db.sets.where('localId').equals(id).first() : await db.sets.where('id').equals(id).first();
    if (!s) throw notFound(t('Set with id {id}', { id }));
    return s;
  }

  private async sessionIds(db: LocalDb): Promise<Map<string, number>> {
    const all = await db.sessions.toArray();
    return new Map(all.map((s) => [s.clientId, s.id ?? s.localId!]));
  }

  async sessions(params: { status?: string; order?: string; from?: string; to?: string; limit?: number; page?: number } = {}): Promise<ApiResponse<WorkoutSession[]>> {
    const db = await this.sync.local();
    const from = params.from ? Date.parse(params.from) : -Infinity;
    const to = params.to ? Date.parse(params.to) : Infinity;
    const rows = (await db.sessions.toArray())
      .filter((s) => (!params.status || s.status === params.status) && Date.parse(s.startTime) >= from && Date.parse(s.startTime) < to)
      .sort((a, b) => (params.order === '1' ? 1 : -1) * (Date.parse(a.startTime) - Date.parse(b.startTime)));
    return page(rows.map((s) => this.session(s)), params.limit, params.page);
  }

  async sessionById(id: number): Promise<ApiResponse<WorkoutSession>> {
    const db = await this.sync.local();
    return { status: 200, data: this.session(await this.findSession(db, id)) };
  }

  async createSession(userId: number, dto: CreateWorkoutSessionDto): Promise<ApiResponse<WorkoutSession>> {
    const db = await this.sync.local();
    const now = new Date().toISOString();
    const row: LocalSession = {
      clientId: crypto.randomUUID(), id: null, localId: newLocalId(), userId, startTime: now, endTime: null,
      status: 'in_progress', observations: dto.observations ?? null, routineId: dto.routineId ?? null, updatedAt: now, dirty: 1, rev: 1,
    };
    await db.sessions.add(row);
    this.sync.later();
    return { status: 201, data: this.session(row) };
  }

  async updateSession(id: number, dto: UpdateWorkoutSessionDto): Promise<ApiResponse<WorkoutSession>> {
    const db = await this.sync.local();
    const s = await this.findSession(db, id);
    const next: LocalSession = {
      ...s,
      status: dto.status ?? s.status,
      endTime: dto.endTime ?? s.endTime,
      observations: dto.observations ?? s.observations,
      exerciseNotes: dto.exerciseNotes ? withoutBlank(dto.exerciseNotes) : s.exerciseNotes ?? {},
      updatedAt: new Date().toISOString(), dirty: 1, rev: s.rev + 1,
    };
    await db.sessions.put(next);
    this.sync.later();
    return { status: 200, data: this.session(next) };
  }

  /** Without an account it goes to the trash. */
  async deleteSession(id: number): Promise<ApiResponse<void>> {
    const db = await this.sync.local();
    const s = await this.findSession(db, id);
    await db.transaction('rw', db.sessions, db.sets, db.deletes, db.trash, async () => {
      if (this.sync.isGuest) {
        const sets = await db.sets.where('sessionClientId').equals(s.clientId).toArray();
        await db.trash.put({ key: trashKey('session', s.clientId), kind: 'session', deletedAt: new Date().toISOString(), session: s, sets });
      }
      await db.sets.where('sessionClientId').equals(s.clientId).delete();
      await db.sessions.delete(s.clientId);
      await db.deletes.put({ clientId: s.clientId, kind: 'session' });
    });
    this.sync.later();
    return { status: 204, data: undefined };
  }

  async sets(params: { wsessionId?: number; exerciseId?: number; order?: string; limit?: number; page?: number } = {}): Promise<ApiResponse<ExerciseSet[]>> {
    const db = await this.sync.local();
    const ids = await this.sessionIds(db);
    let rows = params.exerciseId ? await db.sets.where('exerciseId').equals(params.exerciseId).toArray() : await db.sets.toArray();
    if (params.wsessionId) {
      const s = await this.findSession(db, params.wsessionId).catch(() => null);
      rows = s ? rows.filter((x) => x.sessionClientId === s.clientId) : [];
    }
    // The API orders by created_at, newest first unless order is 1.
    rows.sort((a, b) => (params.order === '1' ? 1 : -1) * (Date.parse(a.createdAt) - Date.parse(b.createdAt)));
    return page(rows.filter((x) => ids.has(x.sessionClientId)).map((x) => this.set(x, ids.get(x.sessionClientId)!)), params.limit, params.page);
  }

  async createSet(dto: CreateExerciseSetDto): Promise<ApiResponse<ExerciseSet>> {
    const db = await this.sync.local();
    const s = await this.findSession(db, dto.wsessionId);
    if (s.status === 'finished') throw locked();
    const now = new Date().toISOString();
    const row: LocalSet = {
      clientId: crypto.randomUUID(), id: null, localId: newLocalId(), sessionClientId: s.clientId,
      exerciseId: dto.exerciseId, stepNumber: dto.stepNumber, weight: dto.weight, repetitions: dto.repetitions,
      // Same as the API: failure is RIR 0, and RIR 3 when none was given.
      rir: dto.toFailure ? 0 : dto.rir ?? 3, toFailure: !!dto.toFailure, effortScale: dto.effortScale ?? 'rir', side: dto.side ?? null, unit: dto.unit ?? 'reps', warmup: !!dto.warmup, weightUnit: dto.weightUnit ?? 'kg',
      createdAt: now, updatedAt: now, dirty: 1, rev: 1,
    };
    await db.sets.add(row);
    this.sync.later();
    return { status: 201, data: this.set(row, s.id ?? s.localId!) };
  }

  async updateSet(id: number, dto: UpdateExerciseSetDto): Promise<ApiResponse<ExerciseSet>> {
    const db = await this.sync.local();
    const x = await this.findSet(db, id);
    const s = await db.sessions.get(x.sessionClientId);
    if (!s) throw notFound(t('Set with id {id}', { id }));
    if (s.status === 'finished') throw locked();
    const next: LocalSet = { ...x, updatedAt: new Date().toISOString(), dirty: 1, rev: x.rev + 1 };
    if (dto.weight !== undefined) next.weight = dto.weight;
    if (dto.weightUnit !== undefined) next.weightUnit = dto.weightUnit;
    if (dto.warmup !== undefined) next.warmup = dto.warmup;
    if (dto.repetitions !== undefined) next.repetitions = dto.repetitions;
    if (dto.stepNumber !== undefined) next.stepNumber = dto.stepNumber;
    if (dto.effortScale !== undefined) next.effortScale = dto.effortScale;
    if (dto.toFailure !== undefined) next.toFailure = dto.toFailure;
    if (dto.rir !== undefined) next.rir = dto.rir;
    // Same as the API: failure forces RIR 0, and a RIR above 0 is not failure.
    if (next.toFailure) next.rir = 0;
    if (dto.rir !== undefined && dto.rir > 0) next.toFailure = false;
    await db.sets.put(next);
    this.sync.later();
    return { status: 201, data: this.set(next, s.id ?? s.localId!) };
  }

  async deleteSet(id: number): Promise<ApiResponse<void>> {
    const db = await this.sync.local();
    const x = await this.findSet(db, id);
    const s = await db.sessions.get(x.sessionClientId);
    if (s?.status === 'finished') throw locked();
    await db.transaction('rw', db.sets, db.deletes, async () => {
      await db.sets.delete(x.clientId);
      await db.deletes.put({ clientId: x.clientId, kind: 'set' });
    });
    this.sync.later();
    return { status: 204, data: undefined };
  }
}
