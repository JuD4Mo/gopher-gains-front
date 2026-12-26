import { Injectable, inject } from '@angular/core';
import type { Exercise } from '../../models/exercise.model';
import type { Routine } from '../../models/routine.model';
import type { RoutineExercise } from '../../models/routine-exercise.model';
import { trashKey, type LocalSession, type LocalSet, type TrashItem } from './local-db';
import { SyncService } from './sync.service';
import { unlinkMissing } from './trash';

/** Goes up when an older app could not read the file. */
const FORMAT = 1;
/** The person's choices for catalog exercises, as GuestStore keeps them in meta. */
const CHOICES = ['unilateral', 'timed', 'muscle'] as const;
type Choices = Partial<Record<(typeof CHOICES)[number], Record<string, boolean | string>>>;

/** Everything someone without an account has on the device. */
export interface BackupFile {
  app: 'gopher-gains';
  format: number;
  createdAt: string;
  sessions: LocalSession[];
  sets: LocalSet[];
  routines: Routine[];
  moves: RoutineExercise[];
  exercises: Exercise[];
  choices: Choices;
  trash: TrashItem[];
}

/** What a restore brought back; 0 when the device already had it. */
export interface Restored { sessions: number; sets: number; routines: number; exercises: number; }

type Row = Record<string, unknown>;
const isRow = (x: unknown): x is Row => typeof x === 'object' && x !== null && !Array.isArray(x);
const text = (x: unknown): x is string => typeof x === 'string';
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const date = (x: unknown): x is string => text(x) && !Number.isNaN(Date.parse(x));
const rows = (x: unknown, ok: (r: Row) => boolean): boolean => Array.isArray(x) && x.every((r) => isRow(r) && ok(r));

const okSession = (s: Row): boolean => text(s['clientId']) && date(s['startTime']) && (s['endTime'] === null || date(s['endTime'])) && date(s['updatedAt']) && (s['status'] === 'in_progress' || s['status'] === 'finished');
const okSet = (s: Row): boolean => text(s['clientId']) && text(s['sessionClientId']) && [s['exerciseId'], s['stepNumber'], s['weight'], s['repetitions'], s['rir']].every(num) && date(s['updatedAt']);
const okRoutine = (r: Row): boolean => num(r['id']) && text(r['name']) && date(r['updatedAt']);
const okMove = (m: Row): boolean => num(m['routineId']) && num(m['exerciseId']) && num(m['stepNumber']);

/** Reads a backup, or throws what is wrong with it. Nothing is taken from a file with a broken part. */
export function parseBackup(content: string): BackupFile {
  let file: unknown;
  try { file = JSON.parse(content); } catch { /* not even JSON */ }
  if (!isRow(file) || file['app'] !== 'gopher-gains' || !num(file['format'])) throw new Error('This file is not a Gopher Gains backup.');
  if (file['format'] > FORMAT) throw new Error('This backup was made with a newer version of the app. Update the app and try again.');
  file['trash'] ??= []; // the first backups had none
  const good = date(file['createdAt'])
    && rows(file['sessions'], okSession) && rows(file['sets'], okSet) && rows(file['routines'], okRoutine) && rows(file['moves'], okMove)
    && rows(file['exercises'], (e) => num(e['id']) && text(e['name']) && text(e['muscleGroup']) && date(e['updatedAt']))
    && isRow(file['choices']) && Object.values(file['choices']).every(isRow)
    && rows(file['trash'], (i) => text(i['key']) && date(i['deletedAt'])
      && (i['kind'] === 'session' ? isRow(i['session']) && okSession(i['session']) && rows(i['sets'], okSet)
        : i['kind'] === 'routine' && isRow(i['routine']) && okRoutine(i['routine']) && rows(i['moves'], okMove) && Array.isArray(i['sessionIds']) && i['sessionIds'].every(text)));
  if (!good) throw new Error('This backup is damaged and cannot be read.');
  return file as unknown as BackupFile;
}

/** The rows of a backup to write: those the device lacks, and those it has in an older version. */
export function toRestore<T extends { updatedAt: string }>(incoming: T[], here: (T | undefined)[]): T[] {
  return incoming.filter((row, i) => !here[i] || Date.parse(row.updatedAt) > Date.parse(here[i]!.updatedAt));
}

/** The app on Android: a web view neither downloads nor shares files, so MainActivity.kt does it. */
interface AndroidBridge { shareFile(name: string, content: string): boolean; }
const android = (): AndroidBridge | undefined => (window as { GopherAndroid?: AndroidBridge }).GopherAndroid;

