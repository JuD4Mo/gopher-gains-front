import { Component, input, computed } from '@angular/core';
import type { MuscleGroup } from '../../models/api-response.model';

const MUSCLE_VAR: Record<MuscleGroup, string> = {
  chest: 'var(--muscle-chest)',
  back:  'var(--muscle-back)',
  legs:  'var(--muscle-legs)',
  arms:  'var(--muscle-arms)',
  delts: 'var(--muscle-delts)',
  abs:   'var(--muscle-abs)',
};

@Component({
  selector: 'app-muscle-group-badge',
  standalone: true,
  template: `
    <span class="tag">
      <span class="w-1.5 h-1.5 rounded-[1px] flex-shrink-0" [style.background-color]="dotColor()" aria-hidden="true"></span>
      <span class="uppercase">{{ group() }}</span>
    </span>
  `,
})
export class MuscleGroupBadgeComponent {
  readonly group = input.required<MuscleGroup>();
  protected readonly dotColor = computed(() => MUSCLE_VAR[this.group()] ?? 'var(--muscle-muted)');
}