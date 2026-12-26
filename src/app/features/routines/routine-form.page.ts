import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { RoutineService } from '../../services/routine.service';
import type { RoutineType } from '../../models/api-response.model';
import type { CreateRoutineDto } from '../../models/routine.model';
import { ErrorComponent, LoadingComponent, PageHeadComponent, PlateComponent, SleeveComponent } from '../../shared/components/ui';
import { apiMessage } from '../../shared/format';
import { TrashService } from '../../core/offline/trash';
import { trashKey } from '../../core/offline/local-db';
import { ToastService } from '../../shared/services/toast.service';
import { TPipe, t } from '../../core/i18n/i18n';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';

/** Creates a routine, or edits one at /routines/:id/edit. */
@Component({
  selector: 'app-routine-form',
  imports: [TPipe, RouterLink, FormsModule, PageHeadComponent, PlateComponent, SleeveComponent, ErrorComponent, LoadingComponent, ConfirmDialogComponent],
  template: `
    <div class="sheet">
      <a [routerLink]="back()" class="back">{{ (isEdit() ? 'Back to the routine' : 'Back to routines') | t }}</a>
      <app-page-head [title]="isEdit() ? 'Edit routine' : 'New routine'" />
      @if (loading()) { <app-loading /> }
      @else {
        <form class="form" (ngSubmit)="onSubmit()">
          <div class="body">
            <app-error [message]="error()" />
            <label class="fld"><span>{{ 'Name' | t }}</span><input class="in" [(ngModel)]="name" name="name" maxlength="50" /></label>
            <label class="fld"><span>{{ 'Description' | t }}</span><textarea class="in" rows="3" [(ngModel)]="description" name="description"></textarea></label>
            <fieldset><legend>{{ 'Days a week' | t }}</legend>
              <div class="pick">
                @for (d of days; track d) { <label><input type="radio" name="freq" [value]="d" [checked]="frequency() === d" (change)="frequency.set(d)" /><span>{{ d }}</span></label> }
              </div>
            </fieldset>
            @if (auth.isAdmin()) { <fieldset><legend>{{ 'Type' | t }}</legend>
              <div class="pick">
                <label><input type="radio" name="type" [checked]="type() === 'default'" (change)="type.set('default')" /><span>{{ 'Default' | t }}</span></label>
                <label><input type="radio" name="type" [checked]="type() === 'customized'" (change)="type.set('customized')" /><span>{{ 'Customized' | t }}</span></label>
              </div>
            </fieldset> }
            <div class="acts">
              <button class="btn big" [disabled]="submitting()">{{ (submitting() ? 'Saving' : isEdit() ? 'Save changes' : 'Create routine') | t }}</button>
              <a [routerLink]="back()" class="link">{{ 'Cancel' | t }}</a>
            </div>
            @if (isEdit()) {
              <section class="danger">
                <h2 class="shout h2">{{ 'Delete this routine' | t }}</h2>
                <p class="note">{{ 'Its exercises leave with it. Workouts you already did with it stay.' | t }}</p>
                <button type="button" class="btn bad" [disabled]="submitting()" (click)="confirmDelete()">{{ 'Delete routine' | t }}</button>
              </section>
            }
          </div>
          @if (isEdit()) { <div class="aside"><app-sleeve [seed]="id()" [title]="name() || ('Untitled' | t)" /></div> }
          @else { <app-plate art="bloom" /> }
        </form>
      }
    </div>
    <app-confirm-dialog />
  `,
  styles: `
    .danger { display: grid; gap: 10px; justify-items: start; margin-top: 40px; padding-top: 22px; border-top: 1px solid var(--hair); }
    .danger p { margin: 0; }
  `,
})
export class RoutineFormPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly routineService = inject(RoutineService);
  private readonly toast = inject(ToastService);

  protected readonly days = [1, 2, 3, 4, 5, 6, 7];
  protected readonly id = signal(0);
  protected readonly isEdit = signal(false);
  protected readonly loading = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly frequency = signal(3);
  protected readonly type = signal<RoutineType>('customized');

  private readonly dialog = viewChild.required(ConfirmDialogComponent);

  protected back(): string { return this.isEdit() ? `/routines/${this.id()}` : '/routines'; }

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) return;
    this.id.set(id);
    this.isEdit.set(true);
    this.loading.set(true);
    this.routineService.getById(id).subscribe({
      next: ({ data }) => {
        this.name.set(data.name); this.description.set(data.description);
        this.frequency.set(data.frequency); this.type.set(data.type);
        this.loading.set(false);
      },
      error: (err) => { this.error.set(apiMessage(err)); this.loading.set(false); },
    });
  }

  protected onSubmit() {
    if (!this.name() || !this.description() || !this.frequency()) { this.error.set('Name, description and days a week are required.'); return; }
    const dto: CreateRoutineDto = { name: this.name(), description: this.description(), frequency: this.frequency(), type: this.type() };
    this.submitting.set(true); this.error.set(null);
    (this.isEdit() ? this.routineService.update(this.id(), dto) : this.routineService.create(dto)).subscribe({
      next: (res) => {
        this.toast.show(this.isEdit() ? 'Routine updated' : 'Routine created');
        this.router.navigate(['/routines', res.data.id]);
      },
      error: (err) => { this.error.set(apiMessage(err)); this.submitting.set(false); },
    });
  }

  private readonly trash = inject(TrashService);

  protected confirmDelete() {
    const name = this.name() || t('This routine'), id = this.id(), guest = this.auth.guest();
    this.dialog().open({
      title: 'Delete routine?',
      message: guest ? t('{name} and its list of exercises go to the trash. You can bring it back for 30 days. Workouts you already did with it stay.', { name }) : t('{name} and its list of exercises are deleted. Workouts you already did with it stay.', { name }),
      confirmText: 'Delete routine',
      onConfirm: () => {
        this.submitting.set(true);
        this.routineService.delete(this.id()).subscribe({
          next: () => {
            if (guest) this.toast.undo('Routine deleted', () => this.trash.restore(trashKey('routine', id)));
            else this.toast.show('Routine deleted');
            this.router.navigate(['/routines']);
          },
          error: (err) => { this.error.set(apiMessage(err)); this.submitting.set(false); },
        });
      },
    });
  }
}
