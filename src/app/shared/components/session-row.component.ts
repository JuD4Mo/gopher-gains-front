import { Component, input, output } from '@angular/core';
import { SafeHtmlPipe } from '../safe-html.pipe';
import { ICONS } from '../icons';

@Component({
  selector: 'app-session-row',
  standalone: true,
  imports: [SafeHtmlPipe],
  template: `
    <button class="session-row" (click)="rowClick.emit()">
      <span class="date"><small>{{ day() }}</small><strong>{{ date() }}</strong></span>
      <span class="session-info"><b>{{ name() }}</b><small>{{ detail() }}</small></span>
      <span class="session-time">
        @if (done()) {
          <span class="complete">
            <span class="w-3.5 h-3.5 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.check | safeHtml" aria-hidden="true"></span>
            Done
          </span>
        } @else {
          {{ time() }}
        }
      </span>
      @if (showChevron()) {
        <span class="w-4 h-4 flex-shrink-0 [&>svg]:w-full [&>svg]:h-full" style="color: var(--color-muted);" [innerHTML]="icons.chevronRight | safeHtml" aria-hidden="true"></span>
      }
    </button>
  `,
})
export class SessionRowComponent {
  readonly day = input<string>('');
  readonly date = input<string>('');
  readonly name = input.required<string>();
  readonly detail = input<string>('');
  readonly time = input<string>('—');
  readonly done = input<boolean>(false);
  readonly showChevron = input<boolean>(true);

  readonly rowClick = output<void>();

  protected readonly icons = ICONS;
}