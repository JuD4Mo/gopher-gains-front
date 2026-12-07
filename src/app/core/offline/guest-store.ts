import { Injectable, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import type { ApiResponse, MuscleGroup, RoutineType } from '../../models/api-response.model';
import type { Exercise, OneRepMax } from '../../models/exercise.model';
import type { CreateRoutineDto, Routine, UpdateRoutineDto } from '../../models/routine.model';
import type { CreateRoutineExerciseDto, RoutineExercise, UpdateRoutineExerciseDto } from '../../models/routine-exercise.model';
import { GUEST } from './guest';
import { newLocalId } from './local-db';
import { page } from './local-store';
import { SyncService } from './sync.service';
import { t } from '../i18n/i18n';

const problem = (status: number, message: string, params?: Record<string, number>) => new HttpErrorResponse({ status, error: { status, message: t(message, params) } });

/** The catalog ships with the app; it is loaded the first time it is needed. */
let catalog: Promise<Exercise[]> | null = null;
export function exerciseCatalog(): Promise<Exercise[]> {
  catalog ??= import('./catalog').then(({ EXERCISES }) => EXERCISES.map(([id, name, muscleGroup, description, executionTip]) => (
    { id, name, muscleGroup: muscleGroup as MuscleGroup, description, executionTip, createdAt: '', updatedAt: '' })));
  return catalog;
}

/**
 * What a person without an account reads and writes besides sessions and
 * sets: the exercise catalog inside the app, and their routines on the device.
 * Same rules and shapes as the API, so pages do not know the difference.
 */
@Injectable({ providedIn: 'root' })
export class GuestStore {
  private readonly sync = inject(SyncService);

  async exercises(params: { name?: string; muscleGroup?: string; order?: string; limit?: number; page?: number } = {}): Promise<ApiResponse<Exercise[]>> {
    const name = params.name?.toLowerCase();
    const rows = (await exerciseCatalog())
      .filter((e) => (!name || e.name.toLowerCase().includes(name)) && (!params.muscleGroup || e.muscleGroup === params.muscleGroup))
      // The catalog has no dates to order by: A to Z.
      .sort((a, b) => a.name.localeCompare(b.name));
    return page(rows, params.limit, params.page);
  }

  async exercise(id: number): Promise<ApiResponse<Exercise>> {
    const e = (await exerciseCatalog()).find((x) => x.id === id);
    if (!e) throw problem(404, 'Exercise with id {id} not found', { id });
    return { status: 200, data: e };
  }

  /** Same as the API: the best set of the 4 weeks before the last time, averaging Epley and Brzycki. */
  async oneRepMax(exerciseId: number): Promise<ApiResponse<OneRepMax>> {
    const db = await this.sync.local();
    const sessions = new Map((await db.sessions.toArray()).map((s) => [s.clientId, s.startTime]));
    const valid = (await db.sets.where('exerciseId').equals(exerciseId).toArray())
      .filter((x) => sessions.has(x.sessionClientId) && x.repetitions >= 1 && x.repetitions <= 12 && x.weight > 0)
      .map((x) => ({
        weight: x.weight, repetitions: x.repetitions, date: sessions.get(x.sessionClientId)!,
        oneRm: (x.weight * (1 + x.repetitions / 30) + x.weight / (1.0278 - 0.0278 * x.repetitions)) / 2,
      }));
    if (!valid.length) throw problem(404, 'No sets for this exercise yet');
    const last = Math.max(...valid.map((v) => Date.parse(v.date)));
    const best = valid
      .filter((v) => Date.parse(v.date) >= last - 28 * 86_400_000)
      .sort((a, b) => b.oneRm - a.oneRm || Date.parse(b.date) - Date.parse(a.date))[0];
    return { status: 200, data: { ...best, oneRm: Math.round(best.oneRm * 10) / 10 } };
  }

  async routines(params: { name?: string; frequency?: number; type?: string; order?: string; limit?: number; page?: number } = {}): Promise<ApiResponse<Routine[]>> {
    const db = await this.sync.local();
    const name = params.name?.toLowerCase();
    const rows = (await db.routines.toArray())
      .filter((r) => (!name || r.name.toLowerCase().includes(name)) && (!params.frequency || r.frequency === params.frequency) && (!params.type || r.type === params.type))
      .sort((a, b) => (params.order === '1' ? 1 : -1) * (Date.parse(a.createdAt) - Date.parse(b.createdAt)));
    return page(rows, params.limit, params.page);
  }

  async routine(id: number): Promise<ApiResponse<Routine>> {
    const r = await (await this.sync.local()).routines.get(id);
    if (!r) throw problem(404, 'Routine with id {id} not found', { id });
    return { status: 200, data: r };
  }

  async createRoutine(dto: CreateRoutineDto): Promise<ApiResponse<Routine>> {
    const now = new Date().toISOString();
    // Without an account every routine is the person's own.
    const r: Routine = { id: newLocalId(), name: dto.name, description: dto.description, frequency: dto.frequency, type: 'customized' as RoutineType, ownerId: GUEST.id, createdAt: now, updatedAt: now };
    await (await this.sync.local()).routines.add(r);
    return { status: 201, data: r };
  }

  async updateRoutine(id: number, dto: UpdateRoutineDto): Promise<ApiResponse<Routine>> {
    const db = await this.sync.local();
    const r = (await this.routine(id)).data;
    const next: Routine = { ...r, ...Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined)), type: 'customized', updatedAt: new Date().toISOString() };
    await db.routines.put(next);
    return { status: 200, data: next };
  }

  async moves(routineId: number): Promise<ApiResponse<RoutineExercise[]>> {
    const db = await this.sync.local();
    await this.routine(routineId);
    const rows = await db.moves.where('routineId').equals(routineId).toArray();
    return { status: 200, data: rows.sort((a, b) => a.stepNumber - b.stepNumber) };
  }

  async addMove(dto: CreateRoutineExerciseDto): Promise<ApiResponse<RoutineExercise>> {
    const db = await this.sync.local();
    await this.routine(dto.routineId);
    await this.exercise(dto.exerciseId);
    const rows = await db.moves.where('routineId').equals(dto.routineId).toArray();
    if (rows.some((m) => m.exerciseId === dto.exerciseId)) throw problem(409, 'This exercise is already in the routine');
    if (rows.some((m) => m.stepNumber === dto.stepNumber)) throw problem(409, 'There is already an exercise with this step number');
    const m: RoutineExercise = { ...dto, assignedAt: new Date().toISOString() };
    await db.moves.add(m);
    return { status: 201, data: m };
  }

  async updateMove(routineId: number, exerciseId: number, dto: UpdateRoutineExerciseDto): Promise<ApiResponse<RoutineExercise>> {
    const db = await this.sync.local();
    const m = await db.moves.get([routineId, exerciseId]);
    if (!m) throw problem(404, 'This exercise is not in the routine');
    if (dto.stepNumber !== undefined && dto.stepNumber !== m.stepNumber) {
      const taken = await db.moves.where('routineId').equals(routineId).filter((x) => x.stepNumber === dto.stepNumber).count();
      if (taken) throw problem(409, 'There is already an exercise with this step number');
    }
    const next = { ...m, stepNumber: dto.stepNumber ?? m.stepNumber };
    await db.moves.put(next);
    return { status: 200, data: next };
  }

  async removeMove(routineId: number, exerciseId: number): Promise<void> {
    const db = await this.sync.local();
    if (!(await db.moves.get([routineId, exerciseId]))) throw problem(404, 'This exercise is not in the routine');
    await db.moves.delete([routineId, exerciseId]);
  }
}
