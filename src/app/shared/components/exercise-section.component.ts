import { Component, input, output } from '@angular/core';
import { MuscleGroupBadgeComponent } from './muscle-group-badge.component';
import type { ExerciseSet } from '../../models/exercise-set.model';
import type { Exercise } from '../../models/exercise.model';
import { SafeHtmlPipe } from '../safe-html.pipe';
import { ICONS } from '../icons';

@Component({
  selector: 'app-exercise-section',
  standalone: true,
  imports: [MuscleGroupBadgeComponent, SafeHtmlPipe],
  template: `
    <div class="rounded-none border overflow-hidden" style="border-color: var(--color-border); background-color: var(--color-card);">
      <div class="flex items-start justify-between gap-4 px-5 pt-5 pb-3"
        style="border-left: 2px solid var(--color-accent);">
        <div>
          <h3 class="font-display font-semibold text-lg leading-none" style="color: var(--color-text);">{{ exercise().name }}</h3>
          @if (exercise().muscleGroup) {
            <div class="mt-2">
              <app-muscle-group-badge [group]="exercise().muscleGroup" />
            </div>
          }
        </div>
        @if (showBadge()) {
          <span class="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] flex-shrink-0 mt-0.5" style="color: var(--color-accent);">
            {{ setsCount() }} sets
          </span>
        }
      </div>

      @if (sets().length === 0) {
        <p class="text-sm px-5 pb-5" style="color: var(--color-faint);">No sets logged yet</p>
      } @else {
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr>
                <th class="table-header-cell w-14">Set</th>
                <th class="table-header-cell text-right">Weight</th>
                <th class="table-header-cell text-right">Reps</th>
                <th class="table-header-cell text-right">RIR</th>
                @if (showDelete()) {
                  <th class="table-header-cell text-center w-12">Action</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (s of sets(); track s.id; let i = $index) {
                <tr class="table-row group">
                  <td class="table-cell"><span class="font-mono text-[12px] font-medium" style="color: var(--color-faint);">{{ pad(i + 1) }}</span></td>
                  <td class="table-cell text-right font-mono font-semibold" style="color: var(--color-text); font-variant-numeric: tabular-nums;">{{ s.weight }} kg</td>
                  <td class="table-cell text-right font-mono font-semibold" style="color: var(--color-text); font-variant-numeric: tabular-nums;">{{ s.repetitions }}</td>
                  <td class="table-cell text-right font-mono" style="color: var(--color-muted); font-variant-numeric: tabular-nums;">{{ s.rir }}</td>
                  @if (showDelete()) {
                    <td class="table-cell text-center">
                      <button
                        (click)="deleteSet.emit(s.id)"
                        class="text-muted hover:text-danger p-1 rounded-[2px] opacity-40 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                        title="Delete set"
                        aria-label="Delete set {{ i + 1 }}"
                      >
                        <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.trash | safeHtml"></span>
                      </button>
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
})
export class ExerciseSectionComponent {
  readonly exercise = input.required<Exercise>();
  readonly sets = input.required<ExerciseSet[]>();
  readonly showBadge = input<boolean>(true);
  readonly showDelete = input<boolean>(false);

  readonly deleteSet = output<number>();

  protected readonly icons = ICONS;
  protected readonly setsCount = () => this.sets().length;
  protected readonly pad = (n: number) => String(n).padStart(2, '0');
}