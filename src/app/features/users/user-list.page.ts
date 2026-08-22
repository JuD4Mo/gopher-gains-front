import { Component, inject, signal, OnInit, DestroyRef } from '@angular/core';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { SearchFieldComponent } from '../../shared/components/search-field.component';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { IndexListComponent, type IndexEntry } from '../../shared/components/index-list.component';
import { UserService } from '../../services/user.service';
import type { User } from '../../models/user.model';
import type { PaginationMeta } from '../../models/api-response.model';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [
    LoadingSpinnerComponent, EmptyStateComponent, PaginationComponent,
    ErrorMessageComponent, SearchFieldComponent, SectionHeadingComponent, IndexListComponent,
  ],
  template: `
    <div class="page animate-fade-in">
      <app-section-heading
        [eyebrow]="'MEMBERS · ' + totalCount() + ' TOTAL'"
        title="Users"
        action="New user"
        (actionClick)="go('/users/new')"
      />

      <div class="toolbar">
        <app-search-field [query]="nameFilter" placeholder="Search users" (queryChange)="onSearch($event)" />
      </div>

      @if (loading()) { <app-loading-spinner /> }
      @else if (error()) { <app-error-message [message]="error()" /> }
      @else if (users().length === 0) {
        <div class="panel">
          <app-empty-state [icon]="emptyBoxIcon" title="No users yet" message="Register your first user." />
        </div>
      } @else {
        <app-index-list
          title="Technical roster"
          [entries]="entries()"
          [countLabel]="totalCount() + ' TOTAL'"
          (itemClick)="onSelect($event)"
        />
        <div class="pt-5">
          <app-pagination [meta]="pagination()" (pageChange)="onPageChange($event)" />
        </div>
      }
    </div>
  `,
})
export class UserListPage implements OnInit {
  private readonly userService = inject(UserService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly users = signal<User[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly pagination = signal<PaginationMeta>({ page: 1, perPage: 10, pageCount: 0, totalCount: 0 });
  protected readonly totalCount = signal(0);

  protected readonly emptyBoxIcon = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><polyline points="3 7 12 11 21 7"/><line x1="12" y1="11" x2="12" y2="21"/>
    </svg>`;

  protected nameFilter = '';
  private currentPage = 1;

  protected entries = signal<IndexEntry[]>([]);

  protected go(url: string): void { this.router.navigateByUrl(url); }

  ngOnInit() { this.load(); }

  private load() {
    this.loading.set(true); this.error.set(null);
    this.userService.getAll({ name: this.nameFilter || undefined, page: this.currentPage })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (res) => {
          this.users.set(res.data);
          if (res.meta) { this.pagination.set(res.meta); this.totalCount.set(res.meta.totalCount); }
          this.entries.set(res.data.map((u) => ({
            num: String(u.id).padStart(2, '0'),
            main: `${u.name} ${u.lastName}`,
            sub: u.role === 'admin' ? 'Administrator' : 'Member',
            meta: this.joined(u),
          })));
          this.loading.set(false);
        },
        error: (err) => { this.error.set(err.error?.message ?? err.message); this.loading.set(false); },
      });
  }

  private joined(u: User): string {
    if (!u.createdAt) return '—';
    const d = new Date(u.createdAt);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
  }

  protected onSelect(index: number): void {
    const user = this.users()[index];
    if (user) this.router.navigate(['/users', user.id]);
  }

  protected onSearch(value: string) { this.nameFilter = value; this.currentPage = 1; this.load(); }
  protected onPageChange(p: number) { this.currentPage = p; this.load(); }
}