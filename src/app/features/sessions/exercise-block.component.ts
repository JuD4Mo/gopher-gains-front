import { Component, input, output, computed, signal, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';
import type { ExerciseWithSets } from './session-detail.page';
import type { ExerciseSet } from '../../models/exercise-set.model';

@Component({
  selector: 'app-exercise-block',
  standalone: true,
  imports: [FormsModule, SafeHtmlPipe],
  template: `
    <div class="exercise-block" [class.current]="isCurrentExercise()">
      <header class="exercise-block-header" (click)="toggleExpand.emit()">
        <div class="exercise-block-header-left">
          <span class="exercise-index">{{ index() + 1 }}</span>
          <div class="exercise-info">
            <h2 class="exercise-name">{{ exercise().name }}</h2>
            <span class="exercise-muscle">{{ muscleLabel(exercise().muscleGroup) }}</span>
          </div>
        </div>
        <div class="exercise-block-header-right">
          <span class="exercise-sets-count">{{ exercise().sets.length }} set{{ exercise().sets.length !== 1 ? 's' : '' }}</span>
          <button type="button" class="icon-button collapse-btn" (click)="$event.stopPropagation(); toggleExpand.emit()" [attr.aria-expanded]="expanded()" aria-label="{{ expanded() ? 'Collapse' : 'Expand' }} exercise">
            <span class="w-5 h-5 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons().chevronDown | safeHtml" [style.transform]="expanded() ? 'rotate(180deg)' : 'rotate(0deg)'"></span>
          </button>
          <button type="button" class="icon-button delete-btn" (click)="$event.stopPropagation(); deleteExercise.emit()" aria-label="Delete exercise">
            <span class="w-5 h-5 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons().trash | safeHtml"></span>
          </button>
        </div>
      </header>

      @if (expanded()) {
        <div class="exercise-block-content">
          <div class="set-table-wrapper">
            <table class="set-table">
              <thead>
                <tr>
                  <th scope="col" class="col-set">SET</th>
                  <th scope="col" class="col-weight">WEIGHT</th>
                  <th scope="col" class="col-reps">REPS</th>
                  <th scope="col" class="col-rir">RIR</th>
                  <th scope="col" class="col-status">STATUS</th>
                  <th scope="col" class="col-actions"></th>
                </tr>
              </thead>
              <tbody>
                @for (set of exercise().sets; track set.id; let i = $index) {
                  <tr class="set-row" [class.current-set]="isEditing(set)" [class.completed-set]="!isEditing(set)">
                    <td class="col-set">
                      <span class="set-number">{{ set.stepNumber }}</span>
                    </td>
                    <td class="col-weight">
                      @if (isEditing(set)) {
                        <input type="number" [(ngModel)]="editWeight" step="0.5" class="input input-num font-mono set-input" (blur)="onSave()" />
                      } @else {
                        <span class="set-value">{{ set.weight }} kg</span>
                      }
                    </td>
                    <td class="col-reps">
                      @if (isEditing(set)) {
                        <input type="number" [(ngModel)]="editReps" class="input input-num font-mono set-input" (blur)="onSave()" />
                      } @else {
                        <span class="set-value">{{ set.repetitions }}</span>
                      }
                    </td>
                    <td class="col-rir">
                      @if (isEditing(set)) {
                        <input type="number" [(ngModel)]="editRir" min="0" max="10" class="input input-num font-mono set-input" (blur)="onSave()" />
                      } @else {
                        <span class="set-value">{{ set.rir }}</span>
                      }
                    </td>
                    <td class="col-status">
                      @if (isEditing(set)) {
                        <span class="status-badge editing">EDITING</span>
                      } @else {
                        <span class="status-badge completed">✓</span>
                      }
                    </td>
                    <td class="col-actions">
                      @if (!isEditing(set)) {
                        <button type="button" class="icon-button edit-set-btn" (click)="startEdit(set)" aria-label="Edit set">
                          <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons().edit | safeHtml"></span>
                        </button>
                        <button type="button" class="icon-button delete-set-btn" (click)="deleteSet.emit(set)" aria-label="Delete set">
                          <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons().trash | safeHtml"></span>
                        </button>
                      } @else {
                        <button type="button" class="icon-button cancel-btn" (click)="cancelEdit.emit()" aria-label="Cancel edit">
                          <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons().close | safeHtml"></span>
                        </button>
                        <button type="button" class="icon-button save-btn" (click)="onSave()" aria-label="Save set">
                          <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons().check | safeHtml"></span>
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <button type="button" class="add-set-btn" (click)="addSet.emit()">
            <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons().plus | safeHtml" aria-hidden="true"></span>
            Add set
          </button>
        </div>
      }
    </div>
  `,
})
export class ExerciseBlockComponent {
  readonly exercise = input.required<ExerciseWithSets>();
  readonly index = input.required<number>();
  readonly expanded = input.required<boolean>();
  readonly isCurrentExercise = input.required<boolean>();
  readonly icons = input.required<typeof ICONS>();
  readonly editingSetId = input<number | null>(null);
  readonly editingWeight = input<number>(0);
  readonly editingReps = input<number>(0);
  readonly editingRir = input<number | null>(null);

  readonly toggleExpand = output<void>();
  readonly deleteExercise = output<void>();
  readonly addSet = output<void>();
  readonly editSet = output<ExerciseSet>();
  readonly saveEdit = output<{ weight: number; repetitions: number; rir: number | null }>();
  readonly cancelEdit = output<void>();
  readonly deleteSet = output<ExerciseSet>();

  protected editWeight = signal(0);
  protected editReps = signal(0);
  protected editRir = signal<number | null>(null);
  protected currentEditingSet = signal<ExerciseSet | null>(null);

  constructor() {
effect(() => {
    const setId = this.editingSetId();
    const weight = this.editingWeight();
    const reps = this.editingReps();
    const rir = this.editingRir();

    if (setId) {
      const set = this.exercise().sets.find((s: ExerciseSet) => s.id === setId);
      if (set) {
        this.currentEditingSet.set(set);
        this.editWeight.set(weight);
        this.editReps.set(reps);
        this.editRir.set(rir);
      }
    } else {
      this.currentEditingSet.set(null);
    }
  });
  }

  protected isEditing(set: ExerciseSet): boolean {
    return this.currentEditingSet()?.id === set.id;
  }

  protected startEdit(set: ExerciseSet): void {
    this.editSet.emit(set);
  }

  protected onSave(): void {
    if (!this.currentEditingSet()) return;
    this.saveEdit.emit({
      weight: this.editWeight(),
      repetitions: this.editReps(),
      rir: this.editRir(),
    });
  }

  protected muscleLabel(g: string): string { return g ? g.charAt(0).toUpperCase() + g.slice(1) : '—'; }
}