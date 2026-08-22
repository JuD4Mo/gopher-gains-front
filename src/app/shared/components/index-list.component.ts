import { Component, input, output } from '@angular/core';
import { SafeHtmlPipe } from '../safe-html.pipe';
import { ICONS } from '../icons';

export interface IndexEntry {
  num: string;
  main: string;
  sub: string;
  meta: string;
}

@Component({
  selector: 'app-index-list',
  standalone: true,
  imports: [SafeHtmlPipe],
  template: `
    <section class="panel index-panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">TRAINING INDEX</p>
          <h2>{{ title() }}</h2>
        </div>
        <span class="mono">{{ countLabel() }}</span>
      </div>
      @for (entry of entries(); track $index) {
        <button type="button" class="index-row" (click)="itemClick.emit($index)">
          <span class="index-num">{{ entry.num }}</span>
          <span class="index-main"><b>{{ entry.main }}</b><small>{{ entry.sub }}</small></span>
          @if (entry.meta) {
            <span class="index-meta">{{ entry.meta }}</span>
          }
          <span class="w-[15px] h-[15px] flex-shrink-0 [&>svg]:w-full [&>svg]:h-full" style="color: var(--color-muted);" [innerHTML]="icons.chevronRight | safeHtml" aria-hidden="true"></span>
        </button>
      }
    </section>
  `,
})
export class IndexListComponent {
  readonly title = input.required<string>();
  readonly entries = input.required<IndexEntry[]>();
  readonly countLabel = input<string>('');

  readonly itemClick = output<number>();

  protected readonly icons = ICONS;
}