import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { ExerciseService } from '../../services/exercise.service';
import { ToastService } from '../../shared/services/toast.service';
import type { CreateExerciseDto, UpdateExerciseDto } from '../../models/exercise.model';
import type { MuscleGroup } from '../../models/api-response.model';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';

@Component({
  selector: 'app-exercise-form',
  standalone: true,
  imports: [RouterLink, FormsModule, ErrorMessageComponent, SectionHeadingComponent, SafeHtmlPipe],
  template: `
    <div class="page narrow animate-fade-in">
      <app-section-heading
        [eyebrow]="isEdit() ? 'MOVEMENT LIBRARY / EDIT' : 'MOVEMENT LIBRARY / CREATE'"
        [title]="isEdit() ? 'Update the details.' : 'New exercise.'"
      />

      <div class="panel worksheet">
        <app-error-message [message]="error()" />

        <p class="eyebrow">01 / IDENTITY</p>
        <label>
          Exercise name
          <input id="name" [(ngModel)]="form.name" name="name" required maxlength="50" placeholder="e.g. Bench press" />
        </label>

        <p class="eyebrow">02 / CLASSIFICATION</p>
        <label>
          Muscle group
          <select id="muscleGroup" [(ngModel)]="form.muscleGroup" name="muscleGroup" required>
            <option value="" disabled>Select a muscle group</option>
            <option value="chest">Chest</option><option value="back">Back</option><option value="legs">Legs</option><option value="arms">Arms</option><option value="delts">Delts</option><option value="abs">Abs</option>
          </select>
        </label>
        <label>
          Description
          <textarea id="description" [(ngModel)]="form.description" name="description" required rows="2" placeholder="Describe the exercise..."></textarea>
        </label>
        <label>
          Execution tip
          <textarea id="executionTip" [(ngModel)]="form.executionTip" name="executionTip" required rows="2" placeholder="How to perform this exercise correctly..."></textarea>
        </label>

        <p class="eyebrow">03 / SAVE</p>
        <div class="form-actions">
          <button type="submit" [disabled]="submitting()" class="button primary" (click)="onSubmit()">
            {{ submitting() ? 'Saving...' : isEdit() ? 'Update exercise' : 'Create exercise' }}
            <span class="w-[15px] h-[15px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.arrowUpRight | safeHtml" aria-hidden="true"></span>
          </button>
          <a routerLink="/exercises" class="button">Cancel</a>
        </div>
      </div>
    </div>
  `,
})
export class ExerciseFormPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly exerciseService = inject(ExerciseService);
  private readonly toast = inject(ToastService);

  protected readonly icons = ICONS;
  protected readonly isEdit = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected form: CreateExerciseDto = { name: '', description: '', executionTip: '', muscleGroup: '' as MuscleGroup };
  private editId?: number;

  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.editId = Number(id); this.isEdit.set(true);
      this.exerciseService.getById(this.editId).subscribe({
        next: (res) => { this.form = { name: res.data.name, description: res.data.description, executionTip: res.data.executionTip, muscleGroup: res.data.muscleGroup }; },
        error: (err) => this.error.set(err.error?.message ?? err.message ?? 'Failed to load exercise'),
      });
    }
  }

  protected onSubmit() {
    if (!this.form.name || !this.form.description || !this.form.executionTip || !this.form.muscleGroup) { this.error.set('All fields are required'); return; }
    if (this.form.name.length > 50) { this.error.set('Name must not exceed 50 characters'); return; }
    if (this.form.executionTip.length < 1) { this.error.set('Execution tip is required'); return; }
    this.submitting.set(true); this.error.set(null);
    const request = this.isEdit() ? this.exerciseService.update(this.editId!, this.form as UpdateExerciseDto) : this.exerciseService.create(this.form);
    request.subscribe({
      next: () => { this.toast.show(this.isEdit() ? 'Exercise updated' : 'Exercise created'); this.router.navigate(['/exercises']); },
      error: (err) => { 
        const msg = err.error?.errors?.[0]?.error 
          ? `${err.error.errors[0].field}: ${err.error.errors[0].error}`
          : err.error?.message ?? err.message ?? 'Failed to save exercise';
        this.error.set(msg); 
        this.submitting.set(false); 
      },
    });
  }
}