import { Component, inject } from '@angular/core';
import { TPipe } from '../../core/i18n/i18n';
import { ToastService } from '../services/toast.service';

@Component({
  selector: 'app-toast',
  imports: [TPipe],
  template: `<div aria-live="polite">@if (toast.message(); as m) { <div class="toast" [class.bad]="m.type === 'error'">{{ m.text | t }}@if (m.action; as a) { <button type="button" (click)="a.run()">{{ a.label | t }}</button> }</div> }</div>`,
})
export class ToastComponent {
  protected readonly toast = inject(ToastService);
}
