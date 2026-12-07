import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { RoutineService } from '../../services/routine.service';
import { UserRoutineService } from '../../services/user-routine.service';
import { UserService } from '../../services/user.service';
import type { Routine } from '../../models/routine.model';
import type { UserRoutine } from '../../models/user-routine.model';
import type { User } from '../../models/user.model';
import { ErrorComponent, PageHeadComponent, PlateComponent } from '../../shared/components/ui';
import { apiMessage, fullDate } from '../../shared/format';
import { ToastService } from '../../shared/services/toast.service';
import { TPipe } from '../../core/i18n/i18n';

@Component({
  selector: 'app-assignment',
  imports: [TPipe, RouterLink, FormsModule, PageHeadComponent, PlateComponent, ErrorComponent],
  template: `
    <div class="sheet">
      <app-page-head title="Assignments" [strip]="true" art="halves" note="Give a member a routine." />
      <form class="give on-field" (ngSubmit)="assign()">
        <app-plate art="web" />
        <app-error [message]="error()" />
        <div class="say shout">
          <span>{{ 'Give' | t }}</span>
          <label><span class="sr">{{ 'Member' | t }}</span>
            <select class="in" [ngModel]="userId()" (ngModelChange)="onUser($event)" name="user">
              <option [ngValue]="0" disabled>{{ 'who?' | t }}</option>
              @for (u of users(); track u.id) { <option [ngValue]="u.id">{{ u.name }} {{ u.lastName }}</option> }
            </select></label>
          <label><span class="sr">{{ 'Routine' | t }}</span>
            <select class="in" [(ngModel)]="routineId" name="routine">
              <option [ngValue]="0" disabled>{{ 'which routine?' | t }}</option>
              @for (r of routines(); track r.id) { <option [ngValue]="r.id">{{ r.name }}</option> }
            </select></label>
        </div>
        <div class="acts"><button class="btn big" [disabled]="submitting()">{{ (submitting() ? 'Assigning' : 'Assign') | t }}</button></div>
      </form>

      @if (person(); as p) {
        <h2 class="shout h2 ttl2">{{ '{name} has' | t: { name: p.name } }}</h2>
        <div class="tracks">
          @for (a of assignments(); track a.routineId) {
            <a class="track" [routerLink]="['/routines', a.routineId]"><span class="ttl name">{{ routineName(a.routineId) }}</span><span class="dots"></span><span class="sub">{{ 'since {date}' | t: { date: fullDate(a.assignedAt) } }}</span></a>
          } @empty { <p class="note" style="padding: 18px 0">{{ 'No routines yet.' | t }}</p> }
        </div>
      } @else { <p class="note ttl2">{{ 'Choose a member to see the routines they already have.' | t }}</p> }
    </div>
  `,
  styles: `
    .give { position: relative; isolation: isolate; overflow: hidden; background: var(--field); color: var(--on-field); display: grid; gap: 30px; padding: clamp(22px, 3.4vw, 54px); margin-left: calc(var(--gut) * -1); }
    .give .plate { position: absolute; z-index: -1; right: -5%; top: 50%; translate: 0 -50%; width: 54%; scale: -1 1; background: var(--on-field); opacity: .5; }
    .say { max-width: 900px; }
    .ttl2 { padding-top: 54px; }
  `,
})
export class AssignmentPage implements OnInit {
  private readonly userRoutineService = inject(UserRoutineService);
  private readonly userService = inject(UserService);
  private readonly routineService = inject(RoutineService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly fullDate = fullDate;
  protected readonly users = signal<User[]>([]);
  protected readonly routines = signal<Routine[]>([]);
  protected readonly assignments = signal<UserRoutine[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly userId = signal(0);
  protected readonly routineId = signal(0);
  protected readonly person = computed(() => this.users().find((u) => u.id === this.userId()));

  protected routineName(id: number): string { return this.routines().find((r) => r.id === id)?.name ?? `Routine ${id}`; }

  ngOnInit() {
    const fail = (err: Parameters<typeof apiMessage>[0]) => this.error.set(apiMessage(err));
    this.userService.getAll({ limit: 100 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (r) => this.users.set(r.data), error: fail });
    this.routineService.getAll({ limit: 100 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (r) => this.routines.set(r.data), error: fail });
  }

  protected onUser(id: number) { this.userId.set(id); this.assignments.set([]); this.load(); }

  private load() {
    const id = this.userId();
    this.userRoutineService.getByUser(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => { if (id === this.userId()) this.assignments.set(res.data); },
      error: (err) => this.error.set(apiMessage(err)),
    });
  }

  protected assign() {
    if (!this.userId() || !this.routineId()) { this.error.set('Choose a member and a routine.'); return; }
    this.submitting.set(true); this.error.set(null);
    this.userRoutineService.assign({ userId: this.userId(), routineId: this.routineId() }).subscribe({
      next: () => { this.toast.show('Routine assigned'); this.submitting.set(false); this.load(); },
      error: (err) => { this.error.set(apiMessage(err)); this.submitting.set(false); },
    });
  }
}
