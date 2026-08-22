import { Component, input } from '@angular/core';

@Component({
  selector: 'app-error-message',
  standalone: true,
  template: `
    @if (message()) {
      <div class="rounded-none text-sm px-4 py-3 border" role="alert"
        style="background-color: var(--color-danger-dim); border-color: color-mix(in srgb, var(--color-danger) 30%, transparent); color: var(--color-danger);">
        {{ message() }}
      </div>
    }
  `,
})
export class ErrorMessageComponent {
  readonly message = input<string | null>(null);
}