import { Component, input } from '@angular/core';

@Component({
  selector: 'app-metric',
  standalone: true,
  template: `
    <div class="metric" [class.metric-accent]="accent()">
      <span>{{ label() }}</span>
      <strong>{{ value() }}</strong>
      <small>{{ note() }}</small>
    </div>
  `,
})
export class MetricComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly note = input<string>('');
  readonly accent = input<boolean>(false);
}