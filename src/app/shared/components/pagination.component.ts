import { Component, computed, input, output } from '@angular/core';
import { TPipe } from '../../core/i18n/i18n';
import type { PaginationMeta } from '../../models/api-response.model';

@Component({
  selector: 'app-pagination',
  imports: [TPipe],
  template: `
    @if (meta().pageCount > 1) {
      <nav class="pages" [attr.aria-label]="'Pages' | t">
        <span class="note">{{ 'Page {page} of {count}. {total} in total.' | t: { page: meta().page, count: meta().pageCount, total: meta().totalCount } }}</span>
        <div>
          <button type="button" (click)="pageChange.emit(meta().page - 1)" [disabled]="meta().page <= 1">{{ 'Previous' | t }}</button>
          @for (p of pages(); track $index) {
            @if (p === -1) { <span aria-hidden="true">…</span> }
            @else { <button type="button" (click)="pageChange.emit(p)" [attr.aria-current]="p === meta().page ? 'page' : null" [attr.aria-label]="'Page {n}' | t: { n: p }">{{ p }}</button> }
          }
          <button type="button" (click)="pageChange.emit(meta().page + 1)" [disabled]="meta().page >= meta().pageCount">{{ 'Next' | t }}</button>
        </div>
      </nav>
    }
  `,
})
export class PaginationComponent {
  readonly meta = input.required<PaginationMeta>();
  readonly pageChange = output<number>();

  protected readonly pages = computed(() => {
    const m = this.meta();
    if (!m || m.pageCount <= 1) return [1];
    const current = m.page;
    const total = m.pageCount;
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const pages: number[] = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    if (start > 2) pages.push(-1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < total - 1) pages.push(-1);
    pages.push(total);
    return pages;
  });
}
