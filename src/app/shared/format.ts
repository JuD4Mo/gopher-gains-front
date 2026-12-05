import type { HttpErrorResponse } from '@angular/common/http';
import type { ApiError } from '../models/api-response.model';

/** The clearest text the API gives for an error. */
export function apiMessage(err: HttpErrorResponse, fallback = 'Something went wrong. Try again.'): string {
  if (err.status === 0) return navigator.onLine ? 'The API is not responding. Check that the backend is running.' : 'No internet. This part needs a connection; your workouts still save on this device.';
  const body = err.error as Partial<ApiError> | null;
  const field = body?.errors?.[0];
  if (field?.error) return `${field.field}: ${field.error}`;
  return body?.message ?? fallback;
}

export const pad = (n: number, len = 2): string => String(n).padStart(len, '0');
export const capital = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
export const number = (n: number): string => Math.round(n).toLocaleString('en-US');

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
  const en = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-US', o);
  return `${en({ weekday: 'short' })}/${en({ month: 'short' })}-${pad(d.getDate())}${d.getFullYear() === new Date().getFullYear() ? '' : `/${d.getFullYear()}`}`;
};
export const monthYear = (iso: string): string => parse(iso)?.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) ?? '';
export const fullDate = (iso: string): string => parse(iso)?.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) ?? 'No date';
export const weekday = (iso: string): string => parse(iso)?.toLocaleDateString('en-US', { weekday: 'long' }) ?? '';

export function minutesOf(start: string, end: string | null): number | null {
  const a = parse(start), b = parse(end);
  return a && b ? Math.max(1, Math.round((b.getTime() - a.getTime()) / 60000)) : null;
}
export function ago(iso: string): string {
  const d = parse(iso);
  if (!d) return '';
  const m = Math.max(1, Math.round((Date.now() - d.getTime()) / 60000));
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
}
