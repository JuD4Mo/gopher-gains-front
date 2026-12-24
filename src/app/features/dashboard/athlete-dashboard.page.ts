import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ExerciseSetService } from '../../services/exercise-set.service';
import { RoutineExerciseService } from '../../services/routine-exercise.service';
import { RoutineService } from '../../services/routine.service';
import { SessionService } from '../../services/session.service';
import type { ExerciseSet } from '../../models/exercise-set.model';
import type { Routine } from '../../models/routine.model';
import type { WorkoutSession } from '../../models/session.model';
import { EmptyComponent, ErrorComponent, FigureComponent, LoadingComponent, PageHeadComponent, PlateComponent } from '../../shared/components/ui';
import { dayNum, minutesOf, monthYear, number } from '../../shared/format';
import { volume } from '../../shared/unit';
import { TPipe, locale, plural } from '../../core/i18n/i18n';

@Component({
  selector: 'app-athlete-dashboard',
  imports: [TPipe, RouterLink, PageHeadComponent, FigureComponent, PlateComponent, EmptyComponent, ErrorComponent, LoadingComponent],
  template: `
    <div class="sheet">
      <app-page-head [title]="greeting" [strip]="true" art="peaks" [note]="today" />
      @if (loading()) { <app-loading /> }
      @else {
        @if (failed()) { <app-error message="Some of your training could not be loaded. Check that the API is running." /> }
        <section class="next on-field green noisy">
          <app-plate art="moth" />
          @if (open(); as s) {
            <p class="note">{{ 'Still open, started {date}' | t: { date: monthYear(s.startTime) ? dayNum(s.startTime) + ' ' + monthYear(s.startTime) : '' } }}</p>
            <h2 class="shout">{{ s.observations || ('Workout session' | t) }}</h2>
            <div class="acts"><a [routerLink]="['/sessions', s.id]" class="btn big">{{ 'Continue session' | t }}</a></div>
          } @else if (first(); as r) {
            <p class="note">{{ 'From your routines. {days} a week, {moves}.' | t: { days: plural(r.frequency, '{n} day', '{n} days'), moves: plural(moves(), '{n} exercise', '{n} exercises') } }}</p>
            <h2 class="shout">{{ r.name }}</h2>
            <div class="acts"><a routerLink="/sessions/new" [queryParams]="{ routine: r.id }" class="btn big">{{ 'Begin session' | t }}</a><a [routerLink]="['/routines', r.id]" class="link">{{ 'See the routine' | t }}</a></div>
          } @else {
            <p class="note">{{ 'No routines yet.' | t }}</p>
            <h2 class="shout">{{ 'Write your first routine' | t }}</h2>
            <div class="acts"><a routerLink="/routines/new" class="btn big">{{ 'Create routine' | t }}</a><a routerLink="/sessions/new" class="link">{{ 'Start without one' | t }}</a></div>
          }
        </section>

        <div class="figs">
          <app-figure label="Total volume" [value]="num(volume())" unit="kg" />
          <app-figure label="Weeks in a row" [value]="streak()" />
          <app-figure label="Sessions finished" [value]="finished() + '/' + sessions().length" />
          <app-figure label="Exercises trained" [value]="trained()" />
        </div>

        <section class="split">
          <div>
            <div class="between"><h2 class="shout h2">{{ 'Last sessions' | t }}</h2><a routerLink="/sessions" class="link">{{ 'All sessions' | t }}</a></div>
            @if (sessions().length === 0) { <app-empty title="Side A is blank" message="Log a session and it shows up here." art="bell" /> }
            @else {
              <div class="tracks">
                @for (s of sessions().slice(0, 6); track s.id) {
                  <a class="track" [routerLink]="['/sessions', s.id]">
                    <span class="no">{{ dayNum(s.startTime) }}</span>
                    <span class="ttl name">{{ s.observations || ('Workout session' | t) }}</span>
                    <span class="dots"></span>
                    @if (s.status === 'in_progress') { <span class="live">{{ 'Open' | t }}</span> }
                    @else if (mins(s.startTime, s.endTime); as m) { <span class="val">{{ m }} min</span> }
                    <span class="sub">{{ monthYear(s.startTime) }}</span>
                  </a>
                }
              </div>
            }
          </div>
          <div>
            <div class="between"><h2 class="shout h2">{{ 'Routines' | t }}</h2><a routerLink="/routines" class="link">{{ 'All routines' | t }}</a></div>
            <div class="tracks">
              @for (r of routines().slice(0, 6); track r.id) {
                <a class="track" [routerLink]="['/routines', r.id]"><span class="ttl name">{{ r.name }}</span><span class="dots"></span><span class="val">{{ '{n}/wk' | t: { n: r.frequency } }}</span></a>
              } @empty { <p class="note" style="padding: 16px 0">{{ 'Nothing here yet.' | t }}</p> }
            </div>
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    .next { position: relative; isolation: isolate; overflow: hidden; background: var(--field); color: var(--on-field); padding: clamp(22px, 3vw, 46px); margin: 0 calc(var(--gut) * -1) clamp(30px, 4vw, 60px) 0; display: grid; gap: 18px; }
    .next .plate { position: absolute; z-index: -1; width: min(520px, 70%); right: 2%; top: 50%; translate: 0 -50%; rotate: 8deg; background: #F0EFE7; }
    .next { --noise: .22; }
    .next h2 { font-size: clamp(52px, 9.4vw, 160px); max-width: 11ch; }
    @media (max-width: 860px) { .next .plate { opacity: .16; } }
  `,
})
export class AthleteDashboardPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly routineService = inject(RoutineService);
  private readonly routineExerciseService = inject(RoutineExerciseService);
  private readonly sessionService = inject(SessionService);
  private readonly setService = inject(ExerciseSetService);

  protected readonly dayNum = dayNum;
  protected readonly monthYear = monthYear;
  protected readonly mins = minutesOf;
  protected readonly num = number;
  protected readonly plural = plural;
  protected readonly greeting = new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 18 ? 'Afternoon' : 'Evening';
  protected readonly today = new Date().toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric' });

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly sessions = signal<WorkoutSession[]>([]);
  protected readonly routines = signal<Routine[]>([]);
  private readonly sets = signal<ExerciseSet[]>([]);
  protected readonly moves = signal(0);

  protected readonly open = computed(() => this.sessions().find((s) => s.status === 'in_progress'));
  protected readonly first = computed(() => this.routines()[0]);
  protected readonly finished = computed(() => this.sessions().filter((s) => s.status === 'finished').length);
  protected readonly volume = computed(() => volume(this.sets()));
  protected readonly trained = computed(() => new Set(this.sets().map((s) => s.exerciseId)).size);

  /** Consecutive weeks, counting back from this week (or the last one), with at least one session. */
  protected readonly streak = computed(() => {
    const weeks = new Set(this.sessions().map((s) => week(new Date(s.startTime))));
    let w = week(new Date());
    if (!weeks.has(w)) w -= 1;
    let n = 0;
    while (weeks.has(w)) { n += 1; w -= 1; }
    return n;
  });

  ngOnInit() {
    const userId = this.auth.me()?.id;
    forkJoin({
      sessions: this.sessionService.getAll({ userId, limit: 1000 }).pipe(catchError(() => of(null))),
      routines: this.routineService.getAll({ limit: 20 }).pipe(catchError(() => of(null))),
      sets: this.setService.getAll({ userId, limit: 10000 }).pipe(catchError(() => of(null))),
    }).subscribe((r) => {
      this.sessions.set(r.sessions?.data ?? []);
      this.routines.set(r.routines?.data ?? []);
      this.sets.set(r.sets?.data ?? []);
      this.failed.set(!r.sessions || !r.routines || !r.sets);
      this.loading.set(false);
      const routine = this.first();
      if (routine) {
        this.routineExerciseService.getByRoutine(routine.id).pipe(catchError(() => of(null)))
          .subscribe((res) => this.moves.set(res?.data?.length ?? 0));
      }
    });
  }
}

function week(d: Date): number {
  return Math.floor((Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) + 3) / 7);
}
