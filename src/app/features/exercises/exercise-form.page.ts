import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ExerciseService } from '../../services/exercise.service';
import type { MuscleGroup } from '../../models/api-response.model';
import type { CreateExerciseDto } from '../../models/exercise.model';
import { ErrorComponent, LoadingComponent, PageHeadComponent, PlateComponent } from '../../shared/components/ui';
import { apiMessage, capital } from '../../shared/format';
import { ToastService } from '../../shared/services/toast.service';

@Component({
  selector: 'app-exercise-form',
  imports: [RouterLink, FormsModule, PageHeadComponent, PlateComponent, ErrorComponent, LoadingComponent],
  template: `
    <div class="sheet">
      <a routerLink="/exercises" class="back">Back to exercises</a>
      <app-page-head [title]="!auth.isAdmin() ? name() || 'Exercise' : isEdit() ? 'Edit exercise' : 'New exercise'" />
      @if (loading()) { <app-loading /> }
      @else if (!auth.isAdmin()) {
        <app-error [message]="error()" />
        <div class="form">
          <div class="body read">
            <p class="note">{{ capital(muscle()) }}</p>
            <p class="what">{{ description() }}</p>
            <h2 class="shout h2">How to do it well</h2>
            <p class="what">{{ tip() }}</p>
          </div>
          <app-plate art="bell" />
        </div>
      } @else {
        <form class="form" (ngSubmit)="onSubmit()">
          <div class="body">
            <app-error [message]="error()" />
            <label class="fld"><span>Name</span><input class="in" [(ngModel)]="name" name="name" maxlength="100" /></label>
            <fieldset><legend>Muscle group</legend>
              <div class="pick">
                @for (m of muscles; track m) {
                  <label><input type="radio" name="muscle" [value]="m" [checked]="muscle() === m" (change)="muscle.set(m)" /><span>{{ capital(m) }}</span></label>
                }
              </div>
            </fieldset>
            <label class="fld"><span>Description</span><textarea class="in" rows="3" [(ngModel)]="description" name="description"></textarea></label>
            <label class="fld"><span>How to do it well</span><textarea class="in" rows="3" [(ngModel)]="tip" name="tip"></textarea></label>
            <div class="acts">
              <button class="btn big" [disabled]="submitting()">{{ submitting() ? 'Saving' : isEdit() ? 'Save changes' : 'Create exercise' }}</button>
              <a routerLink="/exercises" class="link">Cancel</a>
            </div>
          </div>
          <app-plate art="bell" />
        </form>
      }
    </div>
  `,
  styles: `.what { font-size: 20px; max-width: 60ch; white-space: pre-line; }`,
})
export class ExerciseFormPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly exerciseService = inject(ExerciseService);
  private readonly toast = inject(ToastService);

  protected readonly capital = capital;
  protected readonly muscles: MuscleGroup[] = ['chest', 'back', 'legs', 'arms', 'delts', 'abs'];
  protected readonly isEdit = signal(false);
  protected readonly loading = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly tip = signal('');
  protected readonly muscle = signal<MuscleGroup | ''>('');
  private editId = 0;

  ngOnInit() {
    this.editId = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.editId) return;
    this.isEdit.set(true);
    this.loading.set(true);
    this.exerciseService.getById(this.editId).subscribe({
      next: ({ data }) => {
        this.name.set(data.name); this.description.set(data.description);
        this.tip.set(data.executionTip); this.muscle.set(data.muscleGroup);
        this.loading.set(false);
      },
      error: (err) => { this.error.set(apiMessage(err)); this.loading.set(false); },
    });
  }

  protected onSubmit() {
    const muscleGroup = this.muscle();
    if (!this.name() || !this.description() || !this.tip() || !muscleGroup) { this.error.set('All fields are required.'); return; }
    if (this.name().length > 100) { this.error.set('The name can have up to 100 characters.'); return; }
    const dto: CreateExerciseDto = { name: this.name(), description: this.description(), executionTip: this.tip(), muscleGroup };
    this.submitting.set(true); this.error.set(null);
    (this.isEdit() ? this.exerciseService.update(this.editId, dto) : this.exerciseService.create(dto)).subscribe({
      next: () => { this.toast.show(this.isEdit() ? 'Exercise updated' : 'Exercise created'); this.router.navigate(['/exercises']); },
      error: (err) => { this.error.set(apiMessage(err)); this.submitting.set(false); },
    });
  }
}
