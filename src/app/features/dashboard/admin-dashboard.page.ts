import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExerciseService } from '../../services/exercise.service';
import { RoutineService } from '../../services/routine.service';
import { UserService } from '../../services/user.service';
import { SessionService } from '../../services/session.service';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';
import { catchError, of, forkJoin } from 'rxjs';
import type { WorkoutSession } from '../../models/session.model';

interface PlatformStat {
  label: string;
  count: number;
  icon: string;
  link: string;
  color: string;
}

interface ActivityItem {
  label: string;
  sub: string;
  time: string;
  live: boolean;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [RouterLink, SafeHtmlPipe],
  template: `
    <div class="p-5 sm:p-7 lg:p-10 max-w-[1320px] mx-auto animate-fade-in">

      <!-- Header -->
      <div class="flex flex-wrap items-end justify-between gap-4 mb-9">
        <div>
          <p class="eyebrow mb-2">Operations · {{ today }}</p>
          <h1 class="text-[1.9rem] sm:text-4xl font-bold font-display tracking-tightest leading-none">What needs attention?</h1>
        </div>
        <div class="flex items-center gap-2.5">
          <a routerLink="/exercises/new" class="btn-secondary px-4 py-2.5">New exercise</a>
          <a routerLink="/users/new" class="btn-primary px-4 py-2.5">Add user</a>
        </div>
      </div>

      <!-- Ledger figures: the operational counts -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-px rounded-2xl overflow-hidden mb-6" style="background-color: var(--color-border);">
        @for (stat of stats(); track stat.label) {
          <a [routerLink]="stat.link" class="group p-5 sm:p-6 flex flex-col gap-3 transition-colors hover:bg-[var(--color-card-hover)]" style="background-color: var(--color-card);">
            <div class="flex items-center justify-between">
              <span class="w-8 h-8 rounded-lg flex items-center justify-center [&>svg]:w-4 [&>svg]:h-4"
                [style.background-color]="stat.color + '18'" [style.color]="stat.color" [innerHTML]="stat.icon | safeHtml"></span>
              <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full opacity-0 group-hover:opacity-60 group-hover:translate-x-0.5 transition-all" style="color: var(--color-muted);" [innerHTML]="icons.chevronRight | safeHtml"></span>
            </div>
            <div>
              <span class="stat-figure text-3xl sm:text-[2.75rem] block">{{ stat.count }}</span>
              <span class="eyebrow-muted mt-1.5 block">{{ stat.label }}</span>
            </div>
          </a>
        }
      </div>

      <!-- Activity + management -->
      <div class="grid xl:grid-cols-[1.6fr_1fr] gap-5">

        <!-- Recent activity -->
        <div class="panel flex flex-col">
          <div class="flex items-center justify-between px-5 sm:px-6 py-4" style="border-bottom: 1px solid var(--color-border);">
            <div class="flex items-center gap-2.5">
              <span class="w-2 h-2 rounded-full" style="background-color: var(--color-accent);"></span>
              <p class="text-sm font-semibold font-display">Recent activity</p>
            </div>
            <span class="text-[11px] font-mono" style="color: var(--color-faint);">Latest sessions</span>
          </div>

          @if (activityFeed().length === 0) {
            <div class="flex flex-col items-center text-center py-16 px-6 gap-3">
              <div class="w-12 h-12 rounded-xl flex items-center justify-center [&>svg]:w-5 [&>svg]:h-5" style="background-color: var(--color-accent-dim); color: var(--color-accent);" [innerHTML]="icons.sessions | safeHtml"></div>
              <div>
                <p class="text-sm font-semibold font-display">Quiet for now</p>
                <p class="text-[13px] mt-1 max-w-xs" style="color: var(--color-muted);">Sessions logged by users across the platform will surface here.</p>
              </div>
            </div>
          } @else {
            <div class="flex-1">
              @for (item of activityFeed(); track item.label + item.time) {
                <div class="flex items-center gap-4 px-5 sm:px-6 py-3.5" style="border-bottom: 1px solid var(--color-border);">
                  <div class="w-9 h-9 rounded-lg flex-shrink-0 flex items-center justify-center [&>svg]:w-4 [&>svg]:h-4"
                    [style.background-color]="item.live ? 'var(--color-accent-dim)' : 'var(--color-elevated)'"
                    [style.color]="item.live ? 'var(--color-accent)' : 'var(--color-muted)'" [innerHTML]="icons.sessions | safeHtml"></div>
                  <div class="flex-1 min-w-0">
                    <p class="text-[14px] font-medium leading-snug truncate">{{ item.label }}</p>
                    <p class="text-[12px] font-mono mt-0.5" style="color: var(--color-muted);">{{ item.sub }}</p>
                  </div>
                  @if (item.live) {
                    <span class="text-[10px] font-mono uppercase tracking-wider px-2 py-1 rounded-full" style="background-color: var(--color-accent-dim); color: var(--color-accent);">Live</span>
                  } @else {
                    <span class="text-[11px] font-mono flex-shrink-0" style="color: var(--color-faint);">{{ item.time }}</span>
                  }
                </div>
              }
            </div>
            <div class="px-5 sm:px-6 py-3.5">
              <a routerLink="/sessions" class="text-[12px] font-medium transition-colors hover:underline" style="color: var(--color-accent);">View all sessions →</a>
            </div>
          }
        </div>

        <!-- Management -->
        <div class="panel">
          <div class="px-5 py-4" style="border-bottom: 1px solid var(--color-border);">
            <p class="text-sm font-semibold font-display">Manage</p>
          </div>
          <div class="p-2.5">
            @for (action of quickActions; track action.label) {
              <a [routerLink]="action.route" class="group flex items-center gap-3.5 px-3 py-3 rounded-lg transition-colors hover:bg-[var(--color-card-hover)]">
                <div class="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 [&>svg]:w-4 [&>svg]:h-4"
                  [style.background-color]="action.color + '18'" [style.color]="action.color" [innerHTML]="action.icon | safeHtml"></div>
                <div class="flex-1 min-w-0">
                  <p class="text-[13.5px] font-medium">{{ action.label }}</p>
                  <p class="text-[12px]" style="color: var(--color-muted);">{{ action.desc }}</p>
                </div>
                <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full opacity-0 group-hover:opacity-60 group-hover:translate-x-0.5 transition-all" style="color: var(--color-muted);" [innerHTML]="icons.chevronRight | safeHtml"></span>
              </a>
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class AdminDashboardPage implements OnInit {
  private readonly exerciseService = inject(ExerciseService);
  private readonly routineService  = inject(RoutineService);
  private readonly userService     = inject(UserService);
  private readonly sessionService  = inject(SessionService);

  protected readonly icons    = ICONS;
  protected readonly stats    = signal<PlatformStat[]>([]);
  protected readonly activityFeed = signal<ActivityItem[]>([]);

  protected readonly today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  protected readonly quickActions = [
    { label: 'New exercise', desc: 'Add to the catalog',   route: '/exercises/new', color: '#3DB8FF', icon: ICONS.exercises },
    { label: 'New routine',  desc: 'Build a default program', route: '/routines/new', color: '#B794F4', icon: ICONS.routines  },
    { label: 'Add user',     desc: 'Register a member',     route: '/users/new',     color: '#2DA44E', icon: ICONS.users     },
    { label: 'Assignments',  desc: 'Assign routines to users', route: '/assignments', color: '#F0B429', icon: ICONS.assignments },
  ];

  ngOnInit() {
    forkJoin({
      exercises: this.exerciseService.getAll({ limit: 1 }).pipe(catchError(() => of(null))),
      routines:  this.routineService.getAll({ limit: 1 }).pipe(catchError(() => of(null))),
      users:     this.userService.getAll({ limit: 1 }).pipe(catchError(() => of(null))),
      sessions:  this.sessionService.getAll({ limit: 8 }).pipe(catchError(() => of(null))),
    }).subscribe({
      next: (result) => {
        this.stats.set([
          { label: 'Exercises', count: result.exercises?.meta?.totalCount ?? 0, icon: ICONS.exercises, link: '/exercises', color: '#3DB8FF' },
          { label: 'Routines',  count: result.routines?.meta?.totalCount ?? 0,  icon: ICONS.routines,  link: '/routines',  color: '#B794F4' },
          { label: 'Users',     count: result.users?.meta?.totalCount ?? 0,     icon: ICONS.users,     link: '/users',     color: '#2DA44E' },
          { label: 'Sessions',  count: result.sessions?.meta?.totalCount ?? 0,  icon: ICONS.sessions,  link: '/sessions',  color: '#F0B429' },
        ]);
        const sessions: WorkoutSession[] = result.sessions?.data ?? [];
        this.activityFeed.set(sessions.map(s => ({
          label: s.observations || 'Workout session logged',
          sub:   `Session #${s.id} · User #${s.userId}`,
          time:  s.startTime ? new Date(s.startTime).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—',
          live:  s.status === 'in_progress',
        })));
      },
    });
  }
}
