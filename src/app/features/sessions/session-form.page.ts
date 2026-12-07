import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ExerciseService } from '../../services/exercise.service';
import { RoutineExerciseService } from '../../services/routine-exercise.service';
import { RoutineService } from '../../services/routine.service';
import { SessionService } from '../../services/session.service';
import { UserRoutineService } from '../../services/user-routine.service';
import { UserService } from '../../services/user.service';
import type { Exercise } from '../../models/exercise.model';
import type { RoutineExercise } from '../../models/routine-exercise.model';
import type { Routine } from '../../models/routine.model';
import type { User } from '../../models/user.model';
import { ErrorComponent, FindComponent, LoadingComponent, SleeveComponent } from '../../shared/components/ui';
import { apiMessage } from '../../shared/format';
import { ToastService } from '../../shared/services/toast.service';
import { TPipe } from '../../core/i18n/i18n';

@Component({
  selector: 'app-session-form',
  imports: [TPipe, RouterLink, FormsModule, ErrorComponent, FindComponent, LoadingComponent, SleeveComponent],
  template: `
    <div class="sheet page">
      <a routerLink="/sessions" class="back">{{ 'Back to sessions' | t }}</a>
      <h1 class="shout">{{ 'Pick a routine' | t }}</h1>
      <form (ngSubmit)="onSubmit()">
        @if (auth.isAdmin()) {
          <label class="fld"><span>{{ 'Who is training' | t }}</span>
            <select class="in" [(ngModel)]="userId" name="user">
              @for (u of users(); track u.id) { <option [ngValue]="u.id">{{ u.name }} {{ u.lastName }} ({{ u.email }})</option> }
            </select></label>
        }
        @if (loading()) { <app-loading /> }
        @else {
          @if (routines().length > 8) { <app-find [query]="query()" placeholder="Search routines" (queryChange)="query.set($event)" /> }
          <div class="rows" role="group" [attr.aria-label]="'Routine' | t">
            @for (r of visible(); track r.id) {
              <button type="button" class="rline" [class.on]="picked() === r.id" [attr.aria-pressed]="picked() === r.id" (click)="pick(r.id)">
                <app-sleeve [seed]="r.id" [bare]="true" />
                <span class="what"><span class="name">{{ r.name }}</span><span class="note">{{ r.description }}</span></span>
                <b class="side">{{ picked() === r.id ? ('Chosen' | t) : ('{n} / week' | t: { n: r.frequency }) }}</b>
              </button>
              @if (picked() === r.id) {
                <div class="inside">
                  @if (moves(); as list) {
                    @if (list.length) { <ol>@for (m of list; track m.exerciseId) { <li>{{ name(m.exerciseId) }}</li> }</ol> }
                    @else { <p class="note">{{ 'This routine has no exercises yet.' | t }} <a [routerLink]="['/routines', r.id]" class="link">{{ 'Add some' | t }}</a> {{ 'or choose them as you go.' | t }}</p> }
                  } @else if (!error()) { <p class="note">{{ 'Loading its exercises.' | t }}</p> }
                </div>
              }
            } @empty { @if (query()) { <p class="note none">{{ 'No routines found.' | t }}</p> } }
            <button type="button" class="rline plain" [class.on]="picked() === 0" [attr.aria-pressed]="picked() === 0" (click)="pick(0)">
              <span class="what"><span class="name">{{ 'No routine' | t }}</span><span class="note">{{ 'Choose the exercises as you go.' | t }}</span></span>
              @if (picked() === 0) { <b class="side">{{ 'Chosen' | t }}</b> }
            </button>
          </div>
          <label class="fld"><span>{{ 'Session name, optional' | t }}</span><input class="in" [(ngModel)]="observations" name="obs" [placeholder]="routine()?.name ?? ('Workout session' | t)" /></label>
        }
        <app-error [message]="error()" />
        <div class="acts"><button class="btn big" [disabled]="submitting() || loading() || picked() === null">{{ (submitting() ? 'Starting' : 'Start session') | t }}</button><a routerLink="/sessions" class="link">{{ 'Cancel' | t }}</a>
          @if (!loading() && picked() === null) { <span class="note">{{ 'Pick a routine to start.' | t }}</span> }</div>
      </form>
    </div>
  `,
  styles: `
    .page { min-height: calc(100dvh - 64px); }
    h1 { font-size: clamp(50px, 8.8vw, 130px); padding-top: 22px; margin-left: -.03em; }
    form { display: grid; gap: 28px; max-width: 1050px; padding-top: 26px; }
    .rline.on, .rline.on:hover { background: var(--field); color: var(--on-field); padding-left: 14px; padding-right: 14px; }
    .rline.on .note { color: var(--on-field-soft); }
    .rline.plain { grid-template-columns: minmax(0, 1fr) auto; }
    .inside { padding: 16px 14px 20px; border-bottom: 1px solid var(--hair); }
    .inside ol { list-style: decimal; padding-left: 1.6em; columns: 2; column-gap: 40px; }
    .inside li { padding: 3px 0; break-inside: avoid; }
    .none { padding: 18px 0; }
    @media (max-width: 620px) { .inside ol { columns: 1; } .rline.plain { grid-template-columns: minmax(0, 1fr); } .rline.plain .side { grid-column: 1; } }
  `,
})
export class SessionFormPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly sessionService = inject(SessionService);
  private readonly routineService = inject(RoutineService);
  private readonly routineExerciseService = inject(RoutineExerciseService);
  private readonly userRoutineService = inject(UserRoutineService);
  private readonly exerciseService = inject(ExerciseService);
  private readonly userService = inject(UserService);
  private readonly toast = inject(ToastService);

  protected readonly users = signal<User[]>([]);
  protected readonly routines = signal<Routine[]>([]);
  private readonly exercises = signal<Map<number, Exercise>>(new Map());
  protected readonly loading = signal(true);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly query = signal('');
  /** null: nothing chosen yet. 0: train without a routine. */
  protected readonly picked = signal<number | null>(null);
  protected readonly moves = signal<RoutineExercise[] | null>(null);
  protected readonly userId = signal(0);
  protected readonly observations = signal('');

  protected readonly routine = computed(() => this.routines().find((r) => r.id === this.picked()));
  protected readonly visible = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.routines().filter((r) => !q || r.name.toLowerCase().includes(q));
  });

  ngOnInit() {
    this.userId.set(this.auth.me()?.id ?? 0);
    const wanted = Number(this.route.snapshot.queryParamMap.get('routine'));
    this.routineService.getAll({ limit: 1000 }).subscribe({
      next: (res) => {
        this.routines.set(res.data);
        this.loading.set(false);
        if (res.data.some((r) => r.id === wanted)) this.pick(wanted);
        else if (res.data.length === 0) this.pick(0);
      },
      error: (err) => { this.error.set(apiMessage(err)); this.loading.set(false); },
    });
    this.exerciseService.getAll({ limit: 5000 }).pipe(catchError(() => of(null)))
      .subscribe((res) => this.exercises.set(new Map((res?.data ?? []).map((e) => [e.id, e]))));
    if (!this.auth.isAdmin()) return;
    this.userService.getAll({ limit: 100 }).subscribe({
      next: (res) => this.users.set(res.data),
      error: (err) => this.error.set(apiMessage(err)),
    });
  }

  protected name(id: number): string { return this.exercises().get(id)?.name ?? `Exercise ${id}`; }

  protected pick(id: number) {
    if (this.picked() === id) return;
    this.picked.set(id); this.moves.set(null); this.error.set(null);
    if (!id) return;
    this.routineExerciseService.getByRoutine(id).subscribe({
      next: (res) => { if (this.picked() === id) this.moves.set([...(res.data ?? [])].sort((a, b) => a.stepNumber - b.stepNumber)); },
      error: (err) => { if (this.picked() === id) this.error.set(apiMessage(err)); },
    });
  }

  /** Training someone else: they need the routine assigned, or they could not see it. */
  private share(routineId: number) {
    const userId = this.userId();
    if (!routineId || !this.auth.isAdmin() || userId === this.auth.me()?.id) return of(null);
    return this.userRoutineService.getByUser(userId).pipe(
      switchMap((res) => (res.data ?? []).some((x) => x.routineId === routineId) ? of(null)
        : this.userRoutineService.assign({ userId, routineId }).pipe(map(() => null))));
  }

  protected onSubmit() {
    const routineId = this.picked();
    if (routineId === null) return;
    if (this.auth.isAdmin() && !this.userId()) { this.error.set('Choose who is training.'); return; }
    this.submitting.set(true); this.error.set(null);
    this.share(routineId).pipe(switchMap(() => this.sessionService.create({
      userId: this.auth.isAdmin() ? this.userId() : undefined,
      routineId: routineId || undefined,
      observations: this.observations().trim() || this.routine()?.name,
    }))).subscribe({
      next: (res) => { this.toast.show('Session started'); this.router.navigate(['/sessions', res.data.id]); },
      error: (err) => { this.error.set(apiMessage(err)); this.submitting.set(false); },
    });
  }
}
