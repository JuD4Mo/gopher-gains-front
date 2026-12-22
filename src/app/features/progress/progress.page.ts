import { Component, inject, signal, computed, OnInit, DestroyRef } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/services/auth.service';
import { ExerciseService } from '../../services/exercise.service';
import { SessionService } from '../../services/session.service';
import { ExerciseSetService } from '../../services/exercise-set.service';
import type { Exercise } from '../../models/exercise.model';
import type { WorkoutSession } from '../../models/session.model';
import type { ExerciseSet } from '../../models/exercise-set.model';
import { EmptyComponent, ErrorComponent, FigureComponent, LoadingComponent, PageHeadComponent } from '../../shared/components/ui';
import { number } from '../../shared/format';
import { oneRm } from '../../shared/sides';
import { bestPerSession, type ProgressLine } from '../../shared/progress';
import { LineChartComponent } from '../../shared/components/line-chart.component';
import { catchError, of, forkJoin } from 'rxjs';
import { TPipe, locale, t } from '../../core/i18n/i18n';

interface WeekBar { label: string; volume: number; pct: number; }
interface RecordRow { key: string; name: string; weight: string; date: string; oneRm: number; }
interface NamedLine extends ProgressLine { name: string; }

@Component({
  selector: 'app-progress',
  imports: [TPipe, RouterLink, PageHeadComponent, FigureComponent, LoadingComponent, ErrorComponent, EmptyComponent, LineChartComponent],
  template: `
    <div class="sheet">
      <app-page-head title="Progress" [strip]="true" art="bars" note="Every set you logged." />
      @if (loading()) { <app-loading /> }
      @else {
        @if (failed()) { <app-error message="Some of the history could not be loaded. Check that the API is running." /> }
        <div class="figs">
          <app-figure label="Total volume" [value]="totalVolume()" unit="kg" />
          <app-figure label="First week shown to last" [value]="change()" />
          <app-figure label="Average session" [value]="avgSession()" [unit]="avgSession() === '—' ? '' : 'min'" />
          <app-figure label="Longest run" [value]="bestStreak()" [unit]="bestStreak() === 1 ? 'week' : 'weeks'" />
        </div>
        @if (weeks().length === 0) {
          <app-empty title="No volume yet" message="Log sets and each week becomes a bar." art="bell"><a routerLink="/sessions/new" class="btn">{{ 'Start workout' | t }}</a></app-empty>
        } @else {
          <section class="split">
            <div>
              <h2 class="shout h2">{{ 'Weight per week' | t }}</h2>
              <ol class="bars">
                @for (w of weeks(); track w.label; let last = $last) {
                  <li><b>{{ fmt(w.volume) }}</b><i [class.last]="last" [style.height.%]="w.pct"></i><span class="note">{{ w.label }}</span></li>
                }
              </ol>
              <p class="note">{{ 'Kilos times reps. The date is the Monday of each week.' | t }}</p>
            </div>
            <div>
              <h2 class="shout h2">{{ 'Best sets' | t }}</h2>
              <div class="tracks">
                @for (r of records(); track r.key) {
                  <button type="button" class="track" [attr.aria-label]="('Show {name} in the chart' | t: { name: r.name })" (click)="show(r.key)"><span class="ttl name">{{ r.name }}</span><span class="dots"></span><span class="rec"><span class="val">{{ r.weight }}</span><span class="sub">1RM {{ r.oneRm }} kg · {{ r.date }}</span></span></button>
                }
              </div>
            </div>
          </section>
          @if (current(); as line) {
            <section class="byex" id="by-exercise">
              <div class="byhead">
                <h2 class="shout h2">{{ 'By exercise' | t }}</h2>
                <label class="fld pickex"><span>{{ 'Exercise' | t }}</span>
                  <select class="in" [value]="line.key" (change)="selected.set($any($event.target).value)">
                    @for (l of lines(); track l.key) { <option [value]="l.key" [selected]="l.key === line.key">{{ l.name }}</option> }
                  </select>
                </label>
              </div>
              <app-line-chart [points]="line.points" />
              <p class="note">{{ lineChange() }}</p>
            </section>
          }
        }
      }
    </div>
  `,
  styles: `
    /* The set and its 1RM stack on the right, so the exercise name keeps its room. */
    .rec { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
    @media (max-width: 620px) { .rec { flex-basis: 100%; align-items: flex-start; } }
    .byex { margin-top: 48px; }
    .byhead { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 12px 24px; margin-bottom: 18px; }
    .pickex { width: min(100%, 420px); }
    /* A row of "Best sets" is a button: drop the browser's button look. */
    button.track { font: inherit; color: inherit; background: none; border: 0; border-bottom: 1px solid var(--hair); }
    .bars { list-style: none; margin: 0 0 12px; padding: 0; display: flex; gap: clamp(5px, 1vw, 16px); height: clamp(260px, 36vw, 480px); border-bottom: 2px solid var(--ink); margin-bottom: 44px; }
    .bars li { position: relative; flex: 1; max-width: 130px; min-width: 0; display: flex; flex-direction: column; justify-content: end; }
    .bars b { font-stretch: 70%; font-size: clamp(15px, 1.7vw, 23px); padding-bottom: 5px; }
    .bars i { display: block; background: var(--edge); min-height: 4px; max-height: calc(100% - 34px); }
    .bars i.last { background: #304B37; }
    :host-context([data-theme='dark']) .bars i.last { background: var(--ink); }
    .bars .note { position: absolute; top: calc(100% + 8px); left: 0; font-size: 14px; white-space: nowrap; }
    @media (max-width: 620px) { .bars .note { font-size: 12px; } .bars li:nth-child(even) .note { top: calc(100% + 24px); } }
  `,
})
export class ProgressPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly exerciseService = inject(ExerciseService);
  private readonly sessionService  = inject(SessionService);
  private readonly setService      = inject(ExerciseSetService);
  private readonly destroyRef      = inject(DestroyRef);

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly weeks        = signal<WeekBar[]>([]);
  protected readonly records      = signal<RecordRow[]>([]);
  private readonly sessions = signal<WorkoutSession[]>([]);
  private readonly sets = signal<ExerciseSet[]>([]);
  /** Best set per session of each exercise and side, the one trained last first. */
  protected readonly lines = signal<NamedLine[]>([]);
  /** The line picked; null shows the first one. */
  protected readonly selected = signal<string | null>(null);
  protected readonly current = computed(() => this.lines().find((l) => l.key === this.selected()) ?? this.lines()[0] ?? null);
  /** From the first point shown to the last. */
  protected readonly lineChange = computed(() => {
    const pts = this.current()?.points ?? [];
    if (pts.length < 2) return t('Log it again to see a line.');
    const kg = Math.round((pts[pts.length - 1].weight - pts[0].weight) * 100) / 100;
    if (kg === 0) return t('Same weight in {n} sessions', { n: pts.length });
    return t('{change} in {n} sessions', { change: `${kg > 0 ? '+' : '−'}${Math.abs(kg)} kg`, n: pts.length });
  });

  protected readonly totalVolume = computed(() => number(this.sets().reduce((a, s) => a + s.weight * s.repetitions, 0)));

  protected readonly change = computed(() => {
    const bars = this.weeks();
    if (bars.length < 2 || bars[0].volume <= 0) return '—';
    const pct = Math.round(((bars[bars.length - 1].volume - bars[0].volume) / bars[0].volume) * 100);
    return (pct > 0 ? '+' : '') + pct + '%';
  });

  protected readonly avgSession = computed(() => {
    const durations: number[] = [];
    for (const s of this.sessions()) {
      if (!s.startTime || !s.endTime) continue;
      const d = (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 60000;
      if (!isNaN(d) && d >= 1) durations.push(d);
    }
    if (durations.length === 0) return '—';
    return String(Math.round(durations.reduce((a, b) => a + b, 0) / durations.length));
  });

  protected readonly bestStreak = computed(() => {
    const trained = new Set<number>();
    for (const s of this.sessions()) {
      if (!s.startTime) continue;
      const d = new Date(s.startTime);
      if (isNaN(d.getTime())) continue;
      trained.add(this.weekNumber(d));
    }
    const sorted = [...trained].sort((a, b) => a - b);
    let best = 0, run = 0, prev: number | null = null;
    for (const n of sorted) {
      if (prev !== null && n === prev + 1) run += 1;
      else run = 1;
      best = Math.max(best, run);
      prev = n;
    }
    return best;
  });

  ngOnInit() {
    const userId = this.auth.me()?.id;
    forkJoin({
      exercises: this.exerciseService.getAll({ limit: 5000 }).pipe(catchError(() => of(null))),
      sessions:  this.sessionService.getAll({ userId, limit: 1000 }).pipe(catchError(() => of(null))),
      sets:      this.setService.getAll({ userId, limit: 10000 }).pipe(catchError(() => of(null))),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => {
        const exercises: Exercise[] = result.exercises?.data ?? [];
        this.sessions.set(result.sessions?.data ?? []);
        this.sets.set(result.sets?.data ?? []);
        this.buildWeekly();
        this.buildRecords(exercises);
        this.buildLines(exercises);
        this.failed.set(!result.exercises || !result.sessions || !result.sets);
        this.loading.set(false);
      },
    });
  }

  private buildWeekly() {
    const startOf = new Map<number, number>();
    for (const s of this.sessions()) {
      if (!s.startTime) continue;
      startOf.set(s.id, new Date(s.startTime).getTime());
    }

    const volumeByWeek = new Map<string, number>();
    for (const set of this.sets()) {
      const t = startOf.get(set.wsessionId);
      if (t === undefined) continue;
      const key = isoWeek(t);
      volumeByWeek.set(key, (volumeByWeek.get(key) ?? 0) + set.weight * set.repetitions);
    }

    const sorted = [...volumeByWeek.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const last = sorted.slice(-8);
    const maxVol = Math.max(1, ...last.map(([, v]) => v));
    this.weeks.set(last.map(([key, v]) => ({
      label: weekLabel(key),
      volume: v,
      pct: Math.max(4, Math.round((v / maxVol) * 100)),
    })));
  }

  private buildRecords(exercises: Exercise[]) {
    const byExercise = new Map<number, ExerciseSet[]>();
    for (const set of this.sets()) {
      const list = byExercise.get(set.exerciseId) ?? [];
      list.push(set);
      byExercise.set(set.exerciseId, list);
    }

    const rows: RecordRow[] = [];
    for (const ex of exercises) {
      const all = byExercise.get(ex.id);
      if (!all || all.length === 0) continue;
      // By side, each side has its own record; sets logged before that stay together.
      // The key matches the chart's lines (exercise:side), so a row opens its line.
      const groups: [string, string, ExerciseSet[]][] = all.some((s) => s.side)
        ? [[`${ex.id}:`, ex.name, all.filter((s) => !s.side)], [`${ex.id}:left`, `${ex.name} · ${t('Left')}`, all.filter((s) => s.side === 'left')], [`${ex.id}:right`, `${ex.name} · ${t('Right')}`, all.filter((s) => s.side === 'right')]]
        : [[`${ex.id}:`, ex.name, all]];
      for (const [key, name, list] of groups) {
        let best: ExerciseSet | null = null;
        let best1RM = -1;
        // Same estimate as the API: Epley and Brzycki averaged, only sets of 1 to 12 reps.
        for (const s of list) {
          const rm = oneRm(s.weight, s.repetitions);
          if (rm !== null && rm > best1RM) { best1RM = rm; best = s; }
        }
        if (!best) continue;
        const date = best.createdAt ? new Date(best.createdAt) : null;
        rows.push({
          key,
          name,
          weight: `${best.weight} kg × ${best.repetitions}`,
          oneRm: Math.round(best1RM * 10) / 10,
          date: date && !isNaN(date.getTime())
            ? date.toLocaleDateString(locale, { month: 'short', day: 'numeric' })
            : '—',
        });
      }
    }
    this.records.set(rows.sort((a, b) => b.oneRm - a.oneRm).slice(0, 8));
  }

  private buildLines(exercises: Exercise[]) {
    const startOf = new Map(this.sessions().filter((s) => s.startTime).map((s) => [s.id, s.startTime] as [number, string]));
    const names = new Map(exercises.map((e) => [e.id, e.name]));
    const lines: NamedLine[] = [];
    for (const l of bestPerSession(this.sets(), startOf)) {
      const name = names.get(l.exerciseId);
      if (!name) continue;
      lines.push({ ...l, name: l.side ? `${name} · ${t(l.side === 'left' ? 'Left' : 'Right')}` : name });
    }
    this.lines.set(lines);
  }

  /** Opens a line in the chart, from a row of "Best sets". */
  protected show(key: string) {
    this.selected.set(key);
    document.getElementById('by-exercise')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected fmt(v: number): string { return v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 10000 ? `${Math.round(v / 1000)}k` : number(v); }

  /** Weeks (starting Monday) since a fixed date, so consecutive weeks differ by 1 even across years. */
  private weekNumber(d: Date): number {
    const days = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    return Math.floor((days + 3) / 7);
  }
}

function isoWeek(t: number): string {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const week1 = new Date(d.getFullYear(), 0, 4);
  const week = 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
  return `${d.getFullYear()}-${String(week).padStart(2, '0')}`;
}

function weekLabel(key: string): string {
  const [year, week] = key.split('-').map(Number);
  const jan4 = new Date(year, 0, 4);
  const monday = new Date(year, 0, 4 - ((jan4.getDay() + 6) % 7) + (week - 1) * 7);
  return monday.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
}
