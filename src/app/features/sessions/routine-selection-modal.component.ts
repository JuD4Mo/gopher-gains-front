import { Component, inject, signal, input, computed, OnInit, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { FilterTabsComponent } from '../../shared/components/filter-tabs.component';
import { SearchFieldComponent } from '../../shared/components/search-field.component';
import { RoutineService } from '../../services/routine.service';
import { UserRoutineService } from '../../services/user-routine.service';
import { RoutineExerciseService } from '../../services/routine-exercise.service';
import { ToastService } from '../../shared/services/toast.service';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';
import type { Routine } from '../../models/routine.model';
import { catchError, of, forkJoin } from 'rxjs';

interface RoutineWithExerciseCount extends Routine {
  exerciseCount: number;
}

@Component({
  selector: 'app-routine-selection-modal',
  standalone: true,
  imports: [FormsModule, LoadingSpinnerComponent, ErrorMessageComponent, EmptyStateComponent, FilterTabsComponent, SearchFieldComponent, SafeHtmlPipe],
  template: `
    <div class="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" (click)="onClose()">
      <div class="panel w-full max-w-2xl max-h-[90vh] overflow-y-auto" (click)="$event.stopPropagation()">
        <div class="panel-head">
          <div>
            <p class="eyebrow">NEW SESSION</p>
            <h2>Select a routine</h2>
          </div>
          <button class="icon-button" (click)="onClose()" aria-label="Close">
            <span class="w-[18px] h-[18px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.close | safeHtml"></span>
          </button>
        </div>

        <div class="p-6">
          <app-error-message [message]="error()" />

          @if (loading()) {
            <app-loading-spinner size="lg" />
          } @else {
            <div class="toolbar">
              <app-filter-tabs [options]="['Suggested', 'All routines']" [selected]="activeTab()" (selectedChange)="activeTab.set($event)" />
            </div>

            @if (activeTab() === 'All routines') {
              <div class="mb-4">
                <app-search-field [query]="searchQuery()" placeholder="Search routines..." (queryChange)="searchQuery.set($event)" />
              </div>
            }

            @if (activeTab() === 'Suggested' && suggestedRoutines().length === 0) {
              <app-empty-state [icon]="icons.emptyBox" title="No suggested routines" message="All routines will appear in All Routines tab." />
            } @else if (activeTab() === 'All routines' && filteredRoutines().length === 0) {
              <app-empty-state [icon]="icons.emptyBox" title="No routines found" message="Try adjusting your search or create a new routine." />
            } @else {
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-px rounded-none overflow-hidden" style="background-color: var(--color-border);">
                @for (routine of visibleRoutines(); track routine.id) {
                  <button
                    (click)="selectRoutine(routine)"
                    [disabled]="assigning()"
                    class="group text-left p-4 transition-all disabled:opacity-50" style="background-color: var(--color-card);"
                  >
                    <div class="flex items-start justify-between gap-2 mb-2">
                      <h3 class="font-display font-semibold tracking-tight text-[15px] group-hover:text-[var(--color-accent)] transition-colors">{{ routine.name }}</h3>
                      <em class="tag flex-shrink-0" [class.red]="routine.type === 'customized'">{{ routine.type === 'default' ? 'Default' : 'Customized' }}</em>
                    </div>
                    @if (routine.description) {
                      <p class="text-xs leading-relaxed mb-3 line-clamp-2" style="color: var(--color-muted);">{{ routine.description }}</p>
                    }
                    <div class="flex items-center gap-1.5 text-xs font-mono" style="color: var(--color-faint);">
                      <span class="w-3.5 h-3.5 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.exercises | safeHtml"></span>
                      {{ routine.exerciseCount }} exercises
                    </div>
                  </button>
                }
              </div>
            }
          }
        </div>
      </div>
    </div>
  `,
})
export class RoutineSelectionModalComponent implements OnInit {
  private readonly routineService = inject(RoutineService);
  private readonly userRoutineService = inject(UserRoutineService);
  private readonly routineExerciseService = inject(RoutineExerciseService);
  private readonly toast = inject(ToastService);

  protected readonly icons = ICONS;

  readonly userId = input.required<number>();

  protected readonly routineSelected = output<Routine | null>();
  protected readonly loading = signal(true);
  protected readonly assigning = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly activeTab = signal('Suggested');
  protected readonly searchQuery = signal('');

  protected readonly allRoutines = signal<RoutineWithExerciseCount[]>([]);
  protected readonly suggestedRoutines = signal<RoutineWithExerciseCount[]>([]);

  protected readonly filteredRoutines = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return this.allRoutines();
    return this.allRoutines().filter(r => r.name.toLowerCase().includes(q) || (r.description ?? '').toLowerCase().includes(q));
  });

  protected readonly visibleRoutines = computed(() =>
    this.activeTab() === 'Suggested' ? this.suggestedRoutines() : this.filteredRoutines(),
  );

  private readonly assignedRoutineIds = signal<Set<number>>(new Set());

  ngOnInit() {
    this.loadUserRoutines();
  }

  private loadUserRoutines() {
    const uid = this.userId();
    if (!uid) {
      this.loadRoutines();
      return;
    }
    this.userRoutineService.getByUser(uid).pipe(catchError(() => of(null))).subscribe({
      next: (res) => {
        if (res?.data) {
          this.assignedRoutineIds.set(new Set(res.data.map((r) => r.routineId)));
        }
        this.loadRoutines();
      },
      error: () => this.loadRoutines(),
    });
  }

  private loadRoutines() {
    this.loading.set(true);
    this.routineService.getAll({ limit: 100 }).pipe(catchError(() => of(null))).subscribe({
      next: (res) => {
        if (!res?.data) {
          this.loading.set(false);
          return;
        }

        const routines = res.data;
        const requests = routines.map((r) =>
          this.routineExerciseService.getByRoutine(r.id).pipe(catchError(() => of(null)))
        );

        forkJoin(requests).subscribe({
          next: (exerciseResults) => {
            const routinesWithCounts: RoutineWithExerciseCount[] = routines.map((r, i) => ({
              ...r,
              exerciseCount: exerciseResults[i]?.data?.length ?? 0,
            }));

            const assigned = this.assignedRoutineIds();
            this.allRoutines.set(routinesWithCounts);
            this.suggestedRoutines.set(routinesWithCounts.filter((r) => assigned.has(r.id)).slice(0, 4));
            this.loading.set(false);
          },
        });
      },
    });
  }

  protected selectRoutine(routine: Routine) {
    if (this.assignedRoutineIds().has(routine.id)) {
      this.routineSelected.emit(routine);
      return;
    }

    const uid = this.userId();
    if (!uid) {
      this.routineSelected.emit(routine);
      return;
    }

    this.assigning.set(true);
    this.error.set(null);

    this.userRoutineService.assign({ userId: uid, routineId: routine.id }).subscribe({
      next: () => {
        this.toast.show('Routine assigned!');
        this.routineSelected.emit(routine);
        this.assigning.set(false);
      },
      error: (err) => {
        this.error.set(err.error?.message ?? err.message);
        this.assigning.set(false);
      },
    });
  }

  protected onClose() {
    this.routineSelected.emit(null);
  }
}