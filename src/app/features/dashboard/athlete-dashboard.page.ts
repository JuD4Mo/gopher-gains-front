import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { RoutineService } from '../../services/routine.service';
import { RoutineExerciseService } from '../../services/routine-exercise.service';
import { SessionService } from '../../services/session.service';
import { ExerciseSetService } from '../../services/exercise-set.service';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { MetricComponent } from '../../shared/components/metric.component';
import { IllustrationCardComponent } from '../../shared/components/illustration-card.component';
import { ProgressRingComponent } from '../../shared/components/progress-ring.component';
import { SessionRowComponent } from '../../shared/components/session-row.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';
import { catchError, of, forkJoin } from 'rxjs';
import type { WorkoutSession } from '../../models/session.model';
import type { Routine } from '../../models/routine.model';
import type { ExerciseSet } from '../../models/exercise-set.model';

@Component({
  selector: 'app-athlete-dashboard',
  standalone: true,
  imports: [
    RouterLink, SafeHtmlPipe,
    SectionHeadingComponent, MetricComponent, IllustrationCardComponent,
    ProgressRingComponent, SessionRowComponent, EmptyStateComponent,
  ],
  template: `
    <div class="page animate-fade-in">
      <app-section-heading
        [eyebrow]="eyebrowText()"
        [title]="titleText()"
        action="View calendar"
        (actionClick)="go('/sessions')"
      />

      <section class="hero-grid">
        <div class="feature-card">
          <div>
            <p class="eyebrow light">NEXT UP / 01</p>
            <h2>{{ nextUpTitle() }}</h2>
            <p class="feature-copy">{{ nextUpCopy() }}</p>
            <div class="feature-meta">
              <span>
                <span class="w-[14px] h-[14px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.dumbbell | safeHtml" aria-hidden="true"></span>
                {{ featureExerciseCount() }}
              </span>
              <span>
                <span class="w-[14px] h-[14px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.activity | safeHtml" aria-hidden="true"></span>
                {{ featureTime() }}
              </span>
            </div>
          </div>
          <a routerLink="/sessions/new" class="button paper">
            Begin session
            <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.arrowUpRight | safeHtml" aria-hidden="true"></span>
          </a>
        </div>
        <app-illustration-card />
      </section>

      <div class="metrics">
        <app-metric label="Current streak" [value]="streakValue()" [note]="streakNote()" [accent]="true" />
        <app-metric label="Training volume" [value]="volumeValue()" [note]="volumeNote()" />
        <app-metric label="Sessions completed" [value]="sessionsValue()" [note]="sessionsNote()" />
        <app-metric label="Personal records" [value]="prValue()" [note]="prNote()" />
      </div>

      <section class="content-grid">
        <div class="panel">
          <div class="panel-head">
            <div>
              <p class="eyebrow">THIS WEEK</p>
              <h2>On the books</h2>
            </div>
            <a routerLink="/sessions" class="icon-button" aria-label="All sessions">
              <span class="w-[18px] h-[18px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.more | safeHtml" aria-hidden="true"></span>
            </a>
          </div>

          @if (recentSessions().length === 0) {
            <app-empty-state
              [icon]="icons.sessions"
              title="No sessions yet"
              message="Your training history writes itself here after your first logged session."
            />
          } @else {
            @for (s of recentSessions(); track s.id) {
              <app-session-row
                [day]="weekdayOf(s.startTime)"
                [date]="dayOf(s.startTime)"
                [name]="s.observations || 'Workout session'"
                [detail]="sessionDetail(s)"
                [time]="durationOf(s)"
                [done]="s.status === 'finished'"
                (rowClick)="openSession(s.id)"
              />
            }
          }
        </div>

        <app-progress-ring
          eyebrow="CYCLE PROGRESS"
          title="Spring strength"
          [icon]="icons.trophy"
          [value]="ringValue()"
          label="complete"
          [legendLeft]="finishedSessions() + ' sessions'"
          [legendRight]="remainingSessions() + ' remaining'"
        />
      </section>

      @if (hasRoutines()) {
        <p class="text-[11px] font-mono uppercase tracking-[0.12em] mt-8" style="color: var(--color-faint);">
          {{ routines().length }} {{ routines().length === 1 ? 'routine' : 'routines' }} in the library &middot;
          <a routerLink="/routines" class="hover:underline" style="color: var(--color-accent);">Manage</a>
        </p>
      }
    </div>
  `,
})
export class AthleteDashboardPage implements OnInit {
  private readonly routineService       = inject(RoutineService);
  private readonly routineExerciseService = inject(RoutineExerciseService);
  private readonly sessionService       = inject(SessionService);
  private readonly setService           = inject(ExerciseSetService);
  private readonly router               = inject(Router);

  protected readonly icons = ICONS;

  protected readonly totalSessionCount = signal(0);
  protected readonly recentSessions    = signal<WorkoutSession[]>([]);
  protected readonly routines          = signal<Routine[]>([]);
  protected readonly sets              = signal<ExerciseSet[]>([]);
  protected readonly routineExercises  = signal<number>(0);

  protected readonly hasRoutines = computed(() => this.routines().length > 0);

  protected readonly finishedSessions = computed(() => this.recentSessions().filter(s => s.status === 'finished').length);

  protected readonly remainingSessions = computed(() => Math.max(0, this.totalSessionCount() - this.finishedSessions()));

  protected readonly completionPct = computed(() =>
    this.totalSessionCount() > 0 ? Math.round((this.finishedSessions() / this.totalSessionCount()) * 100) : 0,
  );

  protected readonly eyebrowText = computed(() => {
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    return `${today} · ${this.weekLabel()}`;
  });

  protected readonly titleText = computed(() => `${this.greeting()}.`);

  protected readonly nextUpTitle = computed(() =>
    this.hasRoutines() ? this.routines()[0].name : 'Set up your first routine',
  );

  protected readonly nextUpCopy = computed(() =>
    this.hasRoutines()
      ? this.routines()[0].description || 'Your next session, ready when you are.'
      : 'Group a few exercises into a routine, then log your first session against it.',
  );

  protected readonly featureExerciseCount = computed(() =>
    this.hasRoutines() ? `${this.routineExercises()} ${this.routineExercises() === 1 ? 'exercise' : 'exercises'}` : 'No routine yet',
  );

  protected readonly featureTime = computed(() => {
    if (!this.hasRoutines()) return '—';
    const n = Math.max(1, this.routineExercises());
    const low = n * 8;
    const high = n * 12;
    return `${low}–${high} min`;
  });

  protected readonly streakValue = computed(() => {
    const w = this.currentStreakWeeks();
    return `${String(w).padStart(2, '0')} week${w === 1 ? '' : 's'}`;
  });

  protected readonly streakNote = computed(() =>
    this.currentStreakWeeks() > 0 ? '+1 from last week' : 'Log a session to start a streak',
  );

  protected readonly volumeValue = computed(() => `${this.formatNumber(this.totalVolume())} kg`);

  protected readonly volumeNote = computed(() => {
    const d = this.volumeDelta();
    return d !== null ? `This cycle · +${d}%` : 'This cycle';
  });

  protected readonly sessionsValue = computed(() => {
    const t = this.totalSessionCount();
    return t > 0 ? `${this.finishedSessions()} / ${t}` : '0';
  });

  protected readonly sessionsNote = computed(() =>
    this.totalSessionCount() > 0 ? `${this.completionPct()}% of target` : 'No sessions yet',
  );

  protected readonly prValue = computed(() => String(this.uniqueExercises()).padStart(2, '0'));

  protected readonly prNote = computed(() => 'This month');

  protected readonly ringValue = computed(() => `${this.completionPct()}%`);

  protected go(url: string): void { this.router.navigateByUrl(url); }

  private greeting(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }

  private weekLabel(): string {
    return `Week ${String(this.isoWeek(new Date())).padStart(2, '0')}`;
  }

  private isoWeek(d: Date): number {
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    return Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  }

  private weekKey(d: Date): string {
    return `${d.getFullYear()}-W${this.isoWeek(d)}`;
  }

  /** Consecutive weeks (ending this week) with at least one session. */
  private currentStreakWeeks(): number {
    const trained = new Set<string>();
    for (const s of this.recentSessions()) {
      if (!s.startTime) continue;
      const d = new Date(s.startTime);
      if (isNaN(d.getTime())) continue;
      trained.add(this.weekKey(d));
    }
    const now = new Date();
    const cursor = new Date(now);
    if (!trained.has(this.weekKey(cursor))) cursor.setDate(cursor.getDate() - 7);
    let streak = 0;
    while (trained.has(this.weekKey(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 7);
    }
    return streak;
  }

  private totalVolume(): number {
    return this.sets().reduce((acc, s) => acc + (s.weight * s.repetitions), 0);
  }

  private uniqueExercises(): number {
    return new Set(this.sets().map(s => s.exerciseId)).size;
  }

  /** % growth of this week's volume vs the previous week, or null when not comparable. */
  private volumeDelta(): number | null {
    const now = Date.now();
    const weekMs = 7 * 86400000;
    let cur = 0, prev = 0;
    for (const s of this.sets()) {
      if (!s.createdAt) continue;
      const t = new Date(s.createdAt).getTime();
      if (isNaN(t)) continue;
      if (t >= now - weekMs) cur += s.weight * s.repetitions;
      else if (t >= now - 2 * weekMs) prev += s.weight * s.repetitions;
    }
    if (prev <= 0) return null;
    const pct = Math.round(((cur - prev) / prev) * 100);
    return pct >= 0 ? pct : 0;
  }

  protected weekdayOf(value: string): string {
    const d = new Date(value);
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
  }

  protected dayOf(value: string): string {
    const d = new Date(value);
    return isNaN(d.getTime()) ? '' : String(d.getDate());
  }

  protected sessionDetail(s: WorkoutSession): string {
    const d = new Date(s.startTime);
    const when = isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return `${when} · ${s.status === 'in_progress' ? 'In progress' : 'Finished'}`;
  }

  protected durationOf(s: WorkoutSession): string {
    if (!s.endTime) return '—';
    const start = new Date(s.startTime).getTime();
    const end = new Date(s.endTime).getTime();
    if (isNaN(start) || isNaN(end)) return '—';
    const mins = Math.max(1, Math.round((end - start) / 60000));
    return `${mins} min`;
  }

  protected openSession(id: number): void {
    this.router.navigate(['/sessions', id]);
  }

  protected formatNumber(n: number): string {
    return n.toLocaleString('en-US');
  }

  ngOnInit() {
    forkJoin({
      sessions:  this.sessionService.getAll({ limit: 100 }).pipe(catchError(() => of(null))),
      routines:  this.routineService.getAll({ limit: 20 }).pipe(catchError(() => of(null))),
      sets:      this.setService.getAll({ limit: 10000 }).pipe(catchError(() => of(null))),
    }).subscribe({
      next: (result) => {
        this.recentSessions.set(result.sessions?.data ?? []);
        this.totalSessionCount.set(result.sessions?.meta?.totalCount ?? 0);
        this.routines.set(result.routines?.data ?? []);
        this.sets.set(result.sets?.data ?? []);
        this.loadRoutineExerciseCount();
      },
    });
  }

  private loadRoutineExerciseCount(): void {
    const routine = this.routines()[0];
    if (!routine) return;
    this.routineExerciseService.getByRoutine(routine.id).pipe(catchError(() => of(null))).subscribe({
      next: (res) => this.routineExercises.set(res?.data?.length ?? 0),
    });
  }
}