import { Injectable, signal } from '@angular/core';

export interface Toast {
  text: string;
  type: 'success' | 'error';
  /** A button in the toast, such as Undo. */
  action?: { label: string; run: () => void };
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly _message = signal<Toast | null>(null);
  readonly message = this._message.asReadonly();

  private timer: ReturnType<typeof setTimeout> | undefined;

  show(text: string, type: 'success' | 'error' = 'success') { this.set({ text, type }, 3000); }

  /** Says what was deleted, with time to take it back. */
  undo(text: string, run: () => Promise<unknown>) {
    this.set({ text, type: 'success', action: { label: 'Undo', run: () => {
      this.set(null);
      run().catch(() => this.show('It could not be undone.', 'error'));
    } } }, 8000);
  }

  private set(toast: Toast | null, ms = 0) {
    clearTimeout(this.timer); // of the one before, or it would take this one away early
    this._message.set(toast);
    if (toast) this.timer = setTimeout(() => this._message.set(null), ms);
  }
}
