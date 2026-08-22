import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-filter-tabs',
  standalone: true,
  template: `
    <div class="filter-tabs" role="tablist">
      @for (option of options(); track option) {
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="option === selected()"
          [class.selected]="option === selected()"
          (click)="selectedChange.emit(option)"
        >{{ option }}</button>
      }
    </div>
  `,
})
export class FilterTabsComponent {
  readonly options = input.required<string[]>();
  readonly selected = input.required<string>();

  readonly selectedChange = output<string>();
}