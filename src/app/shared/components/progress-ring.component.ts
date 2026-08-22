import { Component, input } from '@angular/core';
import { SafeHtmlPipe } from '../safe-html.pipe';

@Component({
  selector: 'app-progress-ring',
  standalone: true,
  imports: [SafeHtmlPipe],
  template: `
    <div class="panel progress-panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">{{ eyebrow() }}</p>
          <h2>{{ title() }}</h2>
        </div>
        @if (icon()) {
          <span class="w-[21px] h-[21px] [&>svg]:w-full [&>svg]:h-full" style="color: var(--color-accent);" [innerHTML]="icon() | safeHtml" aria-hidden="true"></span>
        }
      </div>
      <div class="progress-ring"><div><strong>{{ value() }}</strong><small>{{ label() }}</small></div></div>
      <div class="progress-legend">
        <span><i class="dot blue"></i>{{ legendLeft() }}</span>
        <span><i class="dot muted"></i>{{ legendRight() }}</span>
      </div>
    </div>
  `,
})
export class ProgressRingComponent {
  readonly eyebrow = input<string>('CYCLE PROGRESS');
  readonly title = input<string>('Consistency');
  readonly icon = input<string>('');
  readonly value = input.required<string>();
  readonly label = input<string>('');
  readonly legendLeft = input<string>('Trained');
  readonly legendRight = input<string>('Rest');
}