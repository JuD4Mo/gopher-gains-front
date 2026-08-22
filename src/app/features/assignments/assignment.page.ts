import { Component, inject, signal, OnInit, DestroyRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { UserRoutineService } from '../../services/user-routine.service';
import { UserService } from '../../services/user.service';
import { RoutineService } from '../../services/routine.service';
import { ToastService } from '../../shared/services/toast.service';
import type { User } from '../../models/user.model';
import type { Routine } from '../../models/routine.model';
import type { UserRoutine } from '../../models/user-routine.model';
import { catchError, of } from 'rxjs';

@Component({
  selector: 'app-assignment',
  standalone: true,
  imports: [FormsModule, ErrorMessageComponent, SectionHeadingComponent],
  template: `
    <div class="page animate-fade-in">
      <app-section-heading eyebrow="ADMIN / RELATIONSHIPS / ACTIVE" title="Assignments." />

      <div class="content-grid">
        <section class="assignment-grid" style="grid-column: span 2;">
          @if (assignments().length === 0) {
            <div class="panel">
              <span class="index-num">00</span>
              <p class="eyebrow">NO ACTIVE ASSIGNMENTS</p>
              <h2>Start assigning.</h2>
              <small class="mono">Link a user to a routine from the panel on the right.</small>
            </div>
          } @else {
            @for (a of assignments(); track a.userId + '-' + a.routineId; let i = $index) {
              <div class="panel">
                <span class="index-num">{{ pad(i + 1) }}</span>
                <p class="eyebrow">USER</p>
                <h2>{{ userNames()[a.userId] ?? 'User #' + a.userId }}</h2>
                <div class="assignment-arrow">&#8595;</div>
                <p class="eyebrow">ROUTINE</p>
                <strong class="assignment-routine">{{ routineNames()[a.routineId] ?? 'Routine #' + a.routineId }}</strong>
                <small class="mono">ACTIVE</small>
              </div>
            }
          }
        </section>

        <div class="panel">
          <div class="panel-head">
            <div>
              <p class="eyebrow">ASSIGN</p>
              <h2>Assign routine</h2>
            </div>
          </div>
          <div class="p-6 grid gap-4">
            <app-error-message [message]="error()" />

            <div class="form-row">
              <label class="field-label" for="assign-user">User</label>
              <select id="assign-user" [(ngModel)]="selectedUserId" class="input">
                <option value="0" disabled>Select user</option>
                @for (u of users(); track u.id) { <option [ngValue]="u.id">{{ u.name }} {{ u.lastName }}</option> }
              </select>
            </div>
            <div class="form-row">
              <label class="field-label" for="assign-routine">Routine</label>
              <select id="assign-routine" [(ngModel)]="selectedRoutineId" class="input">
                <option value="0" disabled>Select routine</option>
                @for (r of routines(); track r.id) { <option [ngValue]="r.id">{{ r.name }}</option> }
              </select>
            </div>
            <button (click)="assign()" [disabled]="submitting()" class="btn-primary w-full mt-1">{{ submitting() ? 'Assigning...' : 'Assign' }}</button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class AssignmentPage implements OnInit {
  private readonly userRoutineService = inject(UserRoutineService);
  private readonly userService = inject(UserService);
  private readonly routineService = inject(RoutineService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly users = signal<User[]>([]);
  protected readonly routines = signal<Routine[]>([]);
  protected readonly assignments = signal<UserRoutine[]>([]);
  protected readonly userNames = signal<Record<number, string>>({});
  protected readonly routineNames = signal<Record<number, string>>({});
  protected readonly error = signal<string | null>(null);
  protected readonly submitting = signal(false);

  protected selectedUserId = 0;
  protected selectedRoutineId = 0;

  protected pad(n: number): string { return String(n).padStart(2, '0'); }

  ngOnInit() {
    this.loadUsers();
    this.loadRoutines();
    this.loadAssignments();
  }

  private loadUsers() {
    this.userService.getAll({ limit: 100 }).pipe(takeUntilDestroyed(this.destroyRef), catchError(() => of(null))).subscribe({
      next: (res) => { if (res) { this.users.set(res.data); const n: Record<number, string> = {}; for (const u of res.data) n[u.id] = `${u.name} ${u.lastName}`; this.userNames.set(n); } },
    });
  }

  private loadRoutines() {
    this.routineService.getAll({ limit: 100 }).pipe(takeUntilDestroyed(this.destroyRef), catchError(() => of(null))).subscribe({
      next: (res) => { if (res) { this.routines.set(res.data); const n: Record<number, string> = {}; for (const r of res.data) n[r.id] = r.name; this.routineNames.set(n); } },
    });
  }

  private loadAssignments(userId?: number) {
    this.userRoutineService.getByUser(userId ?? this.selectedUserId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (res) => this.assignments.set(res.data), error: () => {} });
  }

  protected assign() {
    if (!this.selectedUserId || !this.selectedRoutineId) { this.error.set('Please select both a user and a routine'); return; }
    this.submitting.set(true); this.error.set(null);
    this.userRoutineService.assign({ userId: this.selectedUserId, routineId: this.selectedRoutineId }).subscribe({
      next: () => { this.toast.show('Routine assigned'); this.loadAssignments(this.selectedUserId); this.submitting.set(false); },
      error: (err) => { this.error.set(err.error?.message ?? err.message); this.submitting.set(false); },
    });
  }
}