import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { ExerciseService } from '../../services/exercise.service';
import { RoutineService } from '../../services/routine.service';
import { SessionService } from '../../services/session.service';
import { UserService } from '../../services/user.service';
import type { WorkoutSession } from '../../models/session.model';
import { EmptyComponent, ErrorComponent, FigureComponent, LoadingComponent, PageHeadComponent } from '../../shared/components/ui';
import { ago, pad } from '../../shared/format';
import { TPipe } from '../../core/i18n/i18n';

@Component({
  selector: 'app-admin-dashboard',
  imports: [TPipe, RouterLink, PageHeadComponent, FigureComponent, LoadingComponent, ErrorComponent, EmptyComponent],
  template: `
    <div class="sheet">
      <app-page-head title="Overview" [strip]="true" art="hexes" note="Everything stored in Gopher Gains right now.">
        <a routerLink="/assignments" class="btn">{{ 'Assign routines' | t }}</a>
      </app-page-head>
      @if (loading()) { <app-loading /> }
      @else {
        @if (failed()) { <app-error message="Some figures could not be loaded. Check that the API is running." /> }
        <div class="figs">
          <app-figure label="Sessions this week" [value]="show(sessionsWeek())" />
          <app-figure label="Members" [value]="show(users())" />
          <app-figure label="Exercises" [value]="show(exercises())" />
          <app-figure label="Routines" [value]="show(routines())" />
        </div>
        <section class="split">
          <div>
            <div class="between"><h2 class="shout h2">{{ 'Latest' | t }}</h2><a routerLink="/sessions" class="link">{{ 'All sessions' | t }}</a></div>
            @if (recent().length === 0) { <app-empty title="Silence" message="No sessions logged yet." art="bell" /> }
            @else {
              <div class="tracks">
                @for (s of recent(); track s.id; let i = $index) {
                  <a class="track" [routerLink]="['/sessions', s.id]">
                    <span class="no">{{ pad(i + 1) }}</span>
                    <span class="ttl name">{{ s.observations || ('Workout session' | t) }}</span>
                    <span class="dots"></span>
                    @if (s.status === 'in_progress') { <span class="live">{{ 'Open' | t }}</span> }
                    <span class="sub">{{ ago(s.startTime) }}</span>
                  </a>
                }
              </div>
            }
          </div>
          <div>
            <h2 class="shout h2">{{ 'Add' | t }}</h2>
            <div class="tracks">
              @for (l of links; track l.to) { <a class="track" [routerLink]="l.to"><span class="ttl name">{{ l.label | t }}</span></a> }
            </div>
          </div>
        </section>
      }
    </div>
  `,
})
export class AdminDashboardPage implements OnInit {
  private readonly exerciseService = inject(ExerciseService);
  private readonly routineService = inject(RoutineService);
  private readonly userService = inject(UserService);
  private readonly sessionService = inject(SessionService);

  protected readonly pad = pad;
  protected readonly ago = ago;
  protected readonly links = [
    { label: 'Member', to: '/users/new' }, { label: 'Exercise', to: '/exercises/new' },
    { label: 'Routine', to: '/routines/new' }, { label: 'Session', to: '/sessions/new' },
  ];
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly users = signal<number | null>(null);
  protected readonly exercises = signal<number | null>(null);
  protected readonly routines = signal<number | null>(null);
  private readonly sessions = signal<WorkoutSession[] | null>(null);
  protected readonly recent = computed(() => (this.sessions() ?? []).slice(0, 8));
  protected readonly sessionsWeek = computed(() => {
    const list = this.sessions();
    if (!list) return null;
    const now = new Date();
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    return list.filter((s) => { const d = new Date(s.startTime); return d >= monday && d <= now; }).length;
  });

  protected show(n: number | null): string { return n === null ? '?' : String(n); }

  ngOnInit() {
    forkJoin({
      sessions: this.sessionService.getAll({ limit: 100 }).pipe(catchError(() => of(null))),
      users: this.userService.getAll({ limit: 1 }).pipe(catchError(() => of(null))),
      exercises: this.exerciseService.getAll({ limit: 1 }).pipe(catchError(() => of(null))),
      routines: this.routineService.getAll({ limit: 1 }).pipe(catchError(() => of(null))),
    }).subscribe((r) => {
      this.sessions.set(r.sessions?.data ?? null);
      this.users.set(r.users?.meta?.totalCount ?? null);
      this.exercises.set(r.exercises?.meta?.totalCount ?? null);
      this.routines.set(r.routines?.meta?.totalCount ?? null);
      this.failed.set(!r.sessions || !r.users || !r.exercises || !r.routines);
      this.loading.set(false);
    });
  }
}
