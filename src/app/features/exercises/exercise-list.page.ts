import { Component, inject, signal, OnInit, DestroyRef } from '@angular/core';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { SearchFieldComponent } from '../../shared/components/search-field.component';
import { FilterTabsComponent } from '../../shared/components/filter-tabs.component';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { IndexListComponent, IndexEntry } from '../../shared/components/index-list.component';
import { ExerciseService } from '../../services/exercise.service';
import { ExerciseSetService } from '../../services/exercise-set.service';
import type { Exercise } from '../../models/exercise.model';
import type { ExerciseSet } from '../../models/exercise-set.model';
import type { PaginationMeta } from '../../models/api-response.model';
import { ICONS } from '../../shared/icons';
import { catchError, of } from 'rxjs';

@Component({
  selector: 'app-exercise-list',
  standalone: true,
  imports: [
    LoadingSpinnerComponent, EmptyStateComponent,
    PaginationComponent, ErrorMessageComponent, SearchFieldComponent,
    FilterTabsComponent, SectionHeadingComponent, IndexListComponent,
  ],
  template: `
    <div class="page animate-fade-in">
      <app-section-heading
        [eyebrow]="'MOVEMENT LIBRARY / ' + totalCount() + ' TOTAL'"
        title="Exercises."
        action="New exercise"
        (actionClick)="go('/exercises/new')"
      />

      <div class="toolbar">
        <app-search-field [query]="nameFilter" placeholder="Search index" (queryChange)="onSearch($event)" />
        <div class="flex items-center gap-3 flex-wrap">
          <span class="mono uppercase">Filter</span>
          <app-filter-tabs [options]="muscleOptions" [selected]="muscleFilter" (selectedChange)="onMuscle($event)" />
        </div>
      </div>

      @if (loading()) { <app-loading-spinner /> }
      @else if (error()) { <app-error-message [message]="error()" /> }
      @else if (exercises().length === 0) {
        <div class="panel">
          <app-empty-state [icon]="icons.emptyBox" title="No exercises yet" message="Create your first exercise to get started." />
        </div>
      } @else {
        <app-index-list
          title="Movement catalog"
          [entries]="entries()"
          [countLabel]="totalCount() + ' TOTAL'"
          (itemClick)="go('/exercises/' + exercises()[$event].id)"
        />
        <div class="pt-5">
          <app-pagination [meta]="pagination()" (pageChange)="onPageChange($event)" />
        </div>
      }
    </div>
  `,
})
export class ExerciseListPage implements OnInit {
  private readonly exerciseService = inject(ExerciseService);
  private readonly setService      = inject(ExerciseSetService);
  private readonly router          = inject(Router);
  private readonly destroyRef      = inject(DestroyRef);

  protected readonly icons        = ICONS;
  protected readonly muscleOptions = ['All', 'Chest', 'Back', 'Legs', 'Arms', 'Delts', 'Abs'];

  protected readonly exercises    = signal<Exercise[]>([]);
  protected readonly loading      = signal(true);
  protected readonly error        = signal<string | null>(null);
  protected readonly pagination   = signal<PaginationMeta>({ page: 1, perPage: 10, pageCount: 0, totalCount: 0 });
  protected readonly totalCount   = signal(0);
  protected readonly lastSets     = signal<Map<number, ExerciseSet>>(new Map());

  protected nameFilter    = '';
  protected muscleFilter  = 'All';
  private currentPage = 1;

  protected readonly entries = signal<IndexEntry[]>([]);

  protected go(url: string): void { this.router.navigateByUrl(url); }
  protected muscleLabel(g: string): string { return g ? g.charAt(0).toUpperCase() + g.slice(1) : '—'; }

  ngOnInit() { this.load(); }

  private load() {
    this.loading.set(true); this.error.set(null);
    this.exerciseService.getAll({
      name: this.nameFilter || undefined,
      muscleGroup: this.muscleFilter === 'All' ? undefined : this.muscleFilter.toLowerCase(),
      page: this.currentPage,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.exercises.set(res.data);
        if (res.meta) { this.pagination.set(res.meta); this.totalCount.set(res.meta.totalCount); }
        this.loading.set(false);
        this.loadLastLogged();
      },
      error: (err) => {
        this.error.set(err.error?.message ?? err.message ?? 'Failed to load exercises');
        this.loading.set(false);
      },
    });
  }

  /** Latest set logged per visible exercise (single set query each). */
  private loadLastLogged() {
    const map = new Map<number, ExerciseSet>();
    for (const ex of this.exercises()) {
      this.setService.getAll({ exerciseId: ex.id, limit: 1, order: 'desc' })
        .pipe(takeUntilDestroyed(this.destroyRef), catchError(() => of(null)))
        .subscribe(res => {
          const set = res?.data?.[0];
          if (set) map.set(ex.id, set);
          this.lastSets.set(new Map(map));
          this.buildEntries();
        });
    }
    this.buildEntries();
  }

  private buildEntries(): void {
    const sets = this.lastSets();
    this.entries.set(this.exercises().map(ex => {
      const set = sets.get(ex.id);
      return {
        num: String(ex.id).padStart(3, '0'),
        main: ex.name,
        sub: this.muscleLabel(ex.muscleGroup),
        meta: set ? `${set.weight} KG` : '—',
      };
    }));
  }

  protected onSearch(value: string) { this.nameFilter = value; this.currentPage = 1; this.load(); }
  protected onMuscle(value: string) { this.muscleFilter = value; this.currentPage = 1; this.load(); }
  protected onPageChange(page: number) { this.currentPage = page; this.load(); }
}