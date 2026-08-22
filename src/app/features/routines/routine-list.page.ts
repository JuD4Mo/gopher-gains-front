import { Component, inject, signal, OnInit, DestroyRef } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { FilterTabsComponent } from '../../shared/components/filter-tabs.component';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { RoutineService } from '../../services/routine.service';
import type { Routine } from '../../models/routine.model';
import type { PaginationMeta } from '../../models/api-response.model';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';

@Component({
  selector: 'app-routine-list',
  standalone: true,
  imports: [
    RouterLink, SafeHtmlPipe, LoadingSpinnerComponent, EmptyStateComponent,
    PaginationComponent, ErrorMessageComponent, FilterTabsComponent, SectionHeadingComponent,
  ],
  template: `
    <div class="page animate-fade-in">
      <app-section-heading
        [eyebrow]="'PROGRAMS / TRAINING CHAPTERS · ' + totalCount() + ' TOTAL'"
        title="Routines."
        action="Create routine"
        (actionClick)="go('/routines/new')"
      />

      <div class="toolbar">
        <span class="mono uppercase">Filter</span>
        <div class="flex-1"></div>
        <app-filter-tabs [options]="typeOptions" [selected]="typeFilter" (selectedChange)="onType($event)" />
      </div>

      @if (loading()) { <app-loading-spinner /> }
      @else if (error()) { <app-error-message [message]="error()" /> }
      @else if (routines().length === 0) {
        <div class="panel">
          <app-empty-state [icon]="icons.emptyBox" title="No routines yet" message="Create your first routine to get started." />
        </div>
      } @else {
        <div class="routine-list">
          @for (r of routines(); track r.id) {
            <a class="routine-row" [routerLink]="['/routines', r.id]">
              <span class="index-num">{{ pad(r.id) }}</span>
              <span>
                <b>{{ r.name }}</b>
                <small>{{ r.description }}</small>
              </span>
              <strong>{{ frequencyLabel(r.frequency) }}</strong>
              <span class="w-[18px] h-[18px] flex-shrink-0 [&>svg]:w-full [&>svg]:h-full" style="color: var(--color-muted);" [innerHTML]="icons.chevronRight | safeHtml" aria-hidden="true"></span>
            </a>
          }
        </div>
        <div class="pt-5">
          <app-pagination [meta]="pagination()" (pageChange)="onPageChange($event)" />
        </div>
      }
    </div>
  `,
})
export class RoutineListPage implements OnInit {
  private readonly routineService = inject(RoutineService);
  private readonly router          = inject(Router);
  private readonly destroyRef      = inject(DestroyRef);

  protected readonly icons        = ICONS;
  protected readonly typeOptions  = ['All', 'Default', 'Customized'];

  protected readonly routines     = signal<Routine[]>([]);
  protected readonly loading      = signal(true);
  protected readonly error        = signal<string | null>(null);
  protected readonly pagination   = signal<PaginationMeta>({ page: 1, perPage: 10, pageCount: 0, totalCount: 0 });
  protected readonly totalCount   = signal(0);

  protected typeFilter = 'All';
  private currentPage = 1;

  protected go(url: string): void { this.router.navigateByUrl(url); }
  protected pad(id: number): string { return String(id).padStart(2, '0'); }
  protected frequencyLabel(frequency: number): string { return String(frequency).padStart(2, '0') + ' DAYS'; }

  ngOnInit() { this.load(); }

  private load() {
    this.loading.set(true); this.error.set(null);
    this.routineService.getAll({
      type: this.typeFilter === 'All' ? undefined : this.typeFilter.toLowerCase(),
      page: this.currentPage,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.routines.set(res.data);
        if (res.meta) { this.pagination.set(res.meta); this.totalCount.set(res.meta.totalCount); }
        this.loading.set(false);
      },
      error: (err) => { this.error.set(err.error?.message ?? err.message); this.loading.set(false); },
    });
  }

  protected onType(value: string) { this.typeFilter = value; this.currentPage = 1; this.load(); }
  protected onPageChange(p: number) { this.currentPage = p; this.load(); }
}