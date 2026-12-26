import { describe, expect, it } from 'vitest';
import { parseBackup, toRestore } from './backup';

const at = '2026-12-26T10:00:00.000Z';
const file = (more: object = {}) => JSON.stringify({
  app: 'gopher-gains', format: 1, createdAt: at,
  sessions: [{ clientId: 's', startTime: at, endTime: null, status: 'in_progress', updatedAt: at }],
  sets: [{ clientId: 'x', sessionClientId: 's', exerciseId: 97, stepNumber: 1, weight: 100, repetitions: 8, rir: 2, updatedAt: at }],
  routines: [], moves: [], exercises: [], choices: { muscle: { 97: 'triceps' } }, trash: [], ...more,
});

describe('parseBackup', () => {
  it('reads a backup', () => expect(parseBackup(file()).sets[0].weight).toBe(100));
  it('refuses other files', () => {
    for (const other of ['', 'hello', '[]', 'null', '{"app":"x","format":1}']) expect(() => parseBackup(other)).toThrow('not a Gopher Gains backup');
  });
  it('refuses one from a newer app', () => expect(() => parseBackup(file({ format: 2 }))).toThrow('newer version'));
  it('refuses one with a broken part', () => {
    for (const bad of [{ sessions: undefined }, { sets: [{ clientId: 'x' }] }, { routines: [null] }, { choices: null }, { createdAt: 'yesterday' }, { trash: [{ key: 'routine:-1', kind: 'routine', deletedAt: at }] }]) {
      expect(() => parseBackup(file(bad))).toThrow('damaged');
    }
  });
});

it('restores what is missing or older here, and keeps what is newer', () => {
  const row = (id: number, day: number) => ({ id, updatedAt: `2026-12-${day}T10:00:00.000Z` });
  expect(toRestore([row(1, 20), row(2, 20), row(3, 20), row(4, 20)], [undefined, row(2, 19), row(3, 20), row(4, 21)]).map((r) => r.id)).toEqual([1, 2]);
});
