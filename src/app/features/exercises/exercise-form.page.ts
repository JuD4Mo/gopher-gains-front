import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ExerciseService } from '../../services/exercise.service';
import type { MuscleGroup } from '../../models/api-response.model';
import type { CreateExerciseDto, OneRepMax } from '../../models/exercise.model';
import { ErrorComponent, LoadingComponent, PageHeadComponent, PlateComponent, type Art } from '../../shared/components/ui';
import { apiMessage, capital } from '../../shared/format';
import { ToastService } from '../../shared/services/toast.service';
import { TPipe, locale } from '../../core/i18n/i18n';

@Component({
  selector: 'app-exercise-form',
  imports: [TPipe, RouterLink, FormsModule, PageHeadComponent, PlateComponent, ErrorComponent, LoadingComponent],
  template: `
    <div class="sheet">
      <a routerLink="/exercises" class="back">{{ 'Back to exercises' | t }}</a>
      <app-page-head [title]="!auth.isAdmin() ? name() || 'Exercise' : isEdit() ? 'Edit exercise' : 'New exercise'" />
      @if (loading()) { <app-loading /> }
      @else if (!auth.isAdmin()) {
        <app-error [message]="error()" />
        <div class="form">
          <div class="body read">
            <span class="tag">{{ capital(muscle()) }}</span>
            <section class="rm" [attr.aria-label]="'Estimated one-rep max' | t">
              @if (oneRm(); as r) {
                <p class="note">{{ 'Your estimated 1RM' | t }}</p>
                <p class="num big">{{ r.oneRm }}<small>kg</small></p>
                <p class="note">{{ 'From {weight} kg × {reps} on {day}. Uses your best set of 1 to 12 reps in the 4 weeks before you last did this exercise.' | t: { weight: r.weight, reps: r.repetitions, day: day(r.date) } }}</p>
              } @else if (rmChecked()) {
                <p class="note">{{ 'Your estimated 1RM shows up here after you log a set of 1 to 12 reps.' | t }}</p>
              }
            </section>
            @if (facts(); as f) {
              <dl class="facts">
                @for (row of f; track row.label) { <div><dt>{{ row.label | t }}</dt><dd>{{ row.text }}</dd></div> }
              </dl>
            } @else { <p class="what">{{ description() }}</p> }
            <h2 class="shout h2">{{ 'How to do it well' | t }}</h2>
            <p class="what">{{ tip() }}</p>
          </div>
          <app-plate [art]="plate()" />
        </div>
      } @else {
        <form class="form" (ngSubmit)="onSubmit()">
          <div class="body">
            <app-error [message]="error()" />
            <label class="fld"><span>{{ 'Name' | t }}</span><input class="in" [(ngModel)]="name" name="name" maxlength="100" /></label>
            <fieldset><legend>{{ 'Muscle group' | t }}</legend>
              <div class="pick">
                @for (m of muscles; track m) {
                  <label><input type="radio" name="muscle" [value]="m" [checked]="muscle() === m" (change)="muscle.set(m)" /><span>{{ capital(m) }}</span></label>
                }
              </div>
            </fieldset>
            <label class="fld"><span>{{ 'Description' | t }}</span><textarea class="in" rows="3" [(ngModel)]="description" name="description"></textarea></label>
            <label class="fld"><span>{{ 'How to do it well' | t }}</span><textarea class="in" rows="3" [(ngModel)]="tip" name="tip"></textarea></label>
            <div class="acts">
              <button class="btn big" [disabled]="submitting()">{{ (submitting() ? 'Saving' : isEdit() ? 'Save changes' : 'Create exercise') | t }}</button>
              <a routerLink="/exercises" class="link">{{ 'Cancel' | t }}</a>
            </div>
          </div>
          <app-plate art="bell" />
        </form>
      }
    </div>
  `,
  styles: `
    .what { font-size: 20px; max-width: 60ch; white-space: pre-line; }
    .read { display: grid; gap: 22px; align-content: start; }
    .tag { justify-self: start; font: 700 14px/1 var(--sans); letter-spacing: .08em; text-transform: uppercase; padding: 8px 12px; background: var(--ink); color: var(--ground); }
    .facts { margin: 0; max-width: 60ch; border-top: 2px solid var(--ink); }
    .facts div { display: grid; grid-template-columns: 140px minmax(0, 1fr); gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--hair); }
    .facts dt { font: 400 15px/1.5 var(--type); color: var(--soft); }
    .facts dd { margin: 0; font-size: 19px; line-height: 1.4; }
    .facts dd::first-letter { text-transform: uppercase; }
    .h2 { margin-top: 12px; }
    .rm { border-top: 2px solid var(--ink); padding-top: 10px; max-width: 60ch; }
    .rm p { margin: 0; }
    .rm .big { font-size: clamp(56px, 6vw, 92px); line-height: 1.05; }
    .rm .big small { font-size: .34em; font-weight: 600; padding-left: .15em; }
    @media (max-width: 520px) { .facts div { grid-template-columns: 1fr; gap: 2px; } }
  `,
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
  /** A different drawing for different exercises, so the pages do not all look alike. */
  protected readonly plate = signal<Art>('bell');
  protected readonly oneRm = signal<OneRepMax | null>(null);
  protected readonly rmChecked = signal(false);
  protected day(iso: string): string { return new Date(iso).toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' }); }

  /** The catalog writes "Target: x. Equipment: y. Also works: z." Shown as rows; any other text stays as it is. */
  protected readonly facts = computed(() => {
    const labels: Record<string, string> = { target: 'Target', equipment: 'Equipment', 'also works': 'Also works' };
    const rows = [...this.description().matchAll(/(Target|Equipment|Also works):\s*([^.]+)\.?/gi)]
      .map((m) => ({ label: labels[m[1].toLowerCase()], text: m[2].trim() }));
    return rows.length && this.description().replace(/(Target|Equipment|Also works):\s*[^.]+\.?/gi, '').trim() === '' ? rows : null;
  });

  ngOnInit() {
    this.editId = Number(this.route.snapshot.paramMap.get('id'));
    const plates: Art[] = ['bell', 'cat', 'devil', 'lunar', 'bloom'];
    this.plate.set(plates[this.editId % plates.length]);
    if (!this.editId) return;
    this.isEdit.set(true);
    const me = this.auth.me()?.id;
    if (me && !this.auth.isAdmin()) this.exerciseService.getOneRepMax(this.editId, me).subscribe({
      next: ({ data }) => { this.oneRm.set(data); this.rmChecked.set(true); },
      error: () => this.rmChecked.set(true), // no sets yet
    });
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
