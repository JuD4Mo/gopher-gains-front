import { Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';
import type { Exercise } from '../../models/exercise.model';
import type { RoutineExerciseFromState } from './session-detail.page';

@Component({
  selector: 'app-exercise-selector-form',
  standalone: true,
  imports: [FormsModule, ErrorMessageComponent, SafeHtmlPipe],
  template: `
    <div class="exercise-selector-form" style="border-bottom: 1px solid var(--color-border); background: var(--color-surface); padding: 24px;">
      <app-error-message [message]="error()" />

      <div class="form-section">
        <p class="field-label">Exercise</p>
        @if (routineExercises().length > 0) {
          <p class="routine-hint">From routine (ordered by step):</p>
        }
        <div class="exercise-grid">
          @for (ex of exercises(); track ex.id) {
            <button
              type="button"
              (click)="onExerciseClick(ex)"
              [class.selected]="selectedExerciseId() === ex.id"
              class="exercise-option"
              [style.border-color]="selectedExerciseId() === ex.id ? 'var(--color-accent)' : 'var(--color-border)'"
            >
              <span class="exercise-option-name">{{ ex.name }}</span>
              @if (ex.muscleGroup) {
                <span class="exercise-option-muscle">{{ muscleLabel(ex.muscleGroup) }}</span>
              }
              @if (routineExercises().some((re) => re.exerciseId === ex.id)) {
                <span class="exercise-option-step">Step {{ routineExercises().find((re) => re.exerciseId === ex.id)?.stepNumber }}</span>
              }
            </button>
          }
        </div>
      </div>

      @if (selectedExerciseId()) {
        <div class="form-section">
          <div class="input-row">
            <div class="input-group">
              <label class="field-label">Weight (kg)</label>
              <input type="number" [(ngModel)]="weight" step="0.5" placeholder="0" class="input input-num font-mono" />
            </div>
            <div class="input-group">
              <label class="field-label">Reps</label>
              <input type="number" [(ngModel)]="repetitions" placeholder="0" class="input input-num font-mono" />
            </div>
            <div class="input-group">
              <label class="field-label">RIR</label>
              <input type="number" [(ngModel)]="rir" min="0" max="10" placeholder="3" class="input input-num font-mono" />
            </div>
          </div>
        </div>

        <div class="form-actions">
          <button type="button" class="btn-primary" (click)="onSubmit()">
            <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.plus | safeHtml" aria-hidden="true"></span>
            Add set
          </button>
          <button type="button" class="btn-ghost" (click)="cancel.emit()">Cancel</button>
        </div>
      }
    </div>
  `,
})
export class ExerciseSelectorFormComponent {
  protected readonly icons = ICONS;

  readonly exercises = input.required<Exercise[]>();
  readonly routineExercises = input.required<RoutineExerciseFromState[]>();
  readonly error = input<string | null>(null);

  readonly exerciseSelected = output<Exercise>();
  readonly submit = output<{ exerciseId: number; weight: number; repetitions: number; rir: number | null }>();
  readonly cancel = output<void>();

  protected selectedExerciseId = signal<number>(0);
  protected weight = signal(0);
  protected repetitions = signal(0);
  protected rir = signal<number | null>(null);

  protected onExerciseClick(ex: Exercise): void {
    this.exerciseSelected.emit(ex);
    this.selectedExerciseId.set(ex.id);
    this.rir.set(null);
    this.weight.set(0);
    this.repetitions.set(0);
  }

  protected onSubmit(): void {
    if (!this.selectedExerciseId()) return;
    this.submit.emit({
      exerciseId: this.selectedExerciseId(),
      weight: this.weight(),
      repetitions: this.repetitions(),
      rir: this.rir(),
    });
  }

  protected muscleLabel(g: string): string { return g ? g.charAt(0).toUpperCase() + g.slice(1) : '—'; }
}