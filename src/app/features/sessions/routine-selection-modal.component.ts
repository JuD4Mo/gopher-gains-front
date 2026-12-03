import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';
import { RoutineExerciseService } from '../../services/routine-exercise.service';
import { RoutineService } from '../../services/routine.service';
import { UserRoutineService } from '../../services/user-routine.service';
import type { Routine } from '../../models/routine.model';
import { ErrorComponent, FindComponent, LoadingComponent, SleeveComponent, TabsComponent } from '../../shared/components/ui';
import { apiMessage } from '../../shared/format';
import { ToastService } from '../../shared/services/toast.service';

interface RoutineWithCount extends Routine { count: number; }

@Component({
  selector: 'app-routine-selection-modal',
  imports: [LoadingComponent, ErrorComponent, TabsComponent, FindComponent, SleeveComponent],
  template: `
    <dialog #dlg aria-labelledby="pick-title" (click)="$event.target === dlg && close()">
      <div class="box lg">
        <div class="between"><h2 class="shout" id="pick-title">Pick a routine</h2><button type="button" class="link" (click)="close()">Close</button></div>
        <app-error [message]="error()" />
        @if (loading()) { <app-loading /> }
        @else {
          <div class="bar">
            <app-tabs [options]="tabs" [selected]="tab()" (selectedChange)="tab.set($event)" />
            @if (tab() === 'All routines') { <app-find [query]="query()" placeholder="Search routines" (queryChange)="query.set($event)" /> }
          </div>
          <div class="grid2">
            @for (r of visible(); track r.id) {
              <button type="button" [disabled]="assigning()" (click)="choose(r)">
                <app-sleeve [seed]="r.id" [title]="r.name" />
                <span class="note">{{ r.count }} {{ r.count === 1 ? 'exercise' : 'exercises' }}, {{ r.type }}</span>
              </button>
            } @empty { <p class="note">{{ tab() === 'Suggested' ? 'No routines assigned to this person. Look in All routines.' : 'No routines found.' }}</p> }
          </div>
        }
      </div>
    </dialog>
  `,
  styles: `
    .grid2 { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(210px, 44%), 1fr)); gap: 24px; }
    .grid2 button { text-align: left; display: grid; gap: 8px; align-content: start; }
    .grid2 button:hover .note { color: var(--ink); text-decoration: underline; }
  `,
})
export class RoutineSelectionModalComponent {
  private readonly routineService = inject(RoutineService);
  private readonly userRoutineService = inject(UserRoutineService);
  private readonly routineExerciseService = inject(RoutineExerciseService);
  private readonly toast = inject(ToastService);
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  readonly userId = input.required<number>();
  readonly routineSelected = output<Routine>();

  protected readonly tabs = ['Suggested', 'All routines'];
  protected readonly tab = signal('Suggested');
  protected readonly query = signal('');
  protected readonly loading = signal(false);
  protected readonly assigning = signal(false);
  protected readonly error = signal<string | null>(null);
  private readonly all = signal<RoutineWithCount[]>([]);
  private readonly assigned = signal<Set<number>>(new Set());

  protected readonly visible = computed(() => {
    if (this.tab() === 'Suggested') return this.all().filter((r) => this.assigned().has(r.id)).slice(0, 4);
    const q = this.query().trim().toLowerCase();
    return this.all().filter((r) => !q || r.name.toLowerCase().includes(q) || (r.description ?? '').toLowerCase().includes(q));
  });

  open() {
    this.error.set(null); this.query.set(''); this.loading.set(true);
    this.dlg().nativeElement.showModal();
    const uid = this.userId();
    forkJoin({
      routines: this.routineService.getAll({ limit: 100 }),
      mine: uid ? this.userRoutineService.getByUser(uid).pipe(catchError(() => of(null))) : of(null),
    }).subscribe({
      next: ({ routines, mine }) => {
        this.assigned.set(new Set((mine?.data ?? []).map((m) => m.routineId)));
        this.tab.set(this.assigned().size ? 'Suggested' : 'All routines');
        this.all.set(routines.data.map((r) => ({ ...r, count: 0 })));
        this.loading.set(false);
        for (const r of routines.data) {
          this.routineExerciseService.getByRoutine(r.id).pipe(catchError(() => of(null))).subscribe((res) =>
            this.all.update((list) => list.map((x) => (x.id === r.id ? { ...x, count: res?.data?.length ?? 0 } : x))));
        }
      },
      error: (err) => { this.error.set(apiMessage(err)); this.loading.set(false); },
    });
  }

  protected close() { this.dlg().nativeElement.close(); }

  protected choose(r: Routine) {
    const uid = this.userId();
    if (!uid || this.assigned().has(r.id)) { this.done(r); return; }
    this.assigning.set(true); this.error.set(null);
    this.userRoutineService.assign({ userId: uid, routineId: r.id }).subscribe({
      next: () => { this.toast.show('Routine assigned'); this.assigning.set(false); this.done(r); },
      error: (err) => { this.error.set(apiMessage(err)); this.assigning.set(false); },
    });
  }

  private done(r: Routine) { this.routineSelected.emit(r); this.close(); }
}
