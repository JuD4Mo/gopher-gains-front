import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { SessionService } from '../../services/session.service';
import type { WorkoutSession } from '../../models/session.model';
import { ErrorComponent } from '../../shared/components/ui';
import { apiMessage, minutesOf, pad } from '../../shared/format';
import { TPipe, locale, t, plural } from '../../core/i18n/i18n';

interface Day { key: string; num: number; label: string; inMonth: boolean; sessions: WorkoutSession[]; }

const keyOf = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const thisMonth = (): string => keyOf(new Date()).slice(0, 7);

/** A month of sessions. Choosing a day lists what was trained then. */
@Component({
  selector: 'app-session-calendar',
  imports: [TPipe, RouterLink, ErrorComponent],
  template: `
    <div class="bar2">
      <h2 class="shout h2" aria-live="polite">{{ title() }}</h2>
      <div class="acts">
        <button type="button" class="btn line" (click)="move(-1)" [attr.aria-label]="'Previous month' | t">{{ 'Previous' | t }}</button>
        <button type="button" class="btn line" (click)="monthChange.emit(now())">{{ 'Today' | t }}</button>
        <button type="button" class="btn line" (click)="move(1)" [attr.aria-label]="'Next month' | t">{{ 'Next' | t }}</button>
      </div>
    </div>
    <app-error [message]="error()" />
    <div class="cal" [class.wait]="loading()">
      <div class="grid">
        @for (n of week; track n) { <span class="dow" aria-hidden="true">{{ n | t }}</span> }
        @for (d of days(); track d.key) {
          @if (d.sessions.length) {
            <button type="button" class="day has" [class.out]="!d.inMonth" [class.today]="d.key === today" [class.sel]="d.key === selected()?.key" [attr.aria-pressed]="d.key === selected()?.key" [attr.aria-label]="d.label + ', ' + plural(d.sessions.length, '{n} session', '{n} sessions')" (click)="chosen.set(d.key)">
              <b>{{ d.num }}</b>
              @for (s of d.sessions.slice(0, 2); track s.id) { <span class="ev">{{ s.observations || ('Workout session' | t) }}</span> }
              @if (d.sessions.length > 2) { <span class="ev">{{ '+{n} more' | t: { n: d.sessions.length - 2 } }}</span> }
              <span class="dot" aria-hidden="true">{{ d.sessions.length }}</span>
            </button>
          } @else { <div class="day" [class.out]="!d.inMonth" [class.today]="d.key === today"><b>{{ d.num }}</b></div> }
        }
      </div>
      <aside>
        @if (selected(); as d) {
          <h3 class="name">{{ d.label }}</h3>
          @for (s of d.sessions; track s.id) {
            <div class="one">
              <a [routerLink]="['/sessions', s.id]"><span class="name">{{ s.observations || ('Workout session' | t) }}</span>
                <span class="note">{{ detail(s) }}</span>@if (s.status === 'in_progress') { <span class="live">{{ 'Open' | t }}</span> }</a>
              <button type="button" class="link bad" (click)="remove.emit(s)" [attr.aria-label]="'Delete {name}' | t: { name: s.observations || ('Workout session' | t) }">{{ 'Delete' | t }}</button>
            </div>
          }
        } @else if (!loading() && !error()) { <p class="note">{{ 'No sessions this month.' | t }}</p> }
      </aside>
    </div>
  `,
  styles: `
    .bar2 { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 12px 24px; padding: 18px 0 14px; }
    .bar2 .acts { padding: 0; gap: 8px; }
    .cal { display: grid; grid-template-columns: minmax(0, 1fr) minmax(240px, 320px); gap: 36px; align-items: start; padding-bottom: 40px; }
    .wait { opacity: .5; }
    .grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); border-top: 2px solid var(--ink); border-left: 1px solid var(--hair); }
    .dow { font: 400 14px/1 var(--type); padding: 10px 8px; border-right: 1px solid var(--hair); border-bottom: 1px solid var(--hair); }
    .day { position: relative; display: flex; flex-direction: column; gap: 3px; min-height: clamp(74px, 8vw, 112px); min-width: 0; padding: 8px; text-align: left; border-right: 1px solid var(--hair); border-bottom: 1px solid var(--hair); color: var(--soft); }
    .day b { font-size: 21px; line-height: 1.2; font-weight: 600; align-self: start; }
    .out b { opacity: .45; }
    .today b { border-bottom: 4px solid var(--live); color: var(--ink); }
    .has { color: var(--ink); background: var(--sunk); } .has b { font-weight: 900; }
    .ev { font-size: 14px; line-height: 1.25; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .has:hover, .sel { background: var(--field); color: var(--on-field); }
    .has:hover b, .sel b { color: inherit; }
    .dot { display: none; }
    aside { position: sticky; top: 90px; border-top: 2px solid var(--ink); padding-top: 12px; }
    aside h3 { font-size: 24px; margin: 0 0 8px; }
    .one { display: flex; gap: 12px; justify-content: space-between; align-items: center; border-top: 1px solid var(--hair); }
    .one a { flex: 1; min-width: 0; padding: 12px 0; display: grid; } .one a .name { font-size: 19px; overflow-wrap: anywhere; } .one a:hover .name { text-decoration: underline; }
    @media (max-width: 960px) { .cal { grid-template-columns: minmax(0, 1fr); gap: 24px; } aside { position: static; } }
    @media (max-width: 620px) { .day { min-height: 58px; padding: 5px; align-items: center; } .day b { align-self: center; } .ev { display: none; } .dot { display: block; font: 700 13px/1 var(--sans); } .dow { padding: 8px 2px; text-align: center; font-size: 12px; } .bar2 .btn { padding-left: 12px; padding-right: 12px; } }
  `,
})
export class SessionCalendarComponent {
  protected readonly auth = inject(AuthService);
  private readonly sessionService = inject(SessionService);

