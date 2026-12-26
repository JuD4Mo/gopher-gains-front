import { Injectable, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import type { ApiResponse, Muscle, MuscleGroup, RoutineType } from '../../models/api-response.model';
import type { CreateExerciseDto, Exercise, OneRepMax, UpdateExerciseDto } from '../../models/exercise.model';
import type { CreateRoutineDto, Routine, UpdateRoutineDto } from '../../models/routine.model';
import type { CreateRoutineExerciseDto, RoutineExercise, UpdateRoutineExerciseDto } from '../../models/routine-exercise.model';
import { GUEST } from './guest';
import { newLocalId, trashKey } from './local-db';
import { page } from './local-store';
import { SyncService } from './sync.service';
import { lang, t } from '../i18n/i18n';
import { findable, fold } from '../../shared/format';
import { catalogUnilateral } from '../../shared/sides';
import { GROUP_OF } from '../../shared/muscles';
import { catalogTimed } from '../../shared/unit';
import type { Side } from '../../models/exercise-set.model';

const problem = (status: number, message: string, params?: Record<string, number>) => new HttpErrorResponse({ status, error: { status, message: t(message, params) } });

/**
 * The catalog ships with the app; it is loaded the first time it is needed.
 * In English unless the app is in Spanish (or `english` asks for it, to match
 * names against the API).
 */
const catalogs = new Map<boolean, Promise<Exercise[]>>();
export function exerciseCatalog(english = false): Promise<Exercise[]> {
  const spanish = !english && lang === 'es';
  let catalog = catalogs.get(spanish);
  if (!catalog) {
    catalog = import('./catalog').then(({ EXERCISES }) => EXERCISES.map(([id, name, muscleGroup, muscle, description, executionTip, nameEs, descriptionEs]) => (
      spanish && nameEs
        ? { id, name: nameEs, originalName: name, muscleGroup: muscleGroup as MuscleGroup, muscle: muscle as Muscle, description: descriptionEs ?? description, executionTip, ownerId: null, unilateral: catalogUnilateral(name), timed: catalogTimed(name), createdAt: '', updatedAt: '' }
        : { id, name, muscleGroup: muscleGroup as MuscleGroup, muscle: muscle as Muscle, description, executionTip, ownerId: null, unilateral: catalogUnilateral(name), timed: catalogTimed(name), createdAt: '', updatedAt: '' })));
    catalogs.set(spanish, catalog);
  }
  return catalog;
}

/** What a person may choose for themselves on a catalog exercise. Also the key of their choices in meta. */
export interface Preferences { unilateral: boolean; timed: boolean; muscle: Muscle; }
export type Preference = keyof Preferences;

/**
 * What a person without an account reads and writes besides sessions and
 * sets: the exercise catalog inside the app, and their routines on the device.
 * Same rules and shapes as the API, so pages do not know the difference.
 */
@Injectable({ providedIn: 'root' })
export class GuestStore {
  private readonly sync = inject(SyncService);

  /** The person's own choices for catalog exercises (by side or not, by time or not, the muscle), like the API's exercise_preference. */
  async preferences<K extends Preference>(kind: K): Promise<Record<number, Preferences[K]>> {
    return ((await (await this.sync.local()).meta.get(kind))?.value as Record<number, Preferences[K]> | undefined) ?? {};
  }

  /** The catalog with the person's own choices applied. */
  private async catalog(): Promise<Exercise[]> {
    const [sides, times, muscles] = await Promise.all([this.preferences('unilateral'), this.preferences('timed'), this.preferences('muscle')]);
    return (await exerciseCatalog()).map((e) => ({ ...e, unilateral: sides[e.id] ?? e.unilateral, timed: times[e.id] ?? e.timed, ...(muscles[e.id] && { muscle: muscles[e.id], muscleGroup: GROUP_OF[muscles[e.id]] }) }));
  }

  /** The person's own exercises first, newest first; then the catalog, A to Z (it has no dates to order by). */
  async exercises(params: { name?: string; muscleGroup?: string; order?: string; limit?: number; page?: number; mine?: boolean } = {}): Promise<ApiResponse<Exercise[]>> {
    const own = (await (await this.sync.local()).exercises.toArray()).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    const all = params.mine ? own : [...own, ...(await this.catalog()).sort((a, b) => a.name.localeCompare(b.name))];
    const rows = all.filter((e) => findable(e, params.name ?? '') && (!params.muscleGroup || e.muscleGroup === params.muscleGroup));
    return page(params.order === '2' ? rows.slice().sort((a, b) => a.name.localeCompare(b.name)) : rows, params.limit, params.page);
  }

  async exercise(id: number): Promise<ApiResponse<Exercise>> {
    const e = id < 0 ? await (await this.sync.local()).exercises.get(id) : (await this.catalog()).find((x) => x.id === id);
    if (!e) throw problem(404, 'Exercise with id {id} not found', { id });
    return { status: 200, data: e };
  }

  /** Like the API: no two exercises the person sees share a name (in either language, ignoring case and accents). */
  private async nameTaken(name: string, except = 0): Promise<boolean> {
    const n = fold(name.trim());
    const own = await (await this.sync.local()).exercises.toArray();
    return [...own, ...(await exerciseCatalog())].some((e) => e.id !== except && (fold(e.name) === n || fold(e.originalName ?? '') === n));
  }

  async createExercise(dto: CreateExerciseDto): Promise<ApiResponse<Exercise>> {
    if (await this.nameTaken(dto.name)) throw problem(409, 'There is already an exercise with this name');
    const now = new Date().toISOString();
    const e: Exercise = { id: newLocalId(), name: dto.name.trim(), description: dto.description, executionTip: dto.executionTip, muscleGroup: dto.muscle ? GROUP_OF[dto.muscle] : dto.muscleGroup, muscle: dto.muscle, unilateral: !!dto.unilateral, timed: !!dto.timed, ownerId: GUEST.id, createdAt: now, updatedAt: now };
    await (await this.sync.local()).exercises.add(e);
    return { status: 201, data: e };
  }

  async updateExercise(id: number, dto: UpdateExerciseDto): Promise<ApiResponse<Exercise>> {
    const db = await this.sync.local();
    const e = id < 0 ? await db.exercises.get(id) : undefined;
    if (!e) throw problem(id > 0 ? 403 : 404, id > 0 ? 'Only your own exercises can be changed' : 'Exercise with id {id} not found', { id });
    if (dto.name !== undefined && await this.nameTaken(dto.name, id)) throw problem(409, 'There is already an exercise with this name');
    const next: Exercise = { ...e, ...Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined)), updatedAt: new Date().toISOString() };
    if (dto.name !== undefined) next.name = dto.name.trim();
    if (dto.muscle) next.muscleGroup = GROUP_OF[dto.muscle];
    await db.exercises.put(next);
    return { status: 200, data: next };
  }

  /** Like the API: on a catalog exercise it is the person's own choice (null goes back to the catalog's); on their own it changes the exercise. */
  async setPreference<K extends Preference>(id: number, kind: K, value: Preferences[K] | null): Promise<ApiResponse<Exercise>> {
    const db = await this.sync.local();
    if (id < 0) {
      if (value === null) throw problem(400, 'Only catalog exercises have a personal choice to reset');
      const e = await db.exercises.get(id);
      if (!e) throw problem(404, 'Exercise with id {id} not found', { id });
      await db.exercises.put({ ...e, [kind]: value, ...(kind === 'muscle' && { muscleGroup: GROUP_OF[value as Muscle] }), updatedAt: new Date().toISOString() });
    } else {
      await this.exercise(id);
      const prefs = await this.preferences(kind);
      if (value === null) delete prefs[id]; else prefs[id] = value;
      await db.meta.put({ key: kind, value: prefs });
    }
    return this.exercise(id);
  }

  /** Same as the API: the best set of the 4 weeks before the last time, averaging Epley and Brzycki. A side keeps only that side's sets. Sets in seconds and warm-ups do not count. */
  async oneRepMax(exerciseId: number, side?: Side): Promise<ApiResponse<OneRepMax>> {
    const db = await this.sync.local();
    const sessions = new Map((await db.sessions.toArray()).map((s) => [s.clientId, s.startTime]));
    const valid = (await db.sets.where('exerciseId').equals(exerciseId).toArray())
      .filter((x) => sessions.has(x.sessionClientId) && (!side || x.side === side) && x.unit !== 'seconds' && !x.warmup && x.repetitions >= 1 && x.repetitions <= 12 && x.weight > 0)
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

  /** Like the API: its exercises go too; sessions that followed it stay, without the routine. All of it waits in the trash. */
  async deleteRoutine(id: number): Promise<ApiResponse<void>> {
    const db = await this.sync.local();
    const { data: routine } = await this.routine(id);
    await db.transaction('rw', db.routines, db.moves, db.sessions, db.trash, async () => {
      const moves = await db.moves.where('routineId').equals(id).toArray();
      const sessionIds = (await db.sessions.filter((s) => s.routineId === id).toArray()).map((s) => s.clientId);
      await db.trash.put({ key: trashKey('routine', id), kind: 'routine', deletedAt: new Date().toISOString(), routine, moves, sessionIds });
      await db.moves.where('routineId').equals(id).delete();
      await db.routines.delete(id);
      await db.sessions.filter((s) => s.routineId === id).modify({ routineId: null });
    });
    return { status: 204, data: undefined };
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

  /** Like the API: if another exercise has that step, the two trade places. */
  async updateMove(routineId: number, exerciseId: number, dto: UpdateRoutineExerciseDto): Promise<ApiResponse<RoutineExercise>> {
    const db = await this.sync.local();
    return db.transaction('rw', db.moves, async () => {
      const m = await db.moves.get([routineId, exerciseId]);
      if (!m) throw problem(404, 'This exercise is not in the routine');
      const next = { ...m, stepNumber: dto.stepNumber ?? m.stepNumber };
      const other = await db.moves.where('routineId').equals(routineId).filter((x) => x.exerciseId !== exerciseId && x.stepNumber === next.stepNumber).first();
      if (other) await db.moves.put({ ...other, stepNumber: m.stepNumber });
      await db.moves.put(next);
      return { status: 200, data: next };
    });
  }

  async removeMove(routineId: number, exerciseId: number): Promise<void> {
    const db = await this.sync.local();
    if (!(await db.moves.get([routineId, exerciseId]))) throw problem(404, 'This exercise is not in the routine');
    await db.moves.delete([routineId, exerciseId]);
  }
}
