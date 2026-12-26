import { Component, computed, input, linkedSignal } from '@angular/core';
import { TPipe, locale, plural, t } from '../../core/i18n/i18n';
import { number } from '../format';
import type { Week } from '../sets';

interface Block { title: string; value: string; unit: string; change: string; bars: { height: number; label: string }[]; }

/**
 * Effective sets and tonnage week by week, one above the other's scale. Both
 * show the week picked by tapping, hovering or focusing a bar.
 */
@Component({
  selector: 'app-weekly-volume',
  imports: [TPipe],
  template: `
    <p class="note when">{{ when() }}</p>
    <div class="two">
      @for (b of blocks(); track b.title) {
        <div>
          <h3 class="name">{{ b.title | t }}</h3>
          <p class="big"><b class="num">{{ b.value }}<small>{{ b.unit }}</small></b><span class="note">{{ b.change }}</span></p>
          <div class="columns">
            @for (bar of b.bars; track $index) {
              <button type="button" [class.on]="$index === picked()" [attr.aria-label]="bar.label" [attr.aria-pressed]="$index === picked()"
                (click)="picked.set($index)" (mouseenter)="picked.set($index)" (focus)="picked.set($index)"><i [style.height.%]="bar.height"></i></button>
            }
          </div>
          <p class="ends note"><span>{{ day(weeks()[0].start) }}</span><span>{{ 'This week' | t }}</span></p>
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .when { margin: 8px 0 14px; }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 34px clamp(28px, 5vw, 80px); }
    h3 { font-size: 20px; margin: 0 0 8px; }
    .big { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 14px; margin: 0 0 14px; }
    .big .num { font-size: clamp(40px, 4.6vw, 64px); } .big small { font-size: .4em; font-weight: 600; padding-left: .2em; }
    .columns { display: flex; align-items: stretch; height: clamp(120px, 14vw, 180px); border-bottom: 2px solid var(--ink); }
    /* The whole column answers to a finger, also in a week without training. */
    .columns button { flex: 1; min-width: 0; display: flex; align-items: flex-end; padding: 0 1.2%; }
    .columns i { display: block; width: 100%; background: var(--edge); }
    .columns .on i { background: var(--ink); }
    .columns .on { box-shadow: inset 0 -5px 0 var(--ink); }
    .columns button:focus-visible { outline-offset: -3px; }
    .ends { display: flex; justify-content: space-between; margin: 6px 0 0; font-size: 13px; }
    @media (max-width: 720px) { .two { grid-template-columns: 1fr; } }
  `,
})
export class WeeklyVolumeComponent {
  /** Oldest first; the last one is this week. */
  readonly weeks = input.required<Week[]>();
  protected readonly picked = linkedSignal(() => this.weeks().length - 1);

  protected readonly when = computed(() => {
    const w = this.weeks()[this.picked()];
    const end = new Date(w.start.getFullYear(), w.start.getMonth(), w.start.getDate() + 6);
    const range = t('{from} to {to}', { from: this.day(w.start), to: this.day(end) });
    return this.picked() === this.weeks().length - 1 ? `${t('This week')}, ${range}` : range;
  });

  protected readonly blocks = computed<Block[]>(() => {
    const weeks = this.weeks(), i = this.picked(), w = weeks[i], before = weeks[i - 1];
    const block = (title: string, of: (w: Week) => number, unit: string, words: (n: number) => string): Block => {
      const most = Math.max(1, ...weeks.map(of));
      const diff = before ? Math.round(of(w)) - Math.round(of(before)) : 0;
      return {
        title, value: number(of(w)), unit,
        change: !before ? '' : diff === 0 ? t('Same as the week before') : t('{change} than the week before', { change: `${diff > 0 ? '+' : '−'}${words(Math.abs(diff))}` }),
        bars: weeks.map((x) => ({ height: (of(x) / most) * 100, label: `${this.day(x.start)}: ${words(of(x))}` })),
      };
    };
    return [
      block('Effective sets', (x) => x.sets, '', (n) => plural(n, '{n} set', '{n} sets')),
      block('Tonnage', (x) => x.kg, 'kg', (n) => `${number(n)} kg`),
    ];
  });

  protected day(d: Date): string { return d.toLocaleDateString(locale, { month: 'short', day: 'numeric' }); }
}
