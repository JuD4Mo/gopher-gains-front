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
import { muscleOf } from '../../shared/muscles';
import { weightText } from '../../shared/unit';
import { TPipe, plural } from '../../core/i18n/i18n';

@Component({
  selector: 'app-exercise-list',
  imports: [TPipe, RouterLink, PageHeadComponent, TabsComponent, FindComponent, LoadingComponent, ErrorComponent, EmptyComponent, PaginationComponent],
  template: `
    <div class="sheet">
      <app-page-head title="Exercises" art="bars" [note]="plural(total(), '{n} movement.', '{n} movements.') + ' ' + ('The weight is your last set.' | t)">
        <a routerLink="/exercises/new" class="btn">{{ 'New exercise' | t }}</a>
      </app-page-head>
      <div class="bar">
        <app-find [query]="name()" placeholder="Search exercises" (queryChange)="onSearch($event)" />
        <app-tabs label="Muscle group" [options]="muscles" [selected]="muscle()" (selectedChange)="onMuscle($event)" />
      </div>
      @if (loading()) { <app-loading /> }
      @else if (error()) { <app-error [message]="error()" /> }
      @else if (exercises().length === 0) {
        @if (muscle() === 'Yours' && !name()) { <app-empty title="None of your own yet" message="When the one you do is not in the list, make it: only you will see it." art="web"><a routerLink="/exercises/new" class="btn">{{ 'New exercise' | t }}</a></app-empty> }
        @else if (name() || muscle() !== 'All') { <app-empty title="No match" message="Try another name or muscle group. If it is not in the app, make it." art="web"><a routerLink="/exercises/new" [queryParams]="{ name: name() || null }" class="btn">{{ 'New exercise' | t }}</a></app-empty> }
        @else { <app-empty title="No exercises" message="Add the first movement to build the list."><a routerLink="/exercises/new" class="btn">{{ 'New exercise' | t }}</a></app-empty> }
      } @else {
        <div class="tracks">
          @for (ex of exercises(); track ex.id) {
            <a class="track" [routerLink]="['/exercises', ex.id]">
              <span class="no">{{ ex.ownerId != null ? '·' : pad(ex.id, 3) }}</span>
              <span class="ttl name">{{ ex.name }}</span>
              <span class="sub">{{ capital(muscleOf(ex)) }}@if (ex.ownerId != null) { · {{ 'Your own' | t }} }</span>
              <span class="dots"></span>
              <span class="val">{{ lastWeight()[ex.id] !== undefined ? lastWeight()[ex.id] : ('Not logged' | t) }}</span>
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
  protected readonly muscleOf = muscleOf;
  protected readonly plural = plural;
  /** "Yours" is not a muscle: it shows only the exercises the person made. */
  protected readonly muscles = ['All', 'Chest', 'Back', 'Legs', 'Arms', 'Delts', 'Abs', ...(this.auth.isAdmin() ? [] : ['Yours'])];
  protected readonly exercises = signal<Exercise[]>([]);
  protected readonly lastWeight = signal<Record<number, string>>({});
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
      muscleGroup: this.muscle() === 'All' || this.muscle() === 'Yours' ? undefined : this.muscle().toLowerCase(),
      mine: this.muscle() === 'Yours' || undefined,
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
          if (set) this.lastWeight.update((m) => ({ ...m, [ex.id]: weightText(set.weight, set.weightUnit) }));
        });
    }
  }

  protected onSearch(v: string) { this.name.set(v); this.page = 1; this.load(); }
  protected onMuscle(v: string) { this.muscle.set(v); this.page = 1; this.load(); }
  protected onPage(p: number) { this.page = p; this.load(); }
}