  /** Such as 2026-12. */
  readonly month = input.required<string>();
  readonly status = input<string>();
  readonly names = input<Record<number, string>>({});
  /** Change it to load again. */
  readonly version = input(0);
  readonly monthChange = output<string>();
  readonly remove = output<WorkoutSession>();

  protected readonly plural = plural;
  protected readonly week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  protected readonly today = keyOf(new Date());
  protected readonly now = signal(thisMonth());
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly chosen = signal('');
  private readonly sessions = signal<WorkoutSession[]>([]);

  private readonly first = computed(() => { const [y, m] = this.month().split('-').map(Number); return new Date(y, m - 1, 1); });
  protected readonly title = computed(() => this.first().toLocaleDateString(locale, { month: 'long', year: 'numeric' }));

  /** Whole weeks, Monday first. */
  private readonly range = computed(() => {
    const f = this.first(), y = f.getFullYear(), m = f.getMonth();
    const start = new Date(y, m, 1 - ((f.getDay() + 6) % 7));
    const last = new Date(y, m + 1, 0);
    const end = new Date(y, m, last.getDate() + 7 - ((last.getDay() + 6) % 7));
    return { start, end };
  });

  protected readonly days = computed<Day[]>(() => {
    const byDay = new Map<string, WorkoutSession[]>();
    for (const s of this.sessions()) { const k = keyOf(new Date(s.startTime)); byDay.set(k, [...(byDay.get(k) ?? []), s]); }
    const { start, end } = this.range(), month = this.first().getMonth(), out: Day[] = [];
    for (let d = start; d < end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      const key = keyOf(d);
      out.push({ key, num: d.getDate(), inMonth: d.getMonth() === month, sessions: byDay.get(key) ?? [], label: d.toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric' }) });
    }
    return out;
  });

  /** The chosen day; if none, today or the last day trained this month. */
  protected readonly selected = computed<Day | undefined>(() => {
    const full = this.days().filter((d) => d.sessions.length);
    const own = full.filter((d) => d.inMonth);
    return full.find((d) => d.key === this.chosen()) ?? own.find((d) => d.key === this.today) ?? own.at(-1);
  });

  constructor() {
    effect((onCleanup) => {
      const { start, end } = this.range();
      const status = this.status();
      this.version();
      const sub = untracked(() => this.load(start, end, status));
      onCleanup(() => sub.unsubscribe());
    });
  }

  private load(start: Date, end: Date, status?: string): Subscription {
    this.loading.set(true); this.error.set(null);
    return this.sessionService.getAll({ status, from: start.toISOString(), to: end.toISOString(), order: '1', limit: 1000 }).subscribe({
      next: (res) => { this.sessions.set(res.data ?? []); this.loading.set(false); },
      error: (err) => { this.sessions.set([]); this.error.set(apiMessage(err)); this.loading.set(false); },
    });
  }

  protected move(by: number) {
    const f = this.first();
    this.monthChange.emit(keyOf(new Date(f.getFullYear(), f.getMonth() + by, 1)).slice(0, 7));
  }

  protected detail(s: WorkoutSession): string {
    const m = minutesOf(s.startTime, s.endTime);
    return [this.hour(s.startTime), m && s.status !== 'in_progress' ? `${m} min` : '', this.auth.isAdmin() ? this.names()[s.userId] ?? t('User {n}', { n: s.userId }) : ''].filter(Boolean).join(', ');
  }

  private hour(iso: string): string { return new Date(iso).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' }); }
}
