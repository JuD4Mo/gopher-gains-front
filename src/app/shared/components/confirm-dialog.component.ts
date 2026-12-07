import { Component, ElementRef, signal, viewChild } from '@angular/core';
import { TPipe } from '../../core/i18n/i18n';

interface ConfirmOptions { title: string; message: string; confirmText?: string; onConfirm: () => void; }

/** Native dialog: the browser traps focus and closes on Escape. */
@Component({
  selector: 'app-confirm-dialog',
  imports: [TPipe],
  template: `
    <dialog #dlg aria-labelledby="confirm-title" (click)="$event.target === dlg && cancel()">
      <div class="box">
        <h2 class="shout" id="confirm-title">{{ (state()?.title ?? '') | t }}</h2>
        <p>{{ (state()?.message ?? '') | t }}</p>
        <div class="acts">
          <button type="button" class="btn bad" (click)="confirm()">{{ (state()?.confirmText ?? 'Confirm') | t }}</button>
          <button type="button" class="btn line" (click)="cancel()">{{ 'Cancel' | t }}</button>
        </div>
      </div>
    </dialog>
  `,
})
export class ConfirmDialogComponent {
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  protected readonly state = signal<ConfirmOptions | null>(null);

  open(options: ConfirmOptions) {
    this.state.set(options);
    this.dlg().nativeElement.showModal();
  }

  protected confirm() {
    this.state()?.onConfirm();
    this.cancel();
  }

  protected cancel() { this.dlg().nativeElement.close(); }
}
