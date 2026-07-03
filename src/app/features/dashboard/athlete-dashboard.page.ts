import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { ExerciseService } from '../../services/exercise.service';
import { RoutineService } from '../../services/routine.service';
import { SessionService } from '../../services/session.service';
import { MascotComponent } from '../../shared/components/mascot.component';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';
import { catchError, of, forkJoin } from 'rxjs';
import type { WorkoutSession } from '../../models/session.model';
import type { Routine } from '../../models/routine.model';

const WEEK_DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

@Component({
  selector: 'app-athlete-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe, MascotComponent, SafeHtmlPipe],
  template: `
    <div class="p-5 sm:p-7 lg:p-10 max-w-[1180px] mx-auto animate-fade-in">

      <!-- Greeting -->
      <div class="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <p class="eyebrow mb-2">{{ today }}</p>
          <h1 class="text-[1.9rem] sm:text-4xl font-bold font-display tracking-tightest leading-none">{{ greeting }}.</h1>
        </div>
        <a routerLink="/sessions/new" class="btn-primary px-5 py-2.5">
          <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.plus | safeHtml"></span>
          Start a session
        </a>
      </div>

      <!-- Focal row: Today's prompt + weekly ledger (the signature) -->
      <div class="grid lg:grid-cols-[1.4fr_1fr] gap-5 mb-5">

        <!-- Today -->
        <div class="panel p-6 sm:p-7 flex flex-col justify-between min-h-[188px] relative overflow-hidden">
          <div class="absolute -right-10 -bottom-8 opacity-[0.12] pointer-events-none">
            <app-mascot [variant]="hasRoutines() ? 'celebrating' : 'thinking'" size="3xl" alt="" />
          </div>
          <div class="relative">
            <p class="eyebrow-muted mb-3">Today</p>
            @if (hasRoutines()) {
              <h2 class="text-xl sm:text-2xl font-bold font-display tracking-tightest leading-tight mb-1.5">Ready when you are.</h2>
              <p class="text-sm max-w-sm" style="color: var(--color-muted);">
                {{ routines().length }} {{ routines().length === 1 ? 'routine is' : 'routines are' }} set up. Pick one below and start logging sets.
              </p>
            } @else {
              <h2 class="text-xl sm:text-2xl font-bold font-display tracking-tightest leading-tight mb-1.5">Let's set up your first routine.</h2>
              <p class="text-sm max-w-sm" style="color: var(--color-muted);">Group a few exercises into a routine, then log your first session against it.</p>
            }
          </div>
          <div class="relative flex items-center gap-3 mt-6">
            @if (hasRoutines()) {
              <a routerLink="/sessions/new" class="btn-primary px-5 py-2.5">Start now</a>
              <a routerLink="/sessions" class="btn-ghost px-4 py-2.5">History</a>
            } @else {
              <a routerLink="/routines/new" class="btn-primary px-5 py-2.5">Create a routine</a>
              <a routerLink="/exercises/new" class="btn-ghost px-4 py-2.5">Add an exercise</a>
            }
          </div>
        </div>

        <!-- Weekly ledger -->
        <div class="panel p-6 flex flex-col">
          <div class="flex items-center justify-between mb-5">
            <p class="eyebrow-muted">This week</p>
            <div class="flex items-baseline gap-1.5">
              <span class="stat-figure text-2xl" style="color: var(--color-accent);">{{ daysTrainedThisWeek() }}</span>
              <span class="text-[11px] font-mono" style="color: var(--color-muted);">/ 7 days</span>
            </div>
          </div>
          <div class="grid grid-cols-7 gap-2 flex-1 items-center">
            @for (day of weekDays; track $index) {
              <div class="flex flex-col items-center gap-2">
                <div class="w-full aspect-square"
                  [class.ledger-cell]="!trainedDays()[$index]"
                  [class.ledger-cell-on]="trainedDays()[$index]"
                  [class.ledger-cell-today]="$index === todayIndex && !trainedDays()[$index]"
                  [attr.title]="trainedDays()[$index] ? 'Trained' : ($index === todayIndex ? 'Today' : 'Rest')"></div>
                <span class="text-[10px] font-mono" [style.color]="$index === todayIndex ? 'var(--color-accent)' : 'var(--color-faint)'">{{ day }}</span>
              </div>
            }
          </div>
          <p class="text-[12px] mt-5" style="color: var(--color-muted);">
            @if (daysTrainedThisWeek() === 0) { Nothing logged yet — today's a good day to start. }
            @else if (daysTrainedThisWeek() >= 4) { Strong week. Keep the streak alive. }
            @else { {{ daysTrainedThisWeek() }} {{ daysTrainedThisWeek() === 1 ? 'day' : 'days' }} in. Momentum's building. }
          </p>
        </div>
      </div>

      <!-- Stat figures — the ledger totals (only once there's data) -->
      @if (hasAnyData()) {
        <div class="grid grid-cols-3 gap-px rounded-2xl overflow-hidden mb-5" style="background-color: var(--color-border);">
          @for (m of metrics(); track m.label) {
            <div class="p-5 sm:p-6 flex flex-col gap-1.5" style="background-color: var(--color-card);">
              <span class="eyebrow-muted">{{ m.label }}</span>
              <span class="stat-figure text-3xl sm:text-[2.75rem]">{{ m.value }}</span>
            </div>
          }
        </div>
      }

      <!-- Lists -->
      <div class="grid lg:grid-cols-2 gap-5">

        <!-- My routines -->
        <div class="panel flex flex-col">
          <div class="flex items-center justify-between px-5 py-4" style="border-bottom: 1px solid var(--color-border);">
            <p class="text-sm font-semibold font-display">My routines</p>
            <a routerLink="/routines/new" class="text-[12px] font-mono transition-colors hover:underline" style="color: var(--color-accent);">+ New</a>
          </div>

          @if (!hasRoutines()) {
            <div class="flex flex-col items-center text-center py-10 px-6 gap-3">
              <app-mascot variant="clipboard" size="lg" alt="No routines yet" />
              <div>
                <p class="text-sm font-semibold font-display">No routines yet</p>
                <p class="text-[13px] mt-1 max-w-xs" style="color: var(--color-muted);">Build your first routine to organize how you train each week.</p>
              </div>
              <a routerLink="/routines/new" class="btn-primary text-[13px] px-4 py-2 mt-1">Create routine</a>
            </div>
          } @else {
            <div class="flex-1">
              @for (r of routines().slice(0, 5); track r.id) {
                <a [routerLink]="'/routines/' + r.id" class="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-[var(--color-card-hover)]" style="border-bottom: 1px solid var(--color-border);">
                  <div class="w-9 h-9 rounded-lg flex-shrink-0 flex items-center justify-center" style="background-color: rgba(183,148,244,0.12); color: #B794F4;">
                    <div class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.routines | safeHtml"></div>
                  </div>
                  <div class="flex-1 min-w-0">
                    <p class="text-[14px] font-semibold font-display leading-snug truncate">{{ r.name }}</p>
                    @if (r.description) { <p class="text-[12px] mt-0.5 truncate" style="color: var(--color-muted);">{{ r.description }}</p> }
                  </div>
                  <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full opacity-30 group-hover:opacity-70 group-hover:translate-x-0.5 transition-all" style="color: var(--color-muted);" [innerHTML]="icons.chevronRight | safeHtml"></span>
                </a>
              }
            </div>
          }
        </div>

        <!-- Recent sessions -->
        <div class="panel flex flex-col">
          <div class="flex items-center justify-between px-5 py-4" style="border-bottom: 1px solid var(--color-border);">
            <p class="text-sm font-semibold font-display">Recent sessions</p>
            <a routerLink="/sessions" class="text-[12px] font-mono transition-colors hover:underline" style="color: var(--color-accent);">View all</a>
          </div>

          @if (recentSessions().length === 0) {
            <div class="flex flex-col items-center text-center py-10 px-6 gap-3">
              <app-mascot variant="thinking" size="lg" alt="No sessions logged yet" />
              <div>
                <p class="text-sm font-semibold font-display">No sessions yet</p>
                <p class="text-[13px] mt-1 max-w-xs" style="color: var(--color-muted);">Your training history writes itself here after your first logged session.</p>
              </div>
              <a routerLink="/sessions/new" class="btn-primary text-[13px] px-4 py-2 mt-1">Log first session</a>
            </div>
          } @else {
            <div class="flex-1">
              @for (s of recentSessions(); track s.id) {
                <a [routerLink]="'/sessions/' + s.id" class="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-[var(--color-card-hover)]" style="border-bottom: 1px solid var(--color-border);">
                  <div class="w-9 h-9 rounded-lg flex-shrink-0 flex items-center justify-center"
                    [style.background-color]="s.status === 'in_progress' ? 'var(--color-accent-dim)' : 'rgba(45,164,78,0.12)'"
                    [style.color]="s.status === 'in_progress' ? 'var(--color-accent)' : '#56D364'">
                    <div class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.sessions | safeHtml"></div>
                  </div>
                  <div class="flex-1 min-w-0">
                    <p class="text-[14px] font-medium leading-snug truncate">{{ s.observations || 'Workout session' }}</p>
                    <p class="text-[12px] font-mono mt-0.5" style="color: var(--color-muted);">{{ s.startTime | date:'EEE, MMM d' }}</p>
                  </div>
                  @if (s.status === 'in_progress') {
                    <span class="text-[10px] font-mono uppercase tracking-wider px-2 py-1 rounded-full" style="background-color: var(--color-accent-dim); color: var(--color-accent);">Live</span>
                  }
                </a>
              }
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class AthleteDashboardPage implements OnInit {
  private readonly exerciseService = inject(ExerciseService);
  private readonly routineService  = inject(RoutineService);
  private readonly sessionService  = inject(SessionService);

  protected readonly icons          = ICONS;
  protected readonly weekDays       = WEEK_DAYS;
  protected readonly todayIndex     = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;
  protected readonly today          = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  protected readonly greeting       = this.greetingForNow();

  protected readonly totalSessionCount = signal(0);
  protected readonly exerciseCount     = signal(0);
  protected readonly recentSessions    = signal<WorkoutSession[]>([]);
  protected readonly routines          = signal<Routine[]>([]);

  protected readonly hasRoutines = computed(() => this.routines().length > 0);

  protected readonly metrics = computed(() => [
    { label: 'Sessions logged', value: this.totalSessionCount() },
    { label: 'Routines',        value: this.routines().length },
    { label: 'Exercises',       value: this.exerciseCount() },
  ]);

  /** Which weekdays (Mon=0 … Sun=6) had a logged session in the current week. */
  protected readonly trainedDays = computed<boolean[]>(() => {
    const days = [false, false, false, false, false, false, false];
    const weekStart = this.startOfWeek();
    for (const s of this.recentSessions()) {
      if (!s.startTime) continue;
      const d = new Date(s.startTime);
      if (isNaN(d.getTime()) || d < weekStart) continue;
      const idx = d.getDay() === 0 ? 6 : d.getDay() - 1;
      days[idx] = true;
    }
    return days;
  });

  protected readonly daysTrainedThisWeek = computed(() => this.trainedDays().filter(Boolean).length);

  protected readonly hasAnyData = computed(
    () => this.totalSessionCount() > 0 || this.routines().length > 0 || this.exerciseCount() > 0,
  );

  private greetingForNow(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }

  private startOfWeek(): Date {
    const now = new Date();
    const idx = now.getDay() === 0 ? 6 : now.getDay() - 1;
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - idx);
    start.setHours(0, 0, 0, 0);
    return start;
  }

  ngOnInit() {
    forkJoin({
      sessions:  this.sessionService.getAll({ limit: 5 }).pipe(catchError(() => of(null))),
      exercises: this.exerciseService.getAll({ limit: 1 }).pipe(catchError(() => of(null))),
      routines:  this.routineService.getAll({ limit: 20 }).pipe(catchError(() => of(null))),
    }).subscribe({
      next: (result) => {
        this.recentSessions.set(result.sessions?.data ?? []);
        this.totalSessionCount.set(result.sessions?.meta?.totalCount ?? 0);
        this.exerciseCount.set(result.exercises?.meta?.totalCount ?? 0);
        this.routines.set(result.routines?.data ?? []);
      },
    });
  }
}
