import { Component, input } from '@angular/core';
import type { SessionStatus } from '../../models/api-response.model';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  template: `
    <span
      class="inline-flex items-center gap-1.5 px-2 py-1 rounded-[2px] text-[10px] font-mono font-semibold uppercase tracking-[0.1em] border"
      [style.color]="status() === 'finished' ? 'var(--color-success)' : 'var(--color-accent)'"
      [style.border-color]="status() === 'finished' ? 'color-mix(in srgb, var(--color-success) 35%, transparent)' : 'color-mix(in srgb, var(--color-accent) 35%, transparent)'"
      [style.background-color]="status() === 'finished' ? 'var(--color-success-dim)' : 'var(--color-accent-dim)'"
    >
      <span
        class="w-1.5 h-1.5 rounded-full flex-shrink-0"
        [style.background-color]="status() === 'finished' ? 'var(--color-success)' : 'var(--color-accent)'"
        [class.animate-pulse]="status() === 'in_progress'"
      ></span>
      {{ status() === 'in_progress' ? 'In Progress' : 'Finished' }}
    </span>
  `,
})
export class StatusBadgeComponent {
  readonly status = input.required<SessionStatus>();
}