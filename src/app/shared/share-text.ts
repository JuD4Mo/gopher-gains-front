import { t } from '../core/i18n/i18n';
import type { ExerciseSet } from '../models/exercise-set.model';
import { bySetThenSide } from './sides';
import { effortText } from './progress';
import { setNumber } from './sets';
import { amount, weightText } from './unit';

export interface ShareBlock { name: string; note?: string; sets: ExerciseSet[]; }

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
      const n = setNumber(s.stepNumber, !!s.warmup, b.sets);
      const set = s.side ? `${n} ${t(s.side === 'left' ? 'Left' : 'Right')}` : n;
      const effort = s.toFailure ? t('to failure') : effortText(s.rir, s.effortScale);
      const kg = `${weightText(s.weight, s.weightUnit)} x `;
      const what = s.unit === 'seconds' ? `${s.weight ? kg : ''}${amount(s.repetitions, s.unit)}` : `${kg}${s.repetitions} reps`;
      lines.push(`${t('Set {n}', { n: set })}: ${what} ${effort}`);
    }
    return lines.join('\n');
  });
  return [heading, ...parts].join('\n\n');
}
