import { Component, inject, signal, OnInit, DestroyRef, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { FilterTabsComponent } from '../../shared/components/filter-tabs.component';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { SessionService } from '../../services/session.service';
import { UserService } from '../../services/user.service';
import { ToastService } from '../../shared/services/toast.service';
import type { WorkoutSession } from '../../models/session.model';
import type { PaginationMeta } from '../../models/api-response.model';
import { catchError, of } from 'rxjs';
import { ICONS } from '../../shared/icons';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';

@Component({
  selector: 'app-session-list',
  standalone: true,
  imports: [
    LoadingSpinnerComponent, EmptyStateComponent,
    PaginationComponent, ErrorMessageComponent, FilterTabsComponent, SectionHeadingComponent,
    ConfirmDialogComponent, SafeHtmlPipe,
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
        <div class="panel index-panel">
          <div class="panel-head">
            <div>
              <p class="eyebrow">TRAINING INDEX</p>
              <h2>Logged sessions</h2>
            </div>
            <span class="mono">{{ totalCount() + ' TOTAL' }}</span>
          </div>
          @for (session of sessions(); track session.id; let i = $index) {
            <div class="index-row" (click)="go('/sessions/' + session.id)" style="display: flex; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--color-border); cursor: pointer;">
              <span class="index-num" style="font-family: monospace; font-size: 13px; color: var(--color-muted); min-width: 80px;">{{ dateLabel(session.startTime) }}</span>
              <div class="index-main" style="flex: 1; min-width: 0;">
                <b style="color: var(--color-text);">{{ session.observations || 'Workout session' }}</b>
                <small style="display: block; color: var(--color-muted); font-size: 12px;">{{ userNames()[session.userId] ?? 'User #' + session.userId }}</small>
              </div>
              @if (session.status) {
                <span class="index-meta tag" [class.tag-success]="session.status === 'finished'" [class.tag-warning]="session.status === 'in_progress'" style="font-size: 10px; text-transform: capitalize;">{{ session.status }}</span>
              }
              <span class="w-[15px] h-[15px] flex-shrink-0" style="color: var(--color-muted);" [innerHTML]="icons.chevronRight | safeHtml" aria-hidden="true"></span>
              @if (session.status === 'in_progress' || session.status === 'finished') {
                <button class="icon-button text-danger hover:bg-red-100" (click)="confirmDeleteSession(session, $event)" aria-label="Delete session" style="margin-left: 8px;">
                  <span class="w-[18px] h-[18px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.trash | safeHtml" aria-hidden="true"></span>
                </button>
              }
            </div>
          }
        </div>
        <div class="pt-5">
          <app-pagination [meta]="pagination()" (pageChange)="onPageChange($event)" />
        </div>
      }
    </div>

    <app-confirm-dialog #confirmDialog />
  `,
})
export class SessionListPage implements OnInit {
  private readonly sessionService = inject(SessionService);
  private readonly userService = inject(UserService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);

  @ViewChild(ConfirmDialogComponent) confirmDialog!: ConfirmDialogComponent;

  protected readonly icons = ICONS;
  protected readonly statusOptions = ['All', 'In progress', 'Finished'];

  protected readonly sessions = signal<WorkoutSession[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly pagination = signal<PaginationMeta>({ page: 1, perPage: 10, pageCount: 0, totalCount: 0 });
  protected readonly totalCount = signal(0);
  protected readonly userNames = signal<Record<number, string>>({});

  protected statusFilter = 'All';
  private currentPage = 1;
  private sessionToDelete: WorkoutSession | null = null;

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
        this.loading.set(false);
      },
      error: (err) => { this.error.set(err.error?.message ?? err.message); this.loading.set(false); },
    });
  }

  protected dateLabel(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
  }

  protected onStatus(value: string) { this.statusFilter = value; this.currentPage = 1; this.load(); }
  protected onPageChange(p: number) { this.currentPage = p; this.load(); }

  protected confirmDeleteSession(session: WorkoutSession, event: MouseEvent) {
    event.stopPropagation();
    this.sessionToDelete = session;
    this.confirmDialog.open({
      title: 'Delete session',
      message: `Delete "${session.observations || 'Workout session'}"? This action cannot be undone.`,
      confirmText: 'Delete',
      onConfirm: () => this.deleteSessionConfirmed(),
    });
  }

  protected deleteSessionConfirmed() {
    if (!this.sessionToDelete) return;
    this.sessionService.delete(this.sessionToDelete.id).subscribe({
      next: () => {
        this.toast.show('Session deleted');
        this.sessionToDelete = null;
        this.load();
      },
      error: (err) => {
        this.error.set(err.error?.message ?? err.message);
        this.sessionToDelete = null;
      },
    });
  }
}