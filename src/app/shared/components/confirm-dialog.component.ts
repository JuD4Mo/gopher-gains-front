import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  template: `
    @if (visible()) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center p-4"
        style="background-color: rgba(0,0,0,0.65);"
        (click)="cancel()"
        role="dialog"
        [attr.aria-label]="title()"
        aria-modal="true"
      >
        <div
          class="w-full max-w-md rounded-none border animate-slide-up overflow-hidden"
          style="background-color: var(--color-card); border-color: var(--color-border); box-shadow: 0 12px 40px -14px rgba(34,40,43,0.28);"
          (click)="$event.stopPropagation()"
        >
          <div class="px-6 py-5" style="border-bottom: 1px solid var(--color-border);">
            <p class="eyebrow mb-2">Confirm</p>
            <h3 class="font-display font-semibold text-lg leading-tight" style="color: var(--color-text);">{{ title() }}</h3>
          </div>
          <div class="px-6 py-5">
            <p class="text-sm" style="color: var(--color-muted);">{{ message() }}</p>
            <div class="flex items-center justify-end gap-3 mt-6">
              <button (click)="cancel()" class="btn-secondary">Cancel</button>
              <button (click)="confirm()" class="btn-danger">{{ confirmText() }}</button>
            </div>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  private readonly state = signal<{
    title: string;
    message: string;
    confirmText: string;
    onConfirm: () => void;
  } | null>(null);

  protected readonly visible = () => this.state() !== null;
  protected readonly title = () => this.state()?.title ?? '';
  protected readonly message = () => this.state()?.message ?? '';
  protected readonly confirmText = () => this.state()?.confirmText ?? 'Confirm';

  open(options: { title: string; message: string; confirmText?: string; onConfirm: () => void }) {
    this.state.set({ title: options.title, message: options.message, confirmText: options.confirmText ?? 'Confirm', onConfirm: options.onConfirm });
  }

  protected confirm() {
    this.state()?.onConfirm();
    this.state.set(null);
  }

  protected cancel() {
    this.state.set(null);
  }
}