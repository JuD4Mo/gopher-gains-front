import { Injectable, inject } from '@angular/core';
import type { RoutineExercise } from '../../models/routine-exercise.model';
import { TRASH_DAYS, trashKey, type LocalDb, type LocalSession, type LocalSet, type TrashItem } from './local-db';
import { LocalStore } from './local-store';
import { GuestStore } from './guest-store';
import { SyncService } from './sync.service';

const DAY = 86_400_000;

/** Whole days until an item goes for good; at least 1 while it is still there. */
export const daysLeft = (item: Pick<TrashItem, 'deletedAt'>, now: number): number =>
  Math.max(1, Math.ceil((Date.parse(item.deletedAt) + TRASH_DAYS * DAY - now) / DAY));

/**
 * The step each removed set comes back with. Its own, unless another set took
 * it meanwhile: then the next free one, the same for the left and right of a set.
 */
export function freeSteps(removed: Pick<LocalSet, 'stepNumber' | 'side'>[], here: Pick<LocalSet, 'stepNumber' | 'side'>[]): Map<number, number> {
  const taken = (step: number) => removed.some((r) => r.stepNumber === step && here.some((h) => h.stepNumber === step && (!h.side || !r.side || h.side === r.side)));
  let last = Math.max(0, ...here.map((h) => h.stepNumber), ...removed.map((r) => r.stepNumber));
  return new Map([...new Set(removed.map((r) => r.stepNumber))].sort((a, b) => a - b).map((step) => [step, taken(step) ? ++last : step]));
}

/**
 * Sessions whose routine is not on the device: without the link, or the page
 * would look for it. If the routine is in the trash, it remembers them.
 * Inside a transaction with sessions, routines and trash.
 */
export async function unlinkMissing(db: LocalDb, sessions: LocalSession[]): Promise<void> {
  for (const s of sessions) {
    if (s.routineId === null || await db.routines.get(s.routineId)) continue;
    const item = await db.trash.get(trashKey('routine', s.routineId));
    if (item?.kind === 'routine') await db.trash.put({ ...item, sessionIds: [...new Set([...item.sessionIds, s.clientId])] });
    await db.sessions.update(s.clientId, { routineId: null });
  }
}

/**
 * What someone without an account deleted, kept for 30 days: routines and
 * sessions. The stores put them here (LocalStore, GuestStore). Smaller things,
 * a set or an exercise of a routine, only have an undo right after.
 */
@Injectable({ providedIn: 'root' })
export class TrashService {
  private readonly sync = inject(SyncService);
  private readonly store = inject(LocalStore);
  private readonly guestStore = inject(GuestStore);

  /** Newest first, without what is past its days. */
  async list(): Promise<TrashItem[]> {
    const db = await this.sync.local();
    await db.purgeTrash();
    return (await db.trash.orderBy('deletedAt').toArray()).reverse();
  }

  async forget(key: string): Promise<void> { await (await this.sync.local()).trash.delete(key); }
  async empty(): Promise<void> { await (await this.sync.local()).trash.clear(); }

  /** Puts it back as it was. Nothing happens if it is no longer in the trash. */
  async restore(key: string): Promise<void> {
    const db = await this.sync.local();
    await db.transaction('rw', [db.trash, db.sessions, db.sets, db.routines, db.moves, db.deletes], async () => {
      const item = await db.trash.get(key);
      if (!item) return;
      if (item.kind === 'session') {
        await db.sessions.put(item.session);
        await db.sets.bulkPut(item.sets);
        await db.deletes.delete(item.session.clientId);
        await unlinkMissing(db, [item.session]);
      } else {
        await db.routines.put(item.routine);
        await db.moves.bulkPut(item.moves);
        // The workouts done with it, unless they are gone.
        await db.sessions.where('clientId').anyOf(item.sessionIds).modify({ routineId: item.routine.id });
        // Those in the trash too, so they come back with it.
        for (const id of item.sessionIds) {
          const waiting = await db.trash.get(trashKey('session', id));
          if (waiting?.kind === 'session') await db.trash.put({ ...waiting, session: { ...waiting.session, routineId: item.routine.id } });
        }
      }
      await db.trash.delete(key);
    });
    this.changed();
  }

  /** Deletes sets of one exercise in a session and gives back how to undo it. */
  async removeSets(ids: number[]): Promise<() => Promise<void>> {
    const db = await this.sync.local();
    const rows = await db.sets.filter((s) => ids.includes(s.id ?? s.localId!)).toArray();
    for (const id of ids) await this.store.deleteSet(id);
    return async () => {
      await db.transaction('rw', db.sessions, db.sets, db.deletes, async () => {
        const first = rows[0];
        if (!first || !(await db.sessions.get(first.sessionClientId))) return;
        const here = await db.sets.where('sessionClientId').equals(first.sessionClientId).filter((s) => s.exerciseId === first.exerciseId).toArray();
        const steps = freeSteps(rows, here);
        await db.sets.bulkPut(rows.map((s) => ({ ...s, stepNumber: steps.get(s.stepNumber)! })));
        await db.deletes.bulkDelete(rows.map((s) => s.clientId));
      });
      this.changed();
    };
  }

  /** Takes an exercise out of a routine and gives back how to undo it. */
  async removeMove(routineId: number, exerciseId: number): Promise<() => Promise<void>> {
    const db = await this.sync.local();
    const move = await db.moves.get([routineId, exerciseId]);
    await this.guestStore.removeMove(routineId, exerciseId);
    return async () => {
      await db.transaction('rw', db.routines, db.moves, async () => {
        if (!move || !(await db.routines.get(routineId)) || await db.moves.get([routineId, exerciseId])) return;
        const steps = (await db.moves.where('routineId').equals(routineId).toArray()).map((m) => m.stepNumber);
        const back: RoutineExercise = steps.includes(move.stepNumber) ? { ...move, stepNumber: Math.max(...steps) + 1 } : move;
        await db.moves.put(back);
      });
      this.changed();
    };
  }

  private changed(): void { this.sync.version.update((v) => v + 1); }
}