/**
 * A copy of what someone without an account logged, in a file they keep
 * wherever they like. Restoring adds to what is on the device and never
 * removes: of two versions of the same thing, the newer one stays. What is in
 * the trash here stays there.
 */
@Injectable({ providedIn: 'root' })
export class BackupService {
  private readonly sync = inject(SyncService);

  /** When the last copy was made on this device, or null. */
  async last(): Promise<string | null> {
    return ((await (await this.sync.local()).meta.get('backupAt'))?.value as string | undefined) ?? null;
  }

  async read(): Promise<BackupFile> {
    const db = await this.sync.local();
    return db.transaction('r', [db.sessions, db.sets, db.routines, db.moves, db.exercises, db.meta, db.trash], async () => ({
      app: 'gopher-gains' as const, format: FORMAT, createdAt: new Date().toISOString(),
      sessions: await db.sessions.toArray(), sets: await db.sets.toArray(), routines: await db.routines.toArray(),
      moves: await db.moves.toArray(), exercises: await db.exercises.toArray(), trash: await db.trash.toArray(),
      choices: Object.fromEntries(await Promise.all(CHOICES.map(async (kind) => [kind, (await db.meta.get(kind))?.value ?? {}]))) as Choices,
    }));
  }

  /** Hands the file to the person: the phone's share menu, or a download. False when they closed the menu. */
  async save(): Promise<boolean> {
    const backup = await this.read();
    const d = new Date(), two = (n: number) => String(n).padStart(2, '0');
    const name = `gopher-gains-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.json`;
    if (!(await this.hand(name, JSON.stringify(backup)))) return false;
    await (await this.sync.local()).meta.put({ key: 'backupAt', value: backup.createdAt });
    return true;
  }

  private async hand(name: string, content: string): Promise<boolean> {
    const bridge = android();
    if (bridge) {
      if (!bridge.shareFile(name, content)) throw new Error('The copy could not be saved. Try again.');
      return true;
    }
    const file = new File([content], name, { type: 'application/json' });
    // On a phone, "Save to Files" and the like are in the share menu. A computer downloads.
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return true; }
      catch (err) { if ((err as Error)?.name === 'AbortError') return false; }
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return true;
  }

  async restore(content: string): Promise<Restored> {
    const file = parseBackup(content);
    const db = await this.sync.local();
    const done = await db.transaction('rw', [db.sessions, db.sets, db.routines, db.moves, db.exercises, db.meta, db.trash], async () => {
      const trashed = new Set(await db.trash.toCollection().primaryKeys());
      const exercises = toRestore(file.exercises, await db.exercises.bulkGet(file.exercises.map((e) => e.id)));
      await db.exercises.bulkPut(exercises);

      // A routine and its exercises go together, and only the routine has a date: one that is here stays as it is.
      const have = new Set(await db.routines.toCollection().primaryKeys());
      const routines = file.routines.filter((r) => !have.has(r.id) && !trashed.has(trashKey('routine', r.id)));
      const added = new Set(routines.map((r) => r.id));
      await db.routines.bulkPut(routines);
      await db.moves.bulkPut(file.moves.filter((m) => added.has(m.routineId)));

      const live = file.sessions.filter((s) => !trashed.has(trashKey('session', s.clientId)));
      const sessions = toRestore(live, await db.sessions.bulkGet(live.map((s) => s.clientId)));
      await db.sessions.bulkPut(sessions);
      const known = new Set(await db.sessions.toCollection().primaryKeys());
      const theirs = file.sets.filter((s) => known.has(s.sessionClientId));
      const sets = toRestore(theirs, await db.sets.bulkGet(theirs.map((s) => s.clientId)));
      await db.sets.bulkPut(sets);

      // Its trash too, except what is here, in use or already in the trash.
      for (const item of file.trash) {
        const inUse = item.kind === 'session' ? known.has(item.session.clientId) : await db.routines.get(item.routine.id);
        if (!inUse && !trashed.has(item.key)) await db.trash.put(item);
      }
      await unlinkMissing(db, sessions);
      await db.purgeTrash();

      for (const kind of CHOICES) {
        const here = ((await db.meta.get(kind))?.value as Record<string, unknown> | undefined) ?? {};
        await db.meta.put({ key: kind, value: { ...file.choices[kind], ...here } });
      }
      return { sessions: sessions.length, sets: sets.length, routines: routines.length, exercises: exercises.length };
    });
    this.sync.version.update((v) => v + 1);
    return done;
  }
}
