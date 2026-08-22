import { Component, input, output } from '@angular/core';
import { SafeHtmlPipe } from '../safe-html.pipe';
import { ICONS } from '../icons';

@Component({
  selector: 'app-search-field',
  standalone: true,
  imports: [SafeHtmlPipe],
  template: `
    <div class="search-field">
      <span class="w-4 h-4 flex-shrink-0 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.search | safeHtml" aria-hidden="true"></span>
      <input
        type="search"
        [value]="query()"
        (input)="queryChange.emit($any($event.target).value)"
        [placeholder]="placeholder()"
        [attr.aria-label]="placeholder()"
      />
    </div>
  `,
})
export class SearchFieldComponent {
  readonly query = input<string>('');
  readonly placeholder = input<string>('Search');
  readonly queryChange = output<string>();

  protected readonly icons = ICONS;
}