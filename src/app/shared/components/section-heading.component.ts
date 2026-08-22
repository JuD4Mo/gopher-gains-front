import { Component, input, output } from '@angular/core';
import { SafeHtmlPipe } from '../safe-html.pipe';
import { ICONS } from '../icons';

@Component({
  selector: 'app-section-heading',
  standalone: true,
  imports: [SafeHtmlPipe],
  template: `
    <div class="section-heading">
      <div>
        <p class="eyebrow">{{ eyebrow() }}</p>
        <h1>{{ title() }}</h1>
      </div>
      @if (action()) {
        <button class="button secondary" (click)="actionClick.emit()">
          {{ action() }}
          @if (showArrow()) {
            <span class="w-3.5 h-3.5 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.arrowUpRight | safeHtml" aria-hidden="true"></span>
          }
        </button>
      }
    </div>
  `,
})
export class SectionHeadingComponent {
  readonly eyebrow = input.required<string>();
  readonly title = input.required<string>();
  readonly action = input<string>('');
  readonly showArrow = input<boolean>(true);

  readonly actionClick = output<void>();

  protected readonly icons = ICONS;
}