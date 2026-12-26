import { Component, DestroyRef, OnInit, inject, signal, effect, untracked } from '@angular/core';
import { SyncService } from '../../core/offline/sync.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { RoutineService } from '../../services/routine.service';
import type { PaginationMeta } from '../../models/api-response.model';
import type { Routine } from '../../models/routine.model';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { EmptyComponent, ErrorComponent, LoadingComponent, PageHeadComponent, SleeveComponent, TabsComponent } from '../../shared/components/ui';
import { apiMessage } from '../../shared/format';
import { TPipe, plural } from '../../core/i18n/i18n';

@Component({
  selector: 'app-routine-list',
  imports: [TPipe, RouterLink, PageHeadComponent, TabsComponent, SleeveComponent, LoadingComponent, ErrorComponent, EmptyComponent, PaginationComponent],
  template: `
    <div class="sheet">
      <app-page-head title="Routines" art="diamonds" [note]="plural(total(), '{n} routine.', '{n} routines.')">
        <a routerLink="/routines/new" class="btn">{{ 'New routine' | t }}</a>
      </app-page-head>
      <div class="bar"><app-tabs label="Type" [options]="types" [selected]="type()" (selectedChange)="onType($event)" /></div>
      @if (loading()) { <app-loading /> }
      @else if (error()) { <app-error [message]="error()" /> }
      @else if (routines().length === 0) {
        <app-empty title="Empty crate" [message]="type() === 'All' ? 'Create a routine to fill it.' : 'No routines of this type.'" art="bloom"><a routerLink="/routines/new" class="btn">{{ 'New routine' | t }}</a></app-empty>
      } @else {
        <div class="rows">
          @for (r of routines(); track r.id) {
            <a class="rline" [routerLink]="['/routines', r.id]">
              <app-sleeve [seed]="r.id" [bare]="true" />
              <span class="what"><span class="name">{{ r.name }}</span><span class="note">{{ r.description }}</span></span>
              <b class="side">{{ '{n} / week' | t: { n: r.frequency } }}</b>
            </a>
          }
        </div>
        <app-pagination [meta]="pagination()" (pageChange)="onPage($event)" />
      }
    </div>
  `,
  styles: `app-pagination { display: block; padding-top: 30px; }`,
})
export class RoutineListPage implements OnInit {
  private readonly routineService = inject(RoutineService);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    // Undoing a deletion brings a routine back while the list is open.
    const sync = inject(SyncService);
    let seen = sync.version();
    effect(() => { const v = sync.version(); if (v !== seen) { seen = v; untracked(() => this.load()); } });
  }

  protected readonly plural = plural;
  protected readonly types = ['All', 'Default', 'Customized'];
  protected readonly routines = signal<Routine[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly pagination = signal<PaginationMeta>({ page: 1, perPage: 10, pageCount: 0, totalCount: 0 });
  protected readonly total = signal(0);
  protected readonly type = signal('All');
  private page = 1;

  ngOnInit() { this.load(); }

  private load() {
    this.loading.set(true); this.error.set(null);
    this.routineService.getAll({ type: this.type() === 'All' ? undefined : this.type().toLowerCase(), page: this.page })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (res) => {
          this.routines.set(res.data);
          if (res.meta) { this.pagination.set(res.meta); this.total.set(res.meta.totalCount); }
          this.loading.set(false);
        },
        error: (err) => { this.error.set(apiMessage(err)); this.loading.set(false); },
      });
  }

  protected onType(v: string) { this.type.set(v); this.page = 1; this.load(); }
  protected onPage(p: number) { this.page = p; this.load(); }
}
