import { Component, DestroyRef, ElementRef, Injector, OnInit, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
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
import { capital, findExercises } from '../../shared/format';
import { muscleOf } from '../../shared/muscles';
import { oneRm } from '../../shared/sides';
import { decimal, setText } from '../../shared/unit';
import { effective, weeklyVolume } from '../../shared/sets';
import { bestPerSession, goingUp, measureOf, valueOf, valueText, type ProgressLine } from '../../shared/progress';
import { LineChartComponent } from '../../shared/components/line-chart.component';
import { WeeklyVolumeComponent } from '../../shared/components/weekly-volume.component';
import { catchError, of, forkJoin } from 'rxjs';
import { TPipe, locale, t } from '../../core/i18n/i18n';

interface RecordRow { key: string; name: string; weight: string; date: string; oneRm: number; }
interface NamedLine extends ProgressLine { name: string; exercise: Exercise; }

@Component({
  selector: 'app-progress',
  imports: [TPipe, FormsModule, RouterLink, PageHeadComponent, FigureComponent, LoadingComponent, ErrorComponent, EmptyComponent, LineChartComponent, WeeklyVolumeComponent],
  template: `
    <div class="sheet">
      <app-page-head title="Progress" [strip]="true" art="bars" note="Every set you logged." />
      @if (loading()) { <app-loading /> }
      @else {
        @if (failed()) { <app-error message="Some of the history could not be loaded. Check that the API is running." /> }
        <div class="figs">
          <app-figure label="Sessions, last 4 weeks" [value]="recentSessions()" />
          <app-figure label="Exercises going up, last 4 weeks" [value]="upCount()" />
          <app-figure label="Average session" [value]="avgSession()" [unit]="avgSession() === '—' ? '' : 'min'" />
          <app-figure label="Longest run" [value]="bestStreak()" [unit]="bestStreak() === 1 ? 'week' : 'weeks'" />
        </div>
        @if (lines().length === 0) {
          <app-empty title="Nothing to show yet" message="Log sets and each exercise gets its line." art="bell"><a routerLink="/sessions/new" class="btn">{{ 'Start workout' | t }}</a></app-empty>
        } @else {
          <section class="byex">
            <h2 class="shout h2">{{ 'Weekly volume' | t }}</h2>
            <app-weekly-volume [weeks]="weeks()" [exercises]="byId()" />
            <p class="note rules">{{ 'Warm-up sets do not count. Left and right are one set, and their kilos add up.' | t }} {{ 'Each exercise counts only for the muscle it works most; you can change it on the page of the exercise.' | t }}</p>
          </section>
          @if (current(); as line) {
            <section class="byex" id="by-exercise">
              <h2 class="shout h2">{{ 'By exercise' | t }}</h2>
              <div class="pickex">
                @if (picking()) {
                  <label class="fld"><span>{{ 'Exercise' | t }}</span><input #search class="in" type="search" [placeholder]="'Search by name or muscle' | t" autocomplete="off" [(ngModel)]="query" name="query" (keydown.escape)="close()" /></label>
                  <div class="opts">
                    @for (l of found(); track l.key) { <button type="button" [attr.aria-current]="l.key === line.key ? 'true' : null" (click)="pick(l.key)"><span class="name">{{ l.name }}</span><span class="muscle">{{ capital(muscleOf(l.exercise)) }}</span></button> }
                    @empty { <p class="note">{{ 'Try another name.' | t }}</p> }
                  </div>
                  <button type="button" class="link" (click)="close()">{{ 'Cancel' | t }}</button>
                } @else {
                  <div class="fld"><span>{{ 'Exercise' | t }}</span></div>
                  <div class="chosen"><span class="name">{{ line.name }}</span><span class="muscle">{{ capital(muscleOf(line.exercise)) }}</span>@if (lines().length > 1) { <button #change type="button" class="link" (click)="open()">{{ 'Change' | t }}</button> }</div>
                }
              </div>
              <app-line-chart [points]="line.points" [unit]="line.unit" />
              <p class="note">{{ lineChange() }}@if (byStrength()) { <span class="how">{{ 'The line is your estimated strength: it puts weight, reps and effort together.' | t }}</span> }</p>
            </section>
          }
          @if (records().length) { <section class="best">
            <h2 class="shout h2">{{ 'Best sets' | t }}</h2>
            <div class="tracks">
              @for (r of records(); track r.key) {
                <button type="button" class="track" [attr.aria-label]="('Show {name} in the chart' | t: { name: r.name })" (click)="show(r.key)"><span class="ttl name">{{ r.name }}</span><span class="dots"></span><span class="rec"><span class="val">{{ r.weight }}</span><span class="sub">1RM {{ decimal(r.oneRm) }} kg · {{ r.date }}</span></span></button>
              }
            </div>
          </section> }
        }
      }
    </div>
  `,
  styles: `
    /* The set and its 1RM stack on the right, so the exercise name keeps its room. */
    .rec { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
    @media (max-width: 620px) { .rec { flex-basis: 100%; align-items: flex-start; } }
    .byex { margin-top: 40px; }
    .best { margin-top: 56px; }
    .how { display: block; }
    .rules { margin-top: 18px; }
    .pickex { max-width: 620px; margin: 14px 0 22px; }
    .opts { max-height: 330px; overflow-y: auto; }
    .opts button, .chosen { display: flex; justify-content: space-between; align-items: baseline; gap: 14px; width: 100%; min-height: 52px; padding: 10px 8px 10px 0; border-bottom: 1px solid var(--hair); text-align: left; }
    .opts .name, .chosen .name { font-size: 19px; } .chosen .name { flex: 1; }
    .opts [aria-current] .name { font-weight: 700; }
    .opts button:hover { background: var(--field); color: var(--on-field); padding-left: 10px; } .opts button:hover .muscle { color: var(--on-field-soft); opacity: 1; }
    .opts :focus-visible { outline-offset: -3px; }
    /* A row of "Best sets" is a button: drop the browser's button look. */
    button.track { font: inherit; color: inherit; background: none; border: 0; border-bottom: 1px solid var(--hair); }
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
  protected readonly records      = signal<RecordRow[]>([]);
  private readonly sessions = signal<WorkoutSession[]>([]);
  private readonly sets = signal<ExerciseSet[]>([]);
  /** Every session of each line, for the 4 week comparison; the chart shows the last 8. */
  private readonly allLines = signal<ProgressLine[]>([]);
  /** Best set per session of each exercise and side, the one trained last first. */
  protected readonly lines = signal<NamedLine[]>([]);
  /** The line picked; null shows the first one. */
  protected readonly selected = signal<string | null>(null);
  protected readonly current = computed(() => this.lines().find((l) => l.key === this.selected()) ?? this.lines()[0] ?? null);
  /** Choosing another exercise for the chart. */
  protected readonly picking = signal(false);
  protected readonly query = signal('');
  protected readonly capital = capital;
  protected readonly muscleOf = muscleOf;
  protected readonly decimal = decimal;
  /** The lines whose exercise matches the search; with nothing typed, the one trained last first. */
  protected readonly found = computed(() => {
    const lines = this.lines();
    if (!this.query().trim()) return lines;
    return findExercises([...new Set(lines.map((l) => l.exercise))], this.query()).flatMap((e) => lines.filter((l) => l.exercise === e));
  });
  protected readonly weeks = computed(() => weeklyVolume(this.sets(), this.startOf(), new Date()));
  protected readonly byId = signal<Map<number, Exercise>>(new Map());
  private readonly startOf = computed(() => new Map(this.sessions().filter((s) => s.startTime).map((s) => [s.id, s.startTime] as [number, string])));
  protected readonly byStrength = computed(() => { const l = this.current(); return !!l && measureOf(l.points, l.unit) === 'strength'; });
  private readonly injector = inject(Injector);
  private readonly searchBox = viewChild<ElementRef<HTMLInputElement>>('search');
  private readonly changeButton = viewChild<ElementRef<HTMLButtonElement>>('change');
  /** From the first point shown to the last. */
  protected readonly lineChange = computed(() => {
    const pts = this.current()?.points ?? [];
    if (pts.length < 2) return t('Log it again to see a line.');
    const measure = measureOf(pts, this.current()!.unit);
    const diff = Math.round((valueOf(pts[pts.length - 1], measure) - valueOf(pts[0], measure)) * 10) / 10;
    return diff === 0 ? t('The same in {n} sessions', { n: pts.length })
      : t('{change} in {n} sessions', { change: `${diff > 0 ? '+' : '−'}${valueText(Math.abs(diff), measure)}`, n: pts.length });
  });


  /** Sessions started in the last 4 weeks. */
  protected readonly recentSessions = computed(() => {
    const since = Date.now() - 28 * 86400000;
    return String(this.sessions().filter((s) => Date.parse(s.startTime) >= since).length);
  });

  /** Exercises (and sides) whose best set beats the one from before the last 4 weeks, of those comparable. */
  protected readonly upCount = computed(() => {
    const { up, total } = goingUp(this.allLines(), Date.now());
    return total === 0 ? '—' : `${up}/${total}`;
  });

  protected readonly avgSession = computed(() => {
    const durations: number[] = [];
    for (const s of this.sessions()) {
      if (!s.startTime || !s.endTime) continue;
      const d = (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 60000;
      // A session left open for hours is a forgotten one, not a long workout.
      if (!isNaN(d) && d >= 1 && d <= 240) durations.push(d);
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
        this.byId.set(new Map(exercises.map((e) => [e.id, e])));
        this.buildRecords(exercises);
        this.buildLines();
        this.failed.set(!result.exercises || !result.sessions || !result.sets);
        this.loading.set(false);
      },
    });
  }

  private buildRecords(exercises: Exercise[]) {
    const byExercise = new Map<number, ExerciseSet[]>();
    for (const set of this.sets()) {
      if (set.unit === 'seconds' || !effective(set)) continue; // no 1RM comes from a hold or a warm-up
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
          weight: setText(best.weight, best.repetitions, best.unit, best.weightUnit),
          oneRm: Math.round(best1RM * 10) / 10,
          date: date && !isNaN(date.getTime())
            ? date.toLocaleDateString(locale, { month: 'short', day: 'numeric' })
            : '—',
        });
      }
    }
    this.records.set(rows.sort((a, b) => b.oneRm - a.oneRm).slice(0, 8));
  }

  private buildLines() {
    const startOf = this.startOf();
    const byId = this.byId();
    this.allLines.set(bestPerSession(this.sets(), startOf, Infinity));
    const lines: NamedLine[] = [];
    for (const l of bestPerSession(this.sets(), startOf)) {
      const exercise = byId.get(l.exerciseId);
      if (!exercise) continue;
      lines.push({ ...l, exercise, name: [exercise.name, ...(l.side ? [t(l.side === 'left' ? 'Left' : 'Right')] : []), ...(l.unit === 'seconds' ? [t('By time')] : [])].join(' · ') });
    }
    this.lines.set(lines);
  }

  protected open() {
    this.query.set('');
    this.picking.set(true);
    this.focus(this.searchBox);
  }

  protected close() {
    this.picking.set(false);
    this.focus(this.changeButton);
  }

  protected pick(key: string) {
    this.selected.set(key);
    this.close();
  }

  /** The pressed button is gone after the change, so the keyboard needs a new place. */
  private focus(target: () => ElementRef<HTMLElement> | undefined) {
    afterNextRender(() => target()?.nativeElement.focus(), { injector: this.injector });
  }

  /** Opens a line in the chart, from a row of "Best sets". */
  protected show(key: string) {
    this.selected.set(key);
    this.picking.set(false);
    document.getElementById('by-exercise')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /** Weeks (starting Monday) since a fixed date, so consecutive weeks differ by 1 even across years. */
  private weekNumber(d: Date): number {
    const days = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    return Math.floor((days + 3) / 7);
  }
}


