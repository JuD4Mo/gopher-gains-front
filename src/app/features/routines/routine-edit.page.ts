import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { RoutineService } from '../../services/routine.service';
import { ToastService } from '../../shared/services/toast.service';
import type { UpdateRoutineDto } from '../../models/routine.model';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';

@Component({
  selector: 'app-routine-edit',
  standalone: true,
  imports: [RouterLink, FormsModule, ErrorMessageComponent, SectionHeadingComponent, SafeHtmlPipe],
  template: `
    <div class="page narrow animate-fade-in">
      <app-section-heading eyebrow="ROUTINE / EDIT" title="Update the structure." />

      <div class="panel worksheet">
        <app-error-message [message]="error()" />

        <p class="eyebrow">01 / IDENTITY</p>
        <label>
          Name
          <input id="name" [(ngModel)]="form.name" name="name" required />
        </label>
        <label>
          Description
          <textarea id="description" [(ngModel)]="form.description" name="description" rows="2"></textarea>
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
            {{ submitting() ? 'Saving...' : 'Update routine' }}
            <span class="w-[15px] h-[15px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.arrowUpRight | safeHtml" aria-hidden="true"></span>
          </button>
          <a [routerLink]="['/routines', routineId]" class="button">Cancel</a>
        </div>
      </div>
    </div>
  `,
})
export class RoutineEditPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly routineService = inject(RoutineService);
  private readonly toast = inject(ToastService);

  protected readonly icons = ICONS;
  protected routineId = 0;
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected form: UpdateRoutineDto = {};

  ngOnInit() {
    this.routineId = Number(this.route.snapshot.paramMap.get('id'));
    if (this.routineId) {
      this.routineService.getById(this.routineId).subscribe({
        next: (res) => { this.form = { name: res.data.name, description: res.data.description, frequency: res.data.frequency, type: res.data.type }; },
        error: (err) => this.error.set(err.error?.message ?? err.message),
      });
    }
  }

  protected onSubmit() {
    this.submitting.set(true); this.error.set(null);
    this.routineService.update(this.routineId, this.form).subscribe({
      next: () => { this.toast.show('Routine updated'); this.router.navigate(['/routines']); },
      error: (err) => { this.error.set(err.error?.message ?? err.message); this.submitting.set(false); },
    });
  }
}