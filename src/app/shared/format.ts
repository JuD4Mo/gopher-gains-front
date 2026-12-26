import type { HttpErrorResponse } from '@angular/common/http';
import type { ApiError } from '../models/api-response.model';
import type { Exercise } from '../models/exercise.model';
import { locale, t } from '../core/i18n/i18n';
import { muscleOf } from './muscles';

/** The clearest text the API gives for an error. */
export function apiMessage(err: HttpErrorResponse, fallback = 'Something went wrong. Try again.'): string {
  if (err.status === 0) return t(navigator.onLine ? 'The API is not responding. Check that the backend is running.' : 'No internet. This part needs a connection; your workouts still save on this device.');
  const body = err.error as Partial<ApiError> | null;
  const field = body?.errors?.[0];
  if (field?.error) return `${field.field}: ${t(field.error)}`;
  return t(body?.message ?? fallback);
}

export const pad = (n: number, len = 2): string => String(n).padStart(len, '0');
/** First letter up, in the person's language: muscle groups, routine types. */
export const capital = (s: string): string => (s ? t(s.charAt(0).toUpperCase() + s.slice(1)) : '');
export const number = (n: number): string => Math.round(n).toLocaleString(locale);

function parse(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
}
export const dayNum = (iso: string): string => { const d = parse(iso); return d ? pad(d.getDate()) : '--'; };
/** Like a tour poster: SUN/NOV-29. The year only when it is not this one. */
export const dayLabel = (iso: string): string => {
  const d = parse(iso);
  if (!d) return '--';
  const en = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString(locale, o).replace('.', '');
  return `${en({ weekday: 'short' })}/${en({ month: 'short' })}-${pad(d.getDate())}${d.getFullYear() === new Date().getFullYear() ? '' : `/${d.getFullYear()}`}`;
};
export const monthYear = (iso: string): string => parse(iso)?.toLocaleDateString(locale, { month: 'short', year: 'numeric' }) ?? '';
export const fullDate = (iso: string): string => parse(iso)?.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) ?? t('No date');
export const weekday = (iso: string): string => parse(iso)?.toLocaleDateString(locale, { weekday: 'long' }) ?? '';

export function minutesOf(start: string, end: string | null): number | null {
  const a = parse(start), b = parse(end);
  return a && b ? Math.max(1, Math.round((b.getTime() - a.getTime()) / 60000)) : null;
}
export function ago(iso: string): string {
  const d = parse(iso);
  if (!d) return '';
  const m = Math.max(1, Math.round((Date.now() - d.getTime()) / 60000));
  if (m < 60) return t('{n} min ago', { n: m });
  if (m < 1440) return t('{n} h ago', { n: Math.round(m / 60) });
  return t('{n} d ago', { n: Math.round(m / 1440) });
}

/** Lowercase and without accents, so "biceps" finds "Bíceps". */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Every word of the query is in the exercise's name (in either language) or muscle, in any order: "press bench" finds "Barbell bench press". */
export function findable(e: Exercise, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = fold(`${e.name} ${e.originalName ?? ''} ${e.muscleGroup} ${capital(e.muscleGroup)} ${muscleOf(e)} ${capital(muscleOf(e))}`);
  return words.every((w) => text.includes(w));
}

/**
 * The exercises that match the query, best first: names that start with it,
 * then names that hold it as typed, then the rest; shorter names first within
 * each, so "Aperturas" lists the plain variants before the long ones.
 */
export function findExercises<T extends Exercise>(list: T[], query: string): T[] {
  const q = fold(query.trim()).replace(/\s+/g, ' ');
  const found = list.filter((e) => findable(e, query));
  if (!q) return found;
  const score = (e: T) => {
    const name = fold(e.name);
    return name.startsWith(q) ? 0 : name.includes(q) ? 1 : 2;
  };
  return found
    .map((e) => ({ e, s: score(e) }))
    .sort((a, b) => a.s - b.s || a.e.name.length - b.e.name.length || a.e.name.localeCompare(b.e.name))
    .map(({ e }) => e);
}
