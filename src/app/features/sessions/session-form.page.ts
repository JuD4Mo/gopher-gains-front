import { Component, inject, signal, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { RoutineSelectionModalComponent } from './routine-selection-modal.component';
import { SessionService } from '../../services/session.service';
import { ToastService } from '../../shared/services/toast.service';
import { UserService } from '../../services/user.service';
import type { User } from '../../models/user.model';
import type { Routine } from '../../models/routine.model';
import { catchError, of } from 'rxjs';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';

@Component({
  selector: 'app-session-form',
  standalone: true,
  imports: [RouterLink, FormsModule, ErrorMessageComponent, SectionHeadingComponent, RoutineSelectionModalComponent, SafeHtmlPipe],
  template: `
    @if (showRoutineModal()) {
      <app-routine-selection-modal [userId]="userId" (routineSelected)="onRoutineSelected($event)" />
    }

    <div class="page animate-fade-in" style="max-width: 620px;">
      <a routerLink="/sessions" class="back-link mb-4">
        <span [innerHTML]="icons.arrowLeft | safeHtml" aria-hidden="true"></span>
        Back to sessions
      </a>

      <app-section-heading eyebrow="NEW SESSION" title="Set up your workout" />

      <div class="panel form-panel">
        <form (ngSubmit)="onSubmit()">
          <app-error-message [message]="error()" />

          @if (selectedRoutine()) {
            <div class="flex items-center gap-3 p-4 rounded-none mb-4" style="background-color: var(--color-accent-dim); border: 1px solid var(--color-border);">
              <span class="check-button" aria-hidden="true">
                <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.routines | safeHtml"></span>
              </span>
              <div class="flex-1 min-w-0">
                <p class="eyebrow-muted">Selected routine</p>
                <p class="text-sm font-medium truncate" style="color: var(--color-accent);">{{ selectedRoutine()!.name }}</p>
              </div>
              <button type="button" (click)="showRoutineModal.set(true)" class="btn-ghost text-xs px-2.5 py-1.5">Change</button>
            </div>
          } @else {
            <div class="flex items-center gap-3 p-4 rounded-none cursor-pointer mb-4 transition-colors hover:bg-[var(--color-card-hover)]"
              style="border: 1px dashed var(--color-border);" (click)="showRoutineModal.set(true)">
              <span class="check-button" aria-hidden="true">
                <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.routines | safeHtml"></span>
              </span>
              <div>
                <p class="text-sm font-medium" style="color: var(--color-muted);">No routine selected</p>
                <p class="text-[11px] font-mono" style="color: var(--color-faint);">Click to select a routine</p>
              </div>
            </div>
          }

          <div class="form-row">
            <label class="field-label" for="userId">User</label>
            <select id="userId" [(ngModel)]="userId" name="userId" required class="input">
              <option value="0" disabled>Select a user</option>
              @for (u of users(); track u.id) { <option [ngValue]="u.id">{{ u.name }} {{ u.lastName }} ({{ u.email }})</option> }
            </select>
          </div>

          <div class="form-row">
            <label class="field-label" for="observations">Observations <span class="normal-case font-normal" style="color: var(--color-faint);">(optional)</span></label>
            <textarea id="observations" [(ngModel)]="observations" name="observations" rows="3" placeholder="Any notes about this session..." class="input resize-none"></textarea>
          </div>

          <div class="form-actions">
            <button type="submit" [disabled]="submitting()" class="btn-primary">
              @if (submitting()) { <span class="w-4 h-4 rounded-full animate-spin border-2 border-white/30 border-t-white"></span> }
              {{ submitting() ? 'Starting...' : 'Start Session' }}
            </button>
            <a routerLink="/sessions" class="btn-secondary">Cancel</a>
          </div>
        </form>
      </div>
    </div>
  `,
})
export class SessionFormPage implements OnInit {
  private readonly router = inject(Router);
  private readonly sessionService = inject(SessionService);
  private readonly userService = inject(UserService);
  private readonly toast = inject(ToastService);

  protected readonly icons = ICONS;
  protected readonly users = signal<User[]>([]);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showRoutineModal = signal(false);
  protected readonly selectedRoutine = signal<Routine | null>(null);
  protected userId = 0;
  protected observations = '';

  ngOnInit() {
    this.userService.getAll({ limit: 100 }).pipe(catchError(() => of(null))).subscribe({
      next: (res) => { if (res) this.users.set(res.data); },
    });
  }

  protected onRoutineSelected(routine: Routine | null) {
    if (!routine) { this.showRoutineModal.set(false); return; }
    this.selectedRoutine.set(routine);
    this.showRoutineModal.set(false);
  }

  protected onSubmit() {
    if (!this.userId) { this.error.set('Please select a user'); return; }
    this.submitting.set(true); this.error.set(null);
    this.sessionService.create({ userId: this.userId, observations: this.observations || undefined }).subscribe({
      next: (res) => { this.toast.show('Session started'); this.router.navigate(['/sessions', res.data.id]); },
      error: (err) => { this.error.set(err.error?.message ?? err.message); this.submitting.set(false); },
    });
  }
}