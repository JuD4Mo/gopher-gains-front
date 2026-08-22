import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { RoutineService } from '../../services/routine.service';
import { ToastService } from '../../shared/services/toast.service';
import type { CreateRoutineDto, UpdateRoutineDto } from '../../models/routine.model';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';

@Component({
  selector: 'app-routine-form',
  standalone: true,
  imports: [RouterLink, FormsModule, ErrorMessageComponent, SectionHeadingComponent, SafeHtmlPipe],
  template: `
    <div class="page narrow animate-fade-in">
      <app-section-heading
        [eyebrow]="isEdit() ? 'ROUTINE / EDIT' : 'ROUTINE / CREATE'"
        [title]="isEdit() ? 'Update the structure.' : 'Compose a routine.'"
      />

      <div class="panel worksheet">
        <app-error-message [message]="error()" />

        <p class="eyebrow">01 / IDENTITY</p>
        <label>
          Name
          <input id="name" [(ngModel)]="form.name" name="name" required placeholder="e.g. Push Day A" />
        </label>
        <label>
          Description
          <textarea id="description" [(ngModel)]="form.description" name="description" required rows="2" placeholder="Describe the routine..."></textarea>
        </label>

        <p class="eyebrow">02 / STRUCTURE</p>
        <label>
          Frequency (x / week)
          <input id="frequency" type="number" [(ngModel)]="form.frequency" name="frequency" min="1" max="7" />
        </label>
        <label>
          Type
          <select id="type" [(ngModel)]="form.type" name="type">
            <option value="default">Default</option>
            <option value="customized">Customized</option>
          </select>
        </label>

        <p class="eyebrow">03 / SAVE</p>
        <div class="form-actions">
          <button type="submit" [disabled]="submitting()" class="button primary" (click)="onSubmit()">
            {{ submitting() ? 'Saving...' : isEdit() ? 'Update routine' : 'Create routine' }}
            <span class="w-[15px] h-[15px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.arrowUpRight | safeHtml" aria-hidden="true"></span>
          </button>
          <a routerLink="/routines" class="button">Cancel</a>
        </div>
      </div>
    </div>
  `,
})
export class RoutineFormPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly routineService = inject(RoutineService);
  private readonly toast = inject(ToastService);

  protected readonly icons = ICONS;
  protected readonly isEdit = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected form: CreateRoutineDto = { name: '', description: '', frequency: 3, type: 'customized' };
  private editId?: number;

  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) { this.editId = Number(id); this.isEdit.set(true);
      this.routineService.getById(this.editId).subscribe({
        next: (res) => { this.form = { name: res.data.name, description: res.data.description, frequency: res.data.frequency, type: res.data.type }; },
        error: (err) => this.error.set(err.error?.message ?? err.message),
      });
    }
  }

  protected onSubmit() {
    if (!this.form.name || !this.form.description || !this.form.frequency) { this.error.set('Name, description, and frequency are required'); return; }
    this.submitting.set(true); this.error.set(null);
    const request = this.isEdit() ? this.routineService.update(this.editId!, this.form as UpdateRoutineDto) : this.routineService.create(this.form);
    request.subscribe({
      next: (res) => { this.toast.show(this.isEdit() ? 'Routine updated' : 'Routine created'); this.router.navigate(this.isEdit() ? ['/routines'] : ['/routines', res.data.id]); },
      error: (err) => { this.error.set(err.error?.message ?? err.message); this.submitting.set(false); },
    });
  }
}