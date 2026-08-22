import { Component, inject, signal, viewChild, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { RoutineService } from '../../services/routine.service';
import { RoutineExerciseService } from '../../services/routine-exercise.service';
import { ExerciseService } from '../../services/exercise.service';
import type { Routine } from '../../models/routine.model';
import type { RoutineExercise } from '../../models/routine-exercise.model';
import type { Exercise } from '../../models/exercise.model';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';

@Component({
  selector: 'app-routine-detail',
  standalone: true,
  imports: [RouterLink, FormsModule, LoadingSpinnerComponent, ErrorMessageComponent, ConfirmDialogComponent, SectionHeadingComponent, SafeHtmlPipe],
  template: `
    <div class="page animate-fade-in">
      <a routerLink="/routines" class="back-link mb-4">
        <span [innerHTML]="icons.arrowLeft | safeHtml" aria-hidden="true"></span>
        Back to routines
      </a>

      @if (loading()) { <app-loading-spinner /> }
      @else if (!routine()) { <app-error-message message="Routine not found" /> }
      @else {
        <app-section-heading
          [eyebrow]="routine()!.type + ' PROGRAM · ' + routine()!.frequency + 'X / WEEK'"
          [title]="routine()!.name"
          action="Edit routine"
          (actionClick)="go(['/routines', routine()!.id, 'edit'])"
        />

        <div class="content-grid">
          <div class="panel">
            <div class="panel-head">
              <div>
                <p class="eyebrow">DETAILS</p>
                <h2>About this program</h2>
              </div>
            </div>
            <div class="p-6">
              <p class="text-[13px] leading-relaxed" style="color: var(--color-text);">{{ routine()!.description }}</p>
              <div class="flex items-center gap-5 mt-5">
                <div>
                  <p class="eyebrow-muted mb-1">Frequency</p>
                  <p class="stat-figure text-2xl">{{ routine()!.frequency }}<span class="text-sm font-mono ml-1" style="color: var(--color-muted);">x/week</span></p>
                </div>
                <div>
                  <p class="eyebrow-muted mb-1">Type</p>
                  <em class="tag" [class.red]="routine()!.type === 'customized'">{{ routine()!.type === 'default' ? 'Default' : 'Customized' }}</em>
                </div>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-head">
              <div>
                <p class="eyebrow">PROGRAM</p>
                <h2>Exercises <span class="font-mono text-sm" style="color: var(--color-muted);">({{ exercises().length }})</span></h2>
              </div>
              @if (!showAddForm()) {
                <button class="btn-primary" (click)="showAddForm.set(true)">
                  <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.plus | safeHtml" aria-hidden="true"></span>
                  Add exercise
                </button>
              }
            </div>

            <div class="p-6">
              @if (exercisesError()) { <app-error-message [message]="exercisesError()" /> }

              @if (showAddForm()) {
                <div class="flex flex-wrap items-end gap-2 mb-5 p-4 rounded-none" style="background-color: var(--color-surface); border: 1px solid var(--color-border);">
                  <div class="flex-1 min-w-40">
                    <label class="field-label">Exercise</label>
                    <select [(ngModel)]="newExerciseId" class="input">
                      <option value="0" disabled>Select exercise</option>
                      @for (ex of availableExercises(); track ex.id) { <option [ngValue]="ex.id">{{ ex.name }} ({{ ex.muscleGroup }})</option> }
                    </select>
                  </div>
                  <div class="w-24">
                    <label class="field-label">Step</label>
                    <input type="number" [(ngModel)]="newStepNumber" min="1" class="input font-mono" />
                  </div>
                  <button (click)="addExercise()" class="btn-primary text-xs px-3 py-2">Add</button>
                  <button (click)="showAddForm.set(false)" class="btn-ghost text-xs px-3 py-2">Cancel</button>
                </div>
              }

              @if (exercises().length === 0) {
                <p class="text-[13px] py-8 text-center" style="color: var(--color-muted);">No exercises in this routine yet.</p>
              } @else {
                @for (re of exercises(); track re.exerciseId) {
                  <div class="exercise-row">
                    <span class="check-button" aria-hidden="true">
                      <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.dumbbell | safeHtml"></span>
                    </span>
                    <span class="set-summary font-mono" style="color: var(--color-accent);">{{ pad(re.stepNumber) }}</span>
                    <span><b>{{ exerciseNames()[re.exerciseId] ?? 'Exercise #' + re.exerciseId }}</b><small>{{ muscleLabel(re.exerciseId) }}</small></span>
                    <button class="icon-button" (click)="confirmRemoveExercise(re.exerciseId)" aria-label="Remove exercise">
                      <span class="w-[18px] h-[18px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.trash | safeHtml"></span>
                    </button>
                  </div>
                }
              }
            </div>
          </div>
        </div>
      }
    </div>

    <app-confirm-dialog />
  `,
})
export class RoutineDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly routineService = inject(RoutineService);
  private readonly routineExerciseService = inject(RoutineExerciseService);
  private readonly exerciseService = inject(ExerciseService);

  protected readonly icons = ICONS;
  protected readonly confirmDialog = viewChild(ConfirmDialogComponent);
  protected readonly routine = signal<Routine | null>(null);
  protected readonly exercises = signal<RoutineExercise[]>([]);
  protected readonly availableExercises = signal<Exercise[]>([]);
  protected readonly exerciseNames = signal<Record<number, string>>({});
  protected readonly loading = signal(true);
  protected readonly exercisesError = signal<string | null>(null);
  protected readonly showAddForm = signal(false);
  protected readonly pad = (n: number) => String(n).padStart(2, '0');
  protected newExerciseId = 0;
  protected newStepNumber = 1;
  private routineId = 0;

  protected go(url: unknown[]): void { this.router.navigate(url as string[]); }
  protected muscleLabel(exerciseId: number): string {
    const ex = this.availableExercises().find(e => e.id === exerciseId);
    return ex ? (ex.muscleGroup.charAt(0).toUpperCase() + ex.muscleGroup.slice(1)) : '';
  }

  ngOnInit() {
    this.routineId = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.routineId) return;
    forkJoin({
      routine: this.routineService.getById(this.routineId),
      routineExercises: this.routineExerciseService.getByRoutine(this.routineId).pipe(catchError(() => of(null))),
      allExercises: this.exerciseService.getAll({}).pipe(catchError(() => of(null))),
    }).subscribe({
      next: (result) => {
        this.routine.set(result.routine.data);
        if (result.routineExercises) this.exercises.set(result.routineExercises.data);
        if (result.allExercises) {
          this.availableExercises.set(result.allExercises.data);
          const n: Record<number, string> = {};
          for (const ex of result.allExercises.data) n[ex.id] = ex.name;
          this.exerciseNames.set(n);
        }
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected addExercise() {
    if (!this.newExerciseId) return;
    this.routineExerciseService.addExercise({ routineId: this.routineId, exerciseId: this.newExerciseId, stepNumber: this.newStepNumber }).subscribe({
      next: () => { this.showAddForm.set(false); this.newExerciseId = 0; this.load(); },
      error: (err) => this.exercisesError.set(err.error?.message ?? err.message),
    });
  }

  private load() {
    this.routineExerciseService.getByRoutine(this.routineId).pipe(catchError(() => of(null))).subscribe({
      next: (res) => { if (res) this.exercises.set(res.data); },
    });
  }

  protected confirmRemoveExercise(exerciseId: number) {
    this.confirmDialog()?.open({
      title: 'Remove exercise',
      message: 'Are you sure you want to remove this exercise from the routine?',
      confirmText: 'Remove',
      onConfirm: () => { this.routineExerciseService.remove(this.routineId, exerciseId).subscribe({ next: () => this.load(), error: (err) => this.exercisesError.set(err.error?.message ?? err.message) }); },
    });
  }
}