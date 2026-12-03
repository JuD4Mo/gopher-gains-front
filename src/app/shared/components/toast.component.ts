import { Component, inject } from '@angular/core';
import { ToastService } from '../services/toast.service';

@Component({
  selector: 'app-toast',
  template: `<div aria-live="polite">@if (toast.message(); as m) { <div class="toast" [class.bad]="m.type === 'error'">{{ m.text }}</div> }</div>`,
})
export class ToastComponent {
  protected readonly toast = inject(ToastService);
}
