import { Component, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ExerciseService } from '../../services/exercise.service';
import { RoutineExerciseService } from '../../services/routine-exercise.service';
import { RoutineService } from '../../services/routine.service';
import type { Exercise } from '../../models/exercise.model';
import type { RoutineExercise } from '../../models/routine-exercise.model';
import type { Routine } from '../../models/routine.model';
import { canEditRoutine } from './can-edit';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { EmptyComponent, ErrorComponent, LoadingComponent, SleeveComponent } from '../../shared/components/ui';
import { apiMessage, capital, pad } from '../../shared/format';

@Component({
  selector: 'app-routine-detail',
  imports: [RouterLink, FormsModule, SleeveComponent, LoadingComponent, ErrorComponent, EmptyComponent, ConfirmDialogComponent],
  template: `
    <div class="sheet">
      <a routerLink="/routines" class="back">Back to routines</a>
      @if (loading()) { <app-loading /> }
      @else if (!routine()) { <app-empty title="Not found" [message]="loadError() ?? 'This routine does not exist.'" art="web" /> }
      @else {
        @let r = routine()!;
        <div class="split flip top">
          <div class="cover">
            <app-sleeve [seed]="r.id" [title]="r.name" />
            <p class="desc">{{ r.description }}</p>
            <p class="note">{{ r.frequency }} {{ r.frequency === 1 ? 'day' : 'days' }} a week. {{ r.type === 'default' ? 'Default' : 'Customized' }} routine.</p>
            <div class="acts"><a routerLink="/sessions/new" class="btn">Start workout</a>@if (canEdit()) { <a [routerLink]="['/routines', r.id, 'edit']" class="link">Edit routine</a> }</div>
          </div>
          <div>
            <h1 class="shout ttl1">{{ r.name }}</h1>
            <app-error [message]="error()" />
            <ol class="tracks">
              @for (re of moves(); track re.exerciseId) {
                <li class="track">
                  <span class="num step">{{ re.stepNumber }}</span>
                  <span class="ttl name">{{ byId()[re.exerciseId]?.name ?? 'Exercise ' + re.exerciseId }}</span>
                  <span class="sub">{{ capital(byId()[re.exerciseId]?.muscleGroup ?? '') }}</span>
                  <span class="dots"></span>
                  @if (canEdit()) { <button type="button" class="link bad" (click)="confirmRemove(re)" [attr.aria-label]="'Remove ' + (byId()[re.exerciseId]?.name ?? 'exercise')">Remove</button> }
                </li>
              } @empty { <li class="note" style="padding: 20px 0">No exercises in this routine yet.</li> }
            </ol>
            @if (!canEdit()) {}
            @else if (adding()) {
              <form class="add" (ngSubmit)="add()">
                <label class="fld"><span>Exercise</span>
                  <select class="in" [(ngModel)]="newExercise" name="ex">
                    <option [ngValue]="0" disabled>Choose one</option>
                    @for (ex of free(); track ex.id) { <option [ngValue]="ex.id">{{ ex.name }} ({{ ex.muscleGroup }})</option> }
                  </select></label>
                <label class="fld"><span>Step</span><input class="in" type="number" min="1" [(ngModel)]="newStep" name="step" /></label>
                <div class="acts"><button class="btn" [disabled]="!newExercise() || saving()">Add to routine</button><button type="button" class="link" (click)="adding.set(false)">Cancel</button></div>
              </form>
            } @else { <div class="acts" style="padding-top: 22px"><button type="button" class="btn line" (click)="startAdd()">Add exercise</button></div> }
          </div>
        </div>
      }
    </div>
    <app-confirm-dialog />
  `,
  styles: `
    .top { padding-top: 22px; }
    .cover { display: grid; gap: 14px; position: sticky; top: 90px; }
    .desc { font-size: 19px; }
    .ttl1 { font-size: clamp(54px, 9vw, 150px); margin-left: -.03em; padding-bottom: 26px; }
    .step { font-size: 38px; min-width: 1.5ch; }
    .add { display: grid; grid-template-columns: 1fr 110px; gap: 20px 26px; padding: 26px 0 0; }
    .add .acts { grid-column: 1 / -1; }
    @media (max-width: 900px) { .cover { position: static; max-width: 460px; } }
  `,
})
export class RoutineDetailPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly routineService = inject(RoutineService);
  private readonly routineExerciseService = inject(RoutineExerciseService);
  private readonly exerciseService = inject(ExerciseService);
  private readonly dialog = viewChild.required(ConfirmDialogComponent);

  protected readonly pad = pad;
  protected readonly capital = capital;
  protected readonly routine = signal<Routine | null>(null);
  protected readonly canEdit = computed(() => canEditRoutine(this.routine(), this.auth));
  protected readonly moves = signal<RoutineExercise[]>([]);
  private readonly all = signal<Exercise[]>([]);
  protected readonly byId = computed<Record<number, Exercise | undefined>>(() => Object.fromEntries(this.all().map((e) => [e.id, e])));
  protected readonly free = computed(() => {
    const used = new Set(this.moves().map((m) => m.exerciseId));
    return this.all().filter((e) => !used.has(e.id));
  });
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly adding = signal(false);
  protected readonly saving = signal(false);
  protected readonly newExercise = signal(0);
  protected readonly newStep = signal(1);
  private id = 0;

  ngOnInit() {
    this.id = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.id) { this.loading.set(false); return; }
    forkJoin({
      routine: this.routineService.getById(this.id),
      moves: this.routineExerciseService.getByRoutine(this.id).pipe(catchError((e) => { this.error.set(apiMessage(e)); return of(null); })),
      all: this.exerciseService.getAll({ limit: 5000 }).pipe(catchError(() => of(null))),
    }).subscribe({
      next: (r) => {
        this.routine.set(r.routine.data);
        this.moves.set(r.moves?.data ?? []);
        this.all.set(r.all?.data ?? []);
        this.loading.set(false);
      },
      error: (err) => { this.loadError.set(apiMessage(err)); this.loading.set(false); },
    });
  }

  private reload() {
    this.routineExerciseService.getByRoutine(this.id).subscribe({
      next: (res) => this.moves.set(res.data),
      error: (err) => this.error.set(apiMessage(err)),
    });
  }

  protected startAdd() {
    this.error.set(null);
    this.newExercise.set(0);
    this.newStep.set(Math.max(0, ...this.moves().map((m) => m.stepNumber)) + 1);
    this.adding.set(true);
  }

  protected add() {
    if (!this.newExercise()) return;
    this.error.set(null);
    this.saving.set(true);
    this.routineExerciseService.addExercise({ routineId: this.id, exerciseId: this.newExercise(), stepNumber: this.newStep() }).subscribe({
      next: () => { this.saving.set(false); this.adding.set(false); this.reload(); },
      error: (err) => { this.saving.set(false); this.error.set(apiMessage(err)); },
    });
  }

  protected confirmRemove(re: RoutineExercise) {
    this.dialog().open({
      title: 'Remove it?',
      message: `${this.byId()[re.exerciseId]?.name ?? 'This exercise'} leaves the routine. Sets already logged stay.`,
      confirmText: 'Remove',
      onConfirm: () => this.routineExerciseService.remove(this.id, re.exerciseId).subscribe({
        next: () => this.reload(),
        error: (err) => this.error.set(apiMessage(err)),
      }),
    });
  }
}
