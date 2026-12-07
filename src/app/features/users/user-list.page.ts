import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { UserService } from '../../services/user.service';
import type { PaginationMeta } from '../../models/api-response.model';
import type { User } from '../../models/user.model';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { EmptyComponent, ErrorComponent, FindComponent, LoadingComponent, PageHeadComponent } from '../../shared/components/ui';
import { apiMessage, fullDate } from '../../shared/format';
import { TPipe, plural } from '../../core/i18n/i18n';

@Component({
  selector: 'app-user-list',
  imports: [TPipe, RouterLink, PageHeadComponent, FindComponent, LoadingComponent, ErrorComponent, EmptyComponent, PaginationComponent],
  template: `
    <div class="sheet">
      <app-page-head title="Users" art="halves" [note]="plural(total(), '{n} member.', '{n} members.')"><a routerLink="/users/new" class="btn">{{ 'New user' | t }}</a></app-page-head>
      <div class="bar"><app-find [query]="name()" placeholder="Search by first name" (queryChange)="onSearch($event)" /></div>
      @if (loading()) { <app-loading /> }
      @else if (error()) { <app-error [message]="error()" /> }
      @else if (users().length === 0) {
        @if (name()) { <app-empty title="No match" message="Nobody has that first name." art="web" /> }
        @else { <app-empty title="Nobody yet" message="Register the first member."><a routerLink="/users/new" class="btn">{{ 'New user' | t }}</a></app-empty> }
      } @else {
        <div class="roll">
          @for (u of users(); track u.id) {
            <a [routerLink]="['/users', u.id]"><span class="name">{{ u.name }} {{ u.lastName }}</span><span class="note">{{ u.email }}</span><span class="note">{{ 'Joined {date}' | t: { date: fullDate(u.createdAt) } }}</span></a>
          }
        </div>
        <app-pagination [meta]="pagination()" (pageChange)="onPage($event)" />
      }
    </div>
  `,
  styles: `
    .roll { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: clamp(24px, 5vw, 90px); border-top: 2px solid var(--ink); }
    .roll a { display: grid; gap: 3px; padding: 22px 0; border-bottom: 1px solid var(--hair); overflow-wrap: anywhere; transition: padding .22s var(--ease), background .18s; }
    .roll .name { font-size: clamp(24px, 2.9vw, 44px); padding-bottom: 5px; }
    .roll a:hover { background: var(--field); color: var(--on-field); padding-left: 18px; }
    .roll a:hover .note { color: var(--on-field-soft); }
    @media (max-width: 720px) { .roll { grid-template-columns: 1fr; } }
  `,
})
export class UserListPage implements OnInit {
  protected readonly plural = plural;
  private readonly userService = inject(UserService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly fullDate = fullDate;
  protected readonly users = signal<User[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly pagination = signal<PaginationMeta>({ page: 1, perPage: 10, pageCount: 0, totalCount: 0 });
  protected readonly total = signal(0);
  protected readonly name = signal('');
  private page = 1;
  private request = 0;

  ngOnInit() { this.load(); }

  private load() {
    const request = ++this.request;
    this.error.set(null);
    this.userService.getAll({ name: this.name() || undefined, page: this.page }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        if (request !== this.request) return;
        this.users.set(res.data);
        if (res.meta) { this.pagination.set(res.meta); this.total.set(res.meta.totalCount); }
        this.loading.set(false);
      },
      error: (err) => { if (request === this.request) { this.error.set(apiMessage(err)); this.loading.set(false); } },
    });
  }

  protected onSearch(v: string) { this.name.set(v); this.page = 1; this.load(); }
  protected onPage(p: number) { this.page = p; this.load(); }
}
