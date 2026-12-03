import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ExerciseService } from '../../services/exercise.service';
import { RoutineExerciseService } from '../../services/routine-exercise.service';
import { SessionService } from '../../services/session.service';
import { UserService } from '../../services/user.service';
import type { Routine } from '../../models/routine.model';
import type { User } from '../../models/user.model';
import { ErrorComponent, PlateComponent } from '../../shared/components/ui';
import { apiMessage } from '../../shared/format';
import { ToastService } from '../../shared/services/toast.service';
import type { RoutineExerciseFromState } from './session-detail.page';
import { RoutineSelectionModalComponent } from './routine-selection-modal.component';

@Component({
  selector: 'app-session-form',
  imports: [RouterLink, FormsModule, ErrorComponent, PlateComponent, RoutineSelectionModalComponent],
  template: `
    <div class="sheet page">
      <app-plate art="hexes" />
      <a routerLink="/sessions" class="back">Back to sessions</a>
      <h1 class="sr">New session</h1>
      <form (ngSubmit)="onSubmit()">
        <app-error [message]="error()" />
        <div class="say shout">
          <span>Today</span>
          @if (auth.isAdmin()) { <label><span class="sr">Who is training</span>
            <select class="in" [(ngModel)]="userId" name="user">
              <option [ngValue]="0" disabled>who?</option>
              @for (u of users(); track u.id) { <option [ngValue]="u.id">{{ u.name }} {{ u.lastName }} ({{ u.email }})</option> }
            </select></label>
          <span>trains</span> }
          @else { <span>I train</span> }
          <button type="button" class="in pickr" (click)="openRoutines()">{{ routine()?.name ?? 'no routine' }}</button>
        </div>
        @if (moves().length > 0) { <p class="note">{{ moves().length }} {{ moves().length === 1 ? 'exercise' : 'exercises' }}: {{ list() }}.</p> }
        @else { <p class="note">Choosing a routine is optional. It puts its exercises first while you log.</p> }
        <label class="fld"><span>Notes, optional. They become the session's name.</span><textarea class="in" rows="2" [(ngModel)]="observations" name="obs"></textarea></label>
        <div class="acts"><button class="btn big" [disabled]="submitting()">{{ submitting() ? 'Starting' : 'Start session' }}</button><a routerLink="/sessions" class="link">Cancel</a></div>
      </form>
    </div>
    <app-routine-selection-modal [userId]="userId()" (routineSelected)="onRoutine($event)" />
  `,
  styles: `
    .page { position: relative; isolation: isolate; overflow: clip; min-height: calc(100dvh - 64px); }
    .page .plate { position: absolute; z-index: -1; right: -4%; top: 6%; width: min(52vw, 700px); opacity: .25; }
    form { display: grid; gap: 28px; max-width: 1050px; padding-top: clamp(26px, 4vw, 60px); }
    .say { font-size: clamp(50px, 8.8vw, 138px); gap: .04em; }
    .pickr { display: block; text-align: left; overflow: hidden; white-space: nowrap; }
    .pickr::after { content: ''; }
  `,
})
export class SessionFormPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly sessionService = inject(SessionService);
  private readonly routineExerciseService = inject(RoutineExerciseService);
  private readonly exerciseService = inject(ExerciseService);
  private readonly userService = inject(UserService);
  private readonly toast = inject(ToastService);
  private readonly modal = viewChild.required(RoutineSelectionModalComponent);

  protected readonly users = signal<User[]>([]);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly routine = signal<Routine | null>(null);
  protected readonly moves = signal<RoutineExerciseFromState[]>([]);
  protected readonly userId = signal(0);
  protected readonly observations = signal('');

  protected list(): string { return this.moves().map((m) => m.exerciseName).join(', '); }

  ngOnInit() {
    this.userId.set(this.auth.me()?.id ?? 0);
    if (!this.auth.isAdmin()) return;
    this.userService.getAll({ limit: 100 }).subscribe({
      next: (res) => this.users.set(res.data),
      error: (err) => this.error.set(apiMessage(err)),
    });
  }

  protected openRoutines() { this.modal().open(); }

  protected onRoutine(routine: Routine) {
    this.routine.set(routine);
    this.moves.set([]);
    forkJoin({ moves: this.routineExerciseService.getByRoutine(routine.id), all: this.exerciseService.getAll({ limit: 1000 }) }).subscribe({
      next: ({ moves, all }) => {
        if (this.routine()?.id !== routine.id) return;
        const byId = new Map(all.data.map((e) => [e.id, e]));
        this.moves.set(moves.data.map((m) => ({
          routineId: m.routineId, exerciseId: m.exerciseId, stepNumber: m.stepNumber,
          exerciseName: byId.get(m.exerciseId)?.name ?? `Exercise ${m.exerciseId}`,
          muscleGroup: byId.get(m.exerciseId)?.muscleGroup ?? '',
        })).sort((a, b) => a.stepNumber - b.stepNumber));
      },
      error: (err) => this.error.set(apiMessage(err)),
    });
  }

  protected onSubmit() {
    if (this.auth.isAdmin() && !this.userId()) { this.error.set('Choose who is training.'); return; }
    this.submitting.set(true); this.error.set(null);
    this.sessionService.create({ userId: this.auth.isAdmin() ? this.userId() : undefined, observations: this.observations() || undefined }).subscribe({
      next: (res) => {
        this.toast.show('Session started');
        this.router.navigate(['/sessions', res.data.id], this.moves().length ? { state: { routineExercises: this.moves() } } : {});
      },
      error: (err) => { this.error.set(apiMessage(err)); this.submitting.set(false); },
    });
  }
}
