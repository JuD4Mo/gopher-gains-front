import { Component, inject } from '@angular/core';
import { ToastService } from '../services/toast.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  template: `
    @if (toastService.message(); as m) {
      <div
        class="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3.5 rounded-none text-sm font-medium animate-slide-up max-w-sm border"
        style="box-shadow: 0 12px 40px -14px rgba(34,40,43,0.28);"
        [style.background-color]="'var(--color-card)'"
        [style.border-color]="m.type === 'success' ? 'color-mix(in srgb, var(--color-success) 40%, transparent)' : 'color-mix(in srgb, var(--color-danger) 40%, transparent)'"
        role="alert"
        aria-live="polite"
      >
        <span
          class="w-8 h-8 rounded-none flex items-center justify-center flex-shrink-0"
          [style.background-color]="m.type === 'success' ? 'var(--color-success-dim)' : 'var(--color-danger-dim)'"
          [style.color]="m.type === 'success' ? 'var(--color-success)' : 'var(--color-danger)'"
        >
          @if (m.type === 'success') {
            <svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          } @else {
            <svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          }
        </span>
        <span class="font-mono text-[12px] uppercase tracking-wide" style="color: var(--color-text);">{{ m.text }}</span>
      </div>
    }
  `,
})
export class ToastComponent {
  protected readonly toastService = inject(ToastService);
}