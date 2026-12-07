import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ExerciseSetService } from '../../services/exercise-set.service';
import { ExerciseService } from '../../services/exercise.service';
import type { PaginationMeta } from '../../models/api-response.model';
import type { Exercise } from '../../models/exercise.model';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { EmptyComponent, ErrorComponent, FindComponent, LoadingComponent, PageHeadComponent, TabsComponent } from '../../shared/components/ui';
import { apiMessage, capital, pad } from '../../shared/format';
import { TPipe, plural } from '../../core/i18n/i18n';

@Component({
  selector: 'app-exercise-list',
  imports: [TPipe, RouterLink, PageHeadComponent, TabsComponent, FindComponent, LoadingComponent, ErrorComponent, EmptyComponent, PaginationComponent],
  template: `
    <div class="sheet">
      <app-page-head title="Exercises" art="bars" [note]="plural(total(), '{n} movement.', '{n} movements.') + ' ' + ('The weight is your last set.' | t)">
        @if (auth.isAdmin()) { <a routerLink="/exercises/new" class="btn">{{ 'New exercise' | t }}</a> }
      </app-page-head>
      <div class="bar">
        <app-find [query]="name()" placeholder="Search exercises" (queryChange)="onSearch($event)" />
        <app-tabs label="Muscle group" [options]="muscles" [selected]="muscle()" (selectedChange)="onMuscle($event)" />
      </div>
      @if (loading()) { <app-loading /> }
      @else if (error()) { <app-error [message]="error()" /> }
      @else if (exercises().length === 0) {
        @if (name() || muscle() !== 'All') { <app-empty title="No match" message="Try another name or muscle group." art="web" /> }
        @else { <app-empty title="No exercises" [message]="auth.isAdmin() ? 'Add the first movement to build the list.' : 'An administrator has not added any yet.'">@if (auth.isAdmin()) { <a routerLink="/exercises/new" class="btn">{{ 'New exercise' | t }}</a> }</app-empty> }
      } @else {
        <div class="tracks">
          @for (ex of exercises(); track ex.id) {
            <a class="track" [routerLink]="['/exercises', ex.id]">
              <span class="no">{{ pad(ex.id, 3) }}</span>
              <span class="ttl name">{{ ex.name }}</span>
              <span class="sub">{{ capital(ex.muscleGroup) }}</span>
              <span class="dots"></span>
              <span class="val">{{ lastWeight()[ex.id] !== undefined ? lastWeight()[ex.id] + ' kg' : ('Not logged' | t) }}</span>
            </a>
          }
        </div>
        <app-pagination [meta]="pagination()" (pageChange)="onPage($event)" />
      }
    </div>
  `,
})
export class ExerciseListPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly exerciseService = inject(ExerciseService);
  private readonly setService = inject(ExerciseSetService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly pad = pad;
  protected readonly capital = capital;
  protected readonly plural = plural;
  protected readonly muscles = ['All', 'Chest', 'Back', 'Legs', 'Arms', 'Delts', 'Abs'];
  protected readonly exercises = signal<Exercise[]>([]);
  protected readonly lastWeight = signal<Record<number, number>>({});
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly pagination = signal<PaginationMeta>({ page: 1, perPage: 10, pageCount: 0, totalCount: 0 });
  protected readonly total = signal(0);
  protected readonly name = signal('');
  protected readonly muscle = signal('All');
  private page = 1;
  private request = 0;

  ngOnInit() { this.load(); }

  private load() {
    const request = ++this.request;
    this.error.set(null);
    this.exerciseService.getAll({
      name: this.name() || undefined,
      muscleGroup: this.muscle() === 'All' ? undefined : this.muscle().toLowerCase(),
      page: this.page,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        if (request !== this.request) return; // an older search answered late
        this.exercises.set(res.data);
        if (res.meta) { this.pagination.set(res.meta); this.total.set(res.meta.totalCount); }
        this.loading.set(false);
        this.loadLast();
      },
      error: (err) => { if (request === this.request) { this.error.set(apiMessage(err)); this.loading.set(false); } },
    });
  }

  private loadLast() {
    for (const ex of this.exercises()) {
      this.setService.getAll({ userId: this.auth.me()?.id, exerciseId: ex.id, limit: 1 })
        .pipe(takeUntilDestroyed(this.destroyRef), catchError(() => of(null)))
        .subscribe((res) => {
          const set = res?.data?.[0];
          if (set) this.lastWeight.update((m) => ({ ...m, [ex.id]: set.weight }));
        });
    }
  }

  protected onSearch(v: string) { this.name.set(v); this.page = 1; this.load(); }
  protected onMuscle(v: string) { this.muscle.set(v); this.page = 1; this.load(); }
  protected onPage(p: number) { this.page = p; this.load(); }
}
