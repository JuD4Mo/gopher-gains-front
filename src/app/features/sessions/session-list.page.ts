import { Component, DestroyRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { SessionService } from '../../services/session.service';
import { UserService } from '../../services/user.service';
import type { PaginationMeta } from '../../models/api-response.model';
import type { WorkoutSession } from '../../models/session.model';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { EmptyComponent, ErrorComponent, LoadingComponent, PageHeadComponent, TabsComponent } from '../../shared/components/ui';
import { apiMessage, dayLabel, minutesOf } from '../../shared/format';
import { ToastService } from '../../shared/services/toast.service';
import { TrashService } from '../../core/offline/trash';
import { trashKey } from '../../core/offline/local-db';
import { SessionCalendarComponent, thisMonth } from './session-calendar.component';
import { TPipe, t, plural } from '../../core/i18n/i18n';

@Component({
  selector: 'app-session-list',
  imports: [TPipe, RouterLink, PageHeadComponent, TabsComponent, LoadingComponent, ErrorComponent, EmptyComponent, PaginationComponent, ConfirmDialogComponent, SessionCalendarComponent],
  template: `
    <div class="sheet">
      <app-page-head title="Sessions" art="peaks" [note]="plural(total(), '{n} session.', '{n} sessions.')"><a routerLink="/sessions/new" class="btn">{{ 'New session' | t }}</a></app-page-head>
      <div class="bar"><app-tabs label="View" [options]="views" [selected]="view()" (selectedChange)="go($event, month())" /><app-tabs label="Status" [options]="statuses" [selected]="status()" (selectedChange)="onStatus($event)" /></div>
      <app-error [message]="error()" />
      @if (view() === 'Calendar') {
        <app-session-calendar [month]="month()" [status]="apiStatus()" [names]="names()" [version]="version()" (monthChange)="go('Calendar', $event)" (remove)="confirmDelete($event)" />
      }
      @else if (loading()) { <app-loading /> }
      @else if (sessions().length === 0 && !error()) {
        <app-empty title="No dates" [message]="status() === 'All' ? 'Start a workout to put the first one up.' : 'No sessions with this status.'" art="devil"><a routerLink="/sessions/new" class="btn">{{ 'New session' | t }}</a></app-empty>
      } @else {
        <div class="gigs">
          @for (s of sessions(); track s.id) {
            <article class="gig">
              <a [routerLink]="['/sessions', s.id]">
                <span class="day">{{ dayLabel(s.startTime) }}</span>
                <span class="what">{{ short(s.observations) }}</span>
                @if (auth.isAdmin()) { <span class="who">{{ names()[s.userId] ?? ('User {n}' | t: { n: s.userId }) }}</span> }
                <span class="how">
                  @if (s.status === 'in_progress') { <span class="live">{{ 'Open' | t }}</span> }
                  @else if (mins(s.startTime, s.endTime); as m) { {{ m }} min } @else { {{ 'Finished' | t }} }
                </span>
              </a>
              <button type="button" class="link bad" (click)="confirmDelete(s)" [attr.aria-label]="'Delete {name}' | t: { name: short(s.observations) }">{{ 'Delete' | t }}</button>
            </article>
          }
        </div>
        <app-pagination [meta]="pagination()" (pageChange)="onPage($event)" />
      }
    </div>
    <app-confirm-dialog />
  `,
  styles: `
    .gigs { columns: 2; column-gap: clamp(28px, 4vw, 76px); border-top: 2px solid var(--ink); padding-top: 14px; }
    .gig { break-inside: avoid; display: flex; align-items: center; gap: 14px; }
    .gig a { flex: 1; min-width: 0; display: block; min-height: 46px; padding: 7px 0; font-stretch: 64%; font-weight: 700; text-transform: uppercase; font-size: clamp(23px, 2vw, 32px); line-height: 1.12; overflow-wrap: anywhere; }
    .gig a > span + span::before { content: ' \\2013\\00a0'; }
    .day { font-weight: 900; white-space: nowrap; }
    .what { font-weight: 900; }
    .who { font-weight: 500; }
    .how { font-weight: 500; white-space: nowrap; }
    .how .live { font-weight: 900; }
    .gig a:hover { background: var(--field); color: var(--on-field); box-shadow: -10px 0 0 var(--field), 6px 0 0 var(--field); }
    .gig a:hover .live { color: inherit; }
    @media (max-width: 960px) { .gigs { columns: 1; } }
  `,
})
export class SessionListPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly sessionService = inject(SessionService);
  private readonly userService = inject(UserService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  private readonly dialog = viewChild.required(ConfirmDialogComponent);

  protected readonly dayLabel = dayLabel;
  protected readonly mins = minutesOf;
  protected short(text: string | null): string {
    if (!text) return t('Workout session');
    return text.length > 80 ? text.slice(0, 78).trimEnd() + '…' : text;
  }
  protected readonly plural = plural;
  protected readonly views = ['List', 'Calendar'];
  /** In the address, so going back from a session returns to the same month. */
  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected readonly view = computed(() => (this.params().get('view') === 'calendar' ? 'Calendar' : 'List'));
  protected readonly month = computed(() => { const m = this.params().get('month') ?? ''; return /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : thisMonth(); });
  protected readonly version = signal(0);
  protected readonly apiStatus = computed(() => (this.status() === 'All' ? undefined : this.status() === 'Finished' ? 'finished' : 'in_progress'));
  protected readonly statuses = ['All', 'In progress', 'Finished'];
  protected readonly sessions = signal<WorkoutSession[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly pagination = signal<PaginationMeta>({ page: 1, perPage: 10, pageCount: 0, totalCount: 0 });
  protected readonly total = signal(0);
  protected readonly names = signal<Record<number, string>>({});
  protected readonly status = signal('All');
  private page = 1;

  ngOnInit() {
    if (this.auth.isAdmin()) this.userService.getAll({ limit: 100 }).pipe(takeUntilDestroyed(this.destroyRef), catchError(() => of(null)))
      .subscribe((res) => this.names.set(Object.fromEntries((res?.data ?? []).map((u) => [u.id, `${u.name} ${u.lastName}`]))));
    this.load();
  }

  private load() {
    this.loading.set(true); this.error.set(null);
    this.sessionService.getAll({
      status: this.apiStatus(),
      page: this.page,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.sessions.set(res.data);
        if (res.meta) { this.pagination.set(res.meta); this.total.set(res.meta.totalCount); }
        this.loading.set(false);
      },
      error: (err) => { this.error.set(apiMessage(err)); this.loading.set(false); },
    });
  }

  protected go(view: string, month: string) {
    const calendar = view === 'Calendar';
    this.router.navigate([], { queryParams: calendar ? { view: 'calendar', month } : {}, replaceUrl: calendar === (this.view() === 'Calendar') });
  }
  protected onStatus(v: string) { this.status.set(v); this.page = 1; this.load(); }
  protected onPage(p: number) { this.page = p; this.load(); }

  private readonly trash = inject(TrashService);

  private refresh() { this.version.update((v) => v + 1); this.load(); }

  protected confirmDelete(s: WorkoutSession) {
    const name = s.observations || t('Workout session'), guest = this.auth.guest();
    this.dialog().open({
      title: 'Delete it?',
      message: guest ? t('"{name}" and all its sets go to the trash. You can bring it back for 30 days.', { name }) : t('"{name}" and all its sets will be deleted. This cannot be undone.', { name }),
      confirmText: 'Delete session',
      onConfirm: () => this.sessionService.delete(s.id).subscribe({
        next: () => {
          this.refresh();
          if (!guest) { this.toast.show('Session deleted'); return; }
          this.toast.undo('Session deleted', async () => { await this.trash.restore(trashKey('session', s.clientId!)); this.refresh(); });
        },
        error: (err) => this.error.set(apiMessage(err)),
      }),
    });
  }
}
