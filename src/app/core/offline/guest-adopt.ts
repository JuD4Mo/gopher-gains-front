import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import Dexie from 'dexie';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { ApiResponse } from '../../models/api-response.model';
import type { Exercise } from '../../models/exercise.model';
import type { Routine } from '../../models/routine.model';
import { exerciseCatalog } from './guest-store';
import { LocalDb } from './local-db';
import { SyncService } from './sync.service';

/** What moved to the account, to tell the person. */
export interface Adopted { sessions: number; sets: number; routines: number; skipped: number; }

const ENGLISH = { 'Accept-Language': 'en' };

/** A guest routine already made on the API: its id there, and whether its exercises were added too. */
interface Made { id: number; done: boolean; }

/**
 * Moves what someone did without an account into the account they signed in
 * to. The person's own exercises and routines are created on the API;
 * sessions and sets go into the member's device data as unsent changes, so
 * the sync sends them with their own ids. Catalog exercises are matched by
 * their English name, because another server may number them differently.
 * If it stops halfway it picks up from there next time.
 */
@Injectable({ providedIn: 'root' })
export class GuestAdopt {
  private readonly http = inject(HttpClient);
  private readonly sync = inject(SyncService);
  private readonly api = environment.apiUrl;

  /** The last move, until the person has seen it. */
  readonly adopted = signal<Adopted | null>(null);
  private running: Promise<void> | null = null;

  /** One at a time: pages call it on every navigation, and twice at once would make the routines twice. */
  run(userId: number): Promise<void> {
    this.running ??= this.move(userId).finally(() => (this.running = null));
    return this.running;
  }

  private async move(userId: number): Promise<void> {
    const name = LocalDb.nameFor('guest');
    if (!(await Dexie.exists(name))) return;
    const guest = new LocalDb('guest');
    try {
      const [sessions, sets, routines, own] = await Promise.all([guest.sessions.toArray(), guest.sets.toArray(), guest.routines.toArray(), guest.exercises.toArray()]);
      // Their own choices for catalog exercises: by side or not, by time or not, the muscle.
      const choices = await Promise.all((['unilateral', 'timed', 'muscle'] as const).map(async (kind) => ({ kind, prefs: ((await guest.meta.get(kind))?.value as Record<number, boolean | string> | undefined) ?? {} })));
      if (!sessions.length && !routines.length && !own.length && choices.every((c) => !Object.keys(c.prefs).length)) { guest.close(); await Dexie.delete(name); return; }

      const exerciseId = await this.exerciseMap();
      const made = new Map<number, Made>(((await guest.meta.get('made'))?.value as [number, Made][] | undefined) ?? []);
      const remember = () => guest.meta.put({ key: 'made', value: [...made] });

      // Their own exercises become the member's own. One already made (before
      // stopping, or with the same name) is found by name instead.
      for (const e of own) {
        const { data } = await firstValueFrom(this.http.post<ApiResponse<Exercise>>(`${this.api}/exercise/create`, {
          name: e.name, description: e.description, executionTip: e.executionTip, muscleGroup: e.muscleGroup, muscle: e.muscle ?? undefined, unilateral: !!e.unilateral, timed: !!e.timed,
        })).catch(async (err) => {
          if (!(err instanceof HttpErrorResponse && err.status === 409)) throw err;
          const found = await firstValueFrom(this.http.get<ApiResponse<Exercise[]>>(`${this.api}/exercise/getAll`, { params: { name: e.name, limit: 50 }, headers: ENGLISH }));
          const same = found.data.find((x) => x.name.trim().toLowerCase() === e.name.trim().toLowerCase());
          if (!same) throw err;
          return { data: same };
        });
        exerciseId.set(e.id, data.id);
      }

      // A choice that does not get through is not worth failing the move for.
      for (const { kind, prefs } of choices) {
        for (const [catalogId, value] of Object.entries(prefs)) {
          const id = exerciseId.get(Number(catalogId));
          if (id) await firstValueFrom(this.http.put(`${this.api}/exercise/${kind}/${id}`, { [kind]: value })).catch(() => undefined);
        }
      }

      for (const r of routines) {
        let m = made.get(r.id);
        if (!m) {
          const { data } = await firstValueFrom(this.http.post<ApiResponse<Routine>>(`${this.api}/routine/create`, {
            name: r.name, description: r.description, frequency: r.frequency, type: 'customized',
          }));
          m = { id: data.id, done: false };
          made.set(r.id, m);
          await remember();
        }
        if (m.done) continue;
        for (const move of await guest.moves.where('routineId').equals(r.id).toArray()) {
          const id = exerciseId.get(move.exerciseId);
          if (!id) continue;
          await firstValueFrom(this.http.post(`${this.api}/routine-exercises/add`, { routineId: m.id, exerciseId: id, stepNumber: move.stepNumber }))
            .catch((e) => { if (!(e instanceof HttpErrorResponse && e.status === 409)) throw e; }); // added before stopping
        }
        m.done = true;
        await remember();
      }

      const db = await this.sync.local();
      const keep = sets.filter((x) => exerciseId.has(x.exerciseId));
      await db.transaction('rw', db.sessions, db.sets, async () => {
        await db.sessions.bulkPut(sessions.map((s) => ({
          ...s, id: null, userId, dirty: 1 as const, rev: s.rev + 1,
          routineId: s.routineId === null ? null : made.get(s.routineId)?.id ?? null,
          // Notes follow their exercise to its id on the API.
          exerciseNotes: Object.fromEntries(Object.entries(s.exerciseNotes ?? {}).flatMap(([id, note]) => {
            const to = exerciseId.get(Number(id));
            return to ? [[String(to), note]] : [];
          })),
        })));
        await db.sets.bulkPut(keep.map((x) => ({ ...x, id: null, exerciseId: exerciseId.get(x.exerciseId)!, dirty: 1 as const, rev: x.rev + 1 })));
      });
      guest.close();
      await Dexie.delete(name);
      this.adopted.set({ sessions: sessions.length, sets: keep.length, routines: routines.length, skipped: sets.length - keep.length });
      this.sync.later();
    } finally {
      guest.close();
    }
  }

  /** Catalog id → the API's id for the exercise with the same name, both in English. */
  private async exerciseMap(): Promise<Map<number, number>> {
    const { data } = await firstValueFrom(this.http.get<ApiResponse<Exercise[]>>(`${this.api}/exercise/getAll`, { params: { limit: 5000 }, headers: ENGLISH }));
    const byName = new Map(data.filter((e) => e.ownerId == null).map((e) => [e.name.trim().toLowerCase(), e.id]));
    const map = new Map<number, number>();
    for (const e of await exerciseCatalog(true)) {
      const id = byName.get(e.name.trim().toLowerCase());
      if (id) map.set(e.id, id);
    }
    return map;
  }
}
