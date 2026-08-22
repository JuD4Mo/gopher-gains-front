import { Component, inject, signal, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ExerciseService } from '../../services/exercise.service';
import { RoutineService } from '../../services/routine.service';
import { UserService } from '../../services/user.service';
import { SessionService } from '../../services/session.service';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { MetricComponent } from '../../shared/components/metric.component';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';
import { catchError, of, forkJoin } from 'rxjs';
import type { WorkoutSession } from '../../models/session.model';

interface ActivityItem {
  label: string;
  time: string;
  live: boolean;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [RouterLink, SectionHeadingComponent, MetricComponent, SafeHtmlPipe],
  template: `
    <div class="page animate-fade-in">
      <app-section-heading eyebrow="ADMIN / SYSTEM OVERVIEW" title="Keep the gains moving." action="Settings" (actionClick)="go('/assignments')" />

      <div class="metrics">
        <app-metric label="Active members" [value]="users()" note="Registered members" [accent]="true" />
        <app-metric label="Sessions this week" [value]="sessionsWeek()" note="Across all members" />
        <app-metric label="Exercise library" [value]="exercises()" note="In the catalog" />
        <app-metric label="System status" value="Operational" note="All systems normal" />
      </div>

      <div class="admin-grid">
        <div class="panel">
          <div class="panel-head">
            <div>
              <p class="eyebrow">RECENT ACTIVITY</p>
              <h2>What is happening</h2>
            </div>
            <a [routerLink]="'/sessions'" class="icon-button" aria-label="All sessions">
              <span class="w-[18px] h-[18px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.more | safeHtml" aria-hidden="true"></span>
            </a>
          </div>

          @if (activityFeed().length === 0) {
            <p class="text-[13px] py-10 text-center" style="color: var(--color-muted);">No sessions logged yet.</p>
          } @else {
            @for (item of activityFeed(); track item.label + item.time) {
              <div class="activity-row">
                <span class="activity-icon" [class.red]="item.live">
                  <span class="w-[15px] h-[15px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="(item.live ? icons.trophy : icons.check) | safeHtml" aria-hidden="true"></span>
                </span>
                <span><b>{{ item.label }}</b><small>{{ item.time }}</small></span>
                <span class="w-4 h-4 flex-shrink-0 [&>svg]:w-full [&>svg]:h-full" style="color: var(--color-muted);" [innerHTML]="icons.chevronRight | safeHtml" aria-hidden="true"></span>
              </div>
            }
          }
        </div>

        <div class="panel system-panel">
          <span class="w-[25px] h-[25px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.shieldCheck | safeHtml" aria-hidden="true"></span>
          <p class="eyebrow">SYSTEM STATUS</p>
          <h2>Everything is<br />running smoothly.</h2>
          <span class="status"><i></i> Operational</span>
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
  private readonly router          = inject(Router);

  protected readonly icons = ICONS;
  protected readonly users        = signal(0);
  protected readonly exercises    = signal(0);
  protected readonly routines     = signal(0);
  protected readonly sessionsWeek = signal(0);
  protected readonly activityFeed = signal<ActivityItem[]>([]);

  protected readonly recentSessions = signal<WorkoutSession[]>([]);

  protected go(url: string): void { this.router.navigateByUrl(url); }

  ngOnInit() {
    forkJoin({
      sessions:  this.sessionService.getAll({ limit: 100 }).pipe(catchError(() => of(null))),
      users:     this.userService.getAll({ limit: 1 }).pipe(catchError(() => of(null))),
      exercises: this.exerciseService.getAll({ limit: 1 }).pipe(catchError(() => of(null))),
      routines:  this.routineService.getAll({ limit: 1 }).pipe(catchError(() => of(null))),
    }).subscribe({
      next: (result) => {
        const sessions: WorkoutSession[] = result.sessions?.data ?? [];
        this.recentSessions.set(sessions);
        this.users.set(result.users?.meta?.totalCount ?? 0);
        this.exercises.set(result.exercises?.meta?.totalCount ?? 0);
        this.routines.set(result.routines?.meta?.totalCount ?? 0);
        this.sessionsWeek.set(sessions.filter(s => this.isThisWeek(s.startTime)).length);
        this.buildActivity(sessions);
      },
    });
  }

  private isThisWeek(value: string): boolean {
    const d = new Date(value);
    if (isNaN(d.getTime())) return false;
    const now = new Date();
    const idx = now.getDay() === 0 ? 6 : now.getDay() - 1;
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - idx);
    start.setHours(0, 0, 0, 0);
    return d >= start && d <= now;
  }

  private buildActivity(sessions: WorkoutSession[]): void {
    const feed: ActivityItem[] = [];
    for (const s of sessions) {
      if (!s.startTime) continue;
      const d = new Date(s.startTime);
      if (isNaN(d.getTime())) continue;
      const mins = Math.max(1, Math.round((Date.now() - d.getTime()) / 60000));
      const time = mins < 60 ? `${mins} minutes ago` : `${Math.round(mins / 60)} hours ago`;
      feed.push({
        label: `${s.observations || 'Workout session'} ${s.status === 'finished' ? 'completed' : 'started'}`,
        time,
        live: s.status === 'in_progress',
      });
    }
    this.activityFeed.set(feed.slice(0, 6));
  }
}