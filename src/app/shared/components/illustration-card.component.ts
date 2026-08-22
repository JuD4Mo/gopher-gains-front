import { Component, input } from '@angular/core';

@Component({
  selector: 'app-illustration-card',
  standalone: true,
  template: `
    <div class="illustration-card" role="img" [attr.aria-label]="alt()">
      <div class="topo-line">{{ topo() }}</div>
      <div class="mountain" aria-hidden="true">&#9650;</div>
      <p>{{ caption() }}<br /><strong>{{ strong() }}</strong></p>
    </div>
  `,
})
export class IllustrationCardComponent {
  readonly topo = input<string>('EST. 2024 / KEEP MOVING');
  readonly caption = input<string>('THE WORK');
  readonly strong = input<string>('IS THE WAY');
  readonly alt = input<string>('Illustration placeholder');
}