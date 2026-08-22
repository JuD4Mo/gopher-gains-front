import { Component, inject, signal, OnInit, DestroyRef } from '@angular/core';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { FilterTabsComponent } from '../../shared/components/filter-tabs.component';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { IndexListComponent, IndexEntry } from '../../shared/components/index-list.component';
import { SessionService } from '../../services/session.service';
import { UserService } from '../../services/user.service';
import type { WorkoutSession } from '../../models/session.model';
import type { PaginationMeta } from '../../models/api-response.model';
import { catchError, of } from 'rxjs';
import { ICONS } from '../../shared/icons';

@Component({
  selector: 'app-session-list',
  standalone: true,
  imports: [
    LoadingSpinnerComponent, EmptyStateComponent,
    PaginationComponent, ErrorMessageComponent, FilterTabsComponent, SectionHeadingComponent, IndexListComponent,
  ],
  template: `
    <div class="page animate-fade-in">
      <app-section-heading
        [eyebrow]="'TRAINING HISTORY / ' + totalCount() + ' TOTAL'"
        title="Session log."
        action="New session"
        (actionClick)="go('/sessions/new')"
      />

      <div class="toolbar">
        <span class="mono uppercase">Status</span>
        <div class="flex-1"></div>
        <app-filter-tabs [options]="statusOptions" [selected]="statusFilter" (selectedChange)="onStatus($event)" />
      </div>

      @if (loading()) { <app-loading-spinner /> }
      @else if (error()) { <app-error-message [message]="error()" /> }
      @else if (sessions().length === 0) {
        <div class="panel">
          <app-empty-state [icon]="icons.emptyBox" title="No sessions yet" message="Start a workout session." />
        </div>
      } @else {
        <app-index-list
          title="Logged sessions"
          [entries]="entries()"
          [countLabel]="totalCount() + ' TOTAL'"
          (itemClick)="go('/sessions/' + sessions()[$event].id)"
        />
        <div class="pt-5">
          <app-pagination [meta]="pagination()" (pageChange)="onPageChange($event)" />
        </div>
      }
    </div>
  `,
})
export class SessionListPage implements OnInit {
  private readonly sessionService = inject(SessionService);
  private readonly userService = inject(UserService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly icons = ICONS;
  protected readonly statusOptions = ['All', 'In progress', 'Finished'];

  protected readonly sessions = signal<WorkoutSession[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly pagination = signal<PaginationMeta>({ page: 1, perPage: 10, pageCount: 0, totalCount: 0 });
  protected readonly totalCount = signal(0);
  protected readonly userNames = signal<Record<number, string>>({});
  protected readonly entries = signal<IndexEntry[]>([]);

  protected statusFilter = 'All';
  private currentPage = 1;

  protected go(url: string): void { this.router.navigateByUrl(url); }

  ngOnInit() {
    this.userService.getAll({ limit: 100 }).pipe(takeUntilDestroyed(this.destroyRef), catchError(() => of(null))).subscribe({
      next: (res) => { if (res) { const n: Record<number, string> = {}; for (const u of res.data) n[u.id] = `${u.name} ${u.lastName}`; this.userNames.set(n); } },
    });
    this.load();
  }

  private load() {
    this.loading.set(true); this.error.set(null);
    this.sessionService.getAll({
      status: this.statusFilter === 'All' ? undefined : this.statusFilter === 'In progress' ? 'in_progress' : 'finished',
      page: this.currentPage,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.sessions.set(res.data);
        if (res.meta) { this.pagination.set(res.meta); this.totalCount.set(res.meta.totalCount); }
        this.buildEntries();
        this.loading.set(false);
      },
      error: (err) => { this.error.set(err.error?.message ?? err.message); this.loading.set(false); },
    });
  }

  private buildEntries(): void {
    const names = this.userNames();
    this.entries.set(this.sessions().map(s => ({
      num: this.dateLabel(s.startTime),
      main: s.observations || 'Workout session',
      sub: names[s.userId] ?? `User #${s.userId}`,
      meta: s.status === 'in_progress' ? 'In progress' : 'Finished',
    })));
  }

  private dateLabel(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
  }

  protected onStatus(value: string) { this.statusFilter = value; this.currentPage = 1; this.load(); }
  protected onPageChange(p: number) { this.currentPage = p; this.load(); }
}