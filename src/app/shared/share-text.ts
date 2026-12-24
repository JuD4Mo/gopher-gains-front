import { convert, scaleOf } from '../core/services/effort.service';
import { t } from '../core/i18n/i18n';
import type { ExerciseSet } from '../models/exercise-set.model';
import { bySetThenSide } from './sides';
import { amount } from './unit';

export interface ShareBlock { name: string; note?: string; sets: ExerciseSet[]; }

/** "12.5", not "12.50"; a comma in Spanish is not needed for a chat message. */
const num = (n: number) => String(Math.round(n * 100) / 100);

/**
 * A session as a message to send: a heading, then each exercise with what was
 * logged so far. Exercises without sets are left out.
 *
 *   Pecho · 20 dic 2026
 *
 *   Press de banca:
 *   Serie 1: 100 kg x 10 reps RIR 2
 */
export function sessionText(heading: string, blocks: ShareBlock[]): string {
  const parts = blocks.filter((b) => b.sets.length).map((b) => {
    const lines = [`${b.name}:`];
    if (b.note?.trim()) lines.push(b.note.trim());
    for (const s of [...b.sets].sort(bySetThenSide)) {
      const set = s.side ? `${s.stepNumber} ${t(s.side === 'left' ? 'Left' : 'Right')}` : String(s.stepNumber);
      const scale = scaleOf(s.effortScale);
      const effort = s.toFailure ? t('to failure') : `${scale} ${num(convert(scale, s.rir))}`;
      const kg = `${num(s.weight)} kg x `;
      const what = s.unit === 'seconds' ? `${s.weight ? kg : ''}${amount(s.repetitions, s.unit)}` : `${kg}${s.repetitions} reps`;
      lines.push(`${t('Set {n}', { n: set })}: ${what} ${effort}`);
    }
    return lines.join('\n');
  });
  return [heading, ...parts].join('\n\n');
}
