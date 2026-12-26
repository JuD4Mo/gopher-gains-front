import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { ApiResponse, SessionStatus } from '../../models/api-response.model';
import { LocalDb, type LocalSession, type LocalSet } from './local-db';

interface PulledSession { id: number; clientId: string; userId: number; startTime: string; endTime: string | null; status: SessionStatus; observations: string | null; routineId: number | null; exerciseNotes?: Record<string, string>; updatedAt: string; }
interface PulledSet { id: number; clientId: string; sessionClientId: string; exerciseId: number; stepNumber: number; weight: number; repetitions: number; rir: number; toFailure: boolean; effortScale: 'rir' | 'rpe'; side?: 'left' | 'right' | null; unit?: 'reps' | 'seconds'; warmup?: boolean; weightUnit?: 'kg' | 'lb'; createdAt: string; updatedAt: string; }
interface Pull { sessions: PulledSession[]; sets: PulledSet[]; deletes: { kind: 'session' | 'set'; clientId: string }[]; cursor: number; }

/** guest: without an account, the data stays on this device and nothing syncs. */
export type SyncState = 'off' | 'guest' | 'saved' | 'syncing' | 'offline' | 'error';

/**
 * Keeps the person's sessions and sets on the device and in step with the API.
 * Changes are saved here first; a sync sends them (push) and brings what
 * changed on other devices (pull). It runs on start, when the connection
 * comes back, after each change and every minute.
 */
@Injectable({ providedIn: 'root' })
export class SyncService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  readonly state = signal<SyncState>('off');
  /** Changes on this device that the cloud does not have yet. */
  readonly pending = signal(0);
  /** Goes up when a sync changed the local data, so open pages can reload. */
  readonly version = signal(0);

  private db: LocalDb | null = null;
  private owner: number | 'guest' | 0 = 0;
  private ready: Promise<void> = Promise.resolve();
  private running: Promise<void> | null = null;
  private again = false;
  private soon: ReturnType<typeof setTimeout> | undefined;
  private readonly onOnline = () => void this.sync();
  private readonly onOffline = () => this.state.set('offline');
  private readonly onVisible = () => { if (document.visibilityState === 'visible') void this.sync(); };
  private tick: ReturnType<typeof setInterval> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.close());
  }

  /** The open database, or null when nobody who syncs is signed in. */
  get database(): LocalDb | null { return this.db; }

  /** Without an account: what is deleted goes to the trash. */
  get isGuest(): boolean { return this.owner === 'guest'; }

  /** Opens the data of someone without an account. It never syncs; signing in moves it to the account. */
  openGuest(): Promise<void> {
    if (this.db && this.owner === 'guest') return this.ready;
    this.close();
    this.owner = 'guest';
    this.db = new LocalDb('guest');
    this.state.set('guest');
    const db = this.db;
    this.ready = db.open().then(() => db.purgeTrash());
    return this.ready;
  }

  /** Opens the person's data. The first time, waits for the first pull so pages have something to show. */
  open(userId: number): Promise<void> {
    if (this.db && this.owner === userId) return this.ready;
    this.close();
    this.owner = userId;
    this.db = new LocalDb(userId);
    addEventListener('online', this.onOnline);
    addEventListener('offline', this.onOffline);
    document.addEventListener('visibilitychange', this.onVisible);
    this.tick = setInterval(() => void this.sync(), 60_000);
    this.ready = this.start(this.db);
    return this.ready;
  }

  /** Waits until the data can be read, then gives the database. */
  async local(): Promise<LocalDb> {
    await this.ready;
    if (!this.db) throw new Error('Local data is not open.');
    return this.db;
  }

  private async start(db: LocalDb): Promise<void> {
    const synced = await db.meta.get('cursor');
    await this.count();
    if (synced) { void this.sync(); void this.prepare(); return; }
    await this.sync(); // the first time: wait, the device has nothing yet
    void this.prepare();
  }

  /**
   * Reads what a workout needs, so the cache has it before the connection goes:
   * the exercises, the routines and the exercises of each routine. Same
   * addresses as the pages' services ask for, so the cache keys match. Not
   * through those services: they depend on this one.
   */
  private async prepare(): Promise<void> {
    if (!navigator.onLine) return;
    const get = <T>(path: string, limit?: number) =>
      firstValueFrom(this.http.get<ApiResponse<T>>(`${this.api}${path}`, limit ? { params: { limit } } : {}));
    try {
      await get('/exercise/getAll', 5000);
      await get('/routine/getAll', 20);
      const all = await get<{ id: number }[]>('/routine/getAll', 1000);
      for (const r of all.data) await get(`/routine-exercises/byRoutine/${r.id}`);
    } catch { /* the next start tries again */ }
  }

  /** Forgets everything made without an account on this device. */
  async eraseGuest(): Promise<void> {
    if (this.owner === 'guest') this.close();
    await LocalDb.delete(LocalDb.nameFor('guest'));
  }

  /** Signing out: the data stays only if some of it was never sent. */
  async signOut(): Promise<void> {
    const db = this.db;
    if (!db) return;
    if (this.owner === 'guest') { this.close(); return; }
    await this.sync().catch(() => undefined);
    const left = await this.countIn(db);
    this.close();
    if (left === 0) await db.delete();
  }

  private close(): void {
    removeEventListener('online', this.onOnline);
    removeEventListener('offline', this.onOffline);
    document.removeEventListener('visibilitychange', this.onVisible);
    clearInterval(this.tick);
    clearTimeout(this.soon);
    this.db?.close();
    this.db = null;
    this.owner = 0;
    this.state.set('off');
    this.pending.set(0);
  }

  /** After a change: one sync shortly, even if several changes come together. */
  later(): void {
    void this.count();
    if (this.owner === 'guest') return;
    clearTimeout(this.soon);
    this.soon = setTimeout(() => void this.sync(), 400);
  }

  /** One sync at a time; a call during one runs another right after. */
  sync(): Promise<void> {
    if (!this.db || this.owner === 'guest') return Promise.resolve();
    if (this.running) { this.again = true; return this.running; }
    this.running = this.run(this.db).finally(() => {
      this.running = null;
      if (this.again) { this.again = false; void this.sync(); }
    });
    return this.running;
  }

  private async run(db: LocalDb): Promise<void> {
    if (!navigator.onLine) { this.state.set('offline'); return; }
    this.state.set('syncing');
    try {
      await this.push(db);
      await this.pull(db);
      if (this.db === db) this.state.set('saved');
    } catch (err) {
      if (this.db === db) this.state.set(err instanceof HttpErrorResponse && err.status === 0 ? 'offline' : 'error');
    }
    await this.count();
  }

  private async push(db: LocalDb): Promise<void> {
    const [sessions, sets, deletes] = await Promise.all([
      db.sessions.where('dirty').equals(1).toArray(),
      db.sets.where('dirty').equals(1).toArray(),
      db.deletes.toArray(),
    ]);
    if (!sessions.length && !sets.length && !deletes.length) return;

    await firstValueFrom(this.http.post(`${this.api}/sync/push`, {
      sessions: sessions.map((s) => ({
        clientId: s.clientId, startTime: s.startTime, endTime: s.endTime, status: s.status,
        observations: s.observations, routineId: s.routineId, exerciseNotes: s.exerciseNotes ?? {}, updatedAt: s.updatedAt,
      })),
      sets: sets.map((s) => ({
        clientId: s.clientId, sessionClientId: s.sessionClientId, exerciseId: s.exerciseId, stepNumber: s.stepNumber,
        weight: s.weight, repetitions: s.repetitions, rir: s.rir, toFailure: s.toFailure, effortScale: s.effortScale,
        side: s.side ?? '', unit: s.unit ?? 'reps', warmup: !!s.warmup, weightUnit: s.weightUnit ?? 'kg', createdAt: s.createdAt, updatedAt: s.updatedAt,
      })),
      deletes,
    }));

    // Sent. Only what did not change again meanwhile counts as clean.
    await db.transaction('rw', db.sessions, db.sets, db.deletes, async () => {
      for (const s of sessions) { const now = await db.sessions.get(s.clientId); if (now?.rev === s.rev) await db.sessions.update(s.clientId, { dirty: 0 }); }
      for (const s of sets) { const now = await db.sets.get(s.clientId); if (now?.rev === s.rev) await db.sets.update(s.clientId, { dirty: 0 }); }
      await db.deletes.bulkDelete(deletes.map((d) => d.clientId));
    });
  }

  private async pull(db: LocalDb): Promise<void> {
    const since = Number((await db.meta.get('cursor'))?.value ?? 0);
    const { data } = await firstValueFrom(this.http.get<ApiResponse<Pull>>(`${this.api}/sync/pull`, { params: { since } }));
    let changed = false;

    await db.transaction('rw', db.sessions, db.sets, db.meta, async () => {
      for (const s of data.sessions) {
        const local = await db.sessions.get(s.clientId);
        changed = true;
        // A change made here and not sent yet wins; it still learns its id.
        if (local?.dirty) { if (local.id === null) await db.sessions.update(s.clientId, { id: s.id }); continue; }
        const row: LocalSession = {
          clientId: s.clientId, id: s.id, localId: local?.localId ?? null, userId: s.userId,
          startTime: s.startTime, endTime: s.endTime, status: s.status, observations: s.observations,
          routineId: s.routineId, exerciseNotes: s.exerciseNotes ?? {}, updatedAt: s.updatedAt, dirty: 0, rev: local?.rev ?? 0,
        };
        await db.sessions.put(row);
      }
      for (const s of data.sets) {
        const local = await db.sets.get(s.clientId);
        changed = true;
        if (local?.dirty) { if (local.id === null) await db.sets.update(s.clientId, { id: s.id }); continue; }
        const row: LocalSet = {
          clientId: s.clientId, id: s.id, localId: local?.localId ?? null, sessionClientId: s.sessionClientId,
          exerciseId: s.exerciseId, stepNumber: s.stepNumber, weight: s.weight, repetitions: s.repetitions,
          rir: s.rir, toFailure: s.toFailure, effortScale: s.effortScale, side: s.side ?? null, unit: s.unit ?? 'reps', warmup: !!s.warmup, weightUnit: s.weightUnit ?? 'kg', createdAt: s.createdAt, updatedAt: s.updatedAt,
          dirty: 0, rev: local?.rev ?? 0,
        };
        await db.sets.put(row);
      }
      for (const d of data.deletes) {
        changed = true;
        if (d.kind === 'session') {
          await db.sets.where('sessionClientId').equals(d.clientId).delete();
          await db.sessions.delete(d.clientId);
        } else {
          await db.sets.delete(d.clientId);
        }
      }
      await db.meta.put({ key: 'cursor', value: data.cursor });
    });

    if (changed && this.db === db) this.version.update((v) => v + 1);
  }

  private async count(): Promise<void> {
    if (this.db) this.pending.set(await this.countIn(this.db));
  }

  private async countIn(db: LocalDb): Promise<number> {
    const [a, b, c] = await Promise.all([db.sessions.where('dirty').equals(1).count(), db.sets.where('dirty').equals(1).count(), db.deletes.count()]);
    return a + b + c;
  }
}
