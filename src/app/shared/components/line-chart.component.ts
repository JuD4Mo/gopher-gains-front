import { Component, computed, input, linkedSignal } from '@angular/core';
import { locale } from '../../core/i18n/i18n';
import type { SetUnit } from '../../models/exercise-set.model';
import { effortText, measureOf, valueOf, valueText, type ProgressPoint } from '../progress';
import { amount, decimal, fromKg, setText } from '../unit';

/**
 * The best set of each session as points joined by a line. The line is SVG
 * stretched to the box; points and labels are HTML on top, so text keeps its
 * size at any width. Tapping, hovering or focusing a point shows its numbers.
 */
@Component({
  selector: 'app-line-chart',
  template: `
    @if (shown(); as p) {
      <p class="chosen"><b class="num">@if (unit() === 'reps' || p.weight) { {{ decimal(fromKg(p.weight, p.weightUnit)) }}<small>{{ p.weightUnit ?? 'kg' }}</small> ×&ngsp;}{{ amount(p.reps, unit()) }}</b><span class="note">{{ effort(p) }}</span><span class="note">{{ day(p.date) }}</span></p>
    }
    <div class="plot">
      @for (g of guides(); track g.y) {
        <span class="guide" [style.top.%]="g.y"><span class="note">{{ g.label }}</span></span>
      }
      @if (dots().length > 1) {
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline [attr.points]="line()" />
        </svg>
      }
      @for (d of dots(); track d.p.sessionId; let i = $index; let last = $last) {
        <button type="button" class="dot" [class.last]="last" [class.on]="i === selected()"
          [style.left.%]="d.x" [style.top.%]="d.y" [attr.aria-label]="label(d.p)" [attr.aria-pressed]="i === selected()"
          (click)="selected.set(i)" (mouseenter)="selected.set(i)" (focus)="selected.set(i)"></button>
      }
    </div>
    @if (dots().length > 1) {
      <p class="ends"><span class="note">{{ day(points()[0].date) }}</span><span class="note">{{ day(points()[points().length - 1].date) }}</span></p>
    }
  `,
  styles: `
    :host { display: block; }
    .chosen { display: flex; flex-wrap: wrap; align-items: baseline; gap: 12px; margin: 0 0 10px; min-height: 1em; }
    .chosen .num { font-size: clamp(34px, 4vw, 56px); }
    .chosen .num small { font-size: .4em; font-weight: 600; padding: 0 .15em; }
    /* The left margin holds the weight labels, so they never sit on a point. */
    .plot { position: relative; height: clamp(200px, 26vw, 320px); border-bottom: 2px solid var(--ink); margin: 0 14px 0 84px; }
    .guide { position: absolute; left: -84px; right: -14px; border-top: 1px dashed var(--hair); }
    .guide .note { position: absolute; left: 0; top: -.75em; font-size: 13px; line-height: 1.5; background: var(--ground); padding-right: 6px; }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
    polyline { fill: none; stroke: var(--ink); stroke-width: 2.5px; vector-effect: non-scaling-stroke; stroke-linejoin: round; }
    .dot { position: absolute; width: 14px; height: 14px; margin: -7px 0 0 -7px; padding: 0; border-radius: 50%; border: 2.5px solid var(--ink); background: var(--ground); cursor: pointer; }
    .dot::before { content: ''; position: absolute; inset: -12px; } /* a bigger target for a finger */
    .dot.last { background: #304B37; border-color: #304B37; }
    :host-context([data-theme='dark']) .dot.last { background: var(--ink); border-color: var(--ink); }
    .dot.on { width: 20px; height: 20px; margin: -10px 0 0 -10px; }
    .dot:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
    .ends { display: flex; justify-content: space-between; margin: 8px 0 0 70px; }
    .ends .note { font-size: 13px; }
  `,
})
export class LineChartComponent {
  readonly points = input.required<ProgressPoint[]>();
  readonly unit = input<SetUnit>('reps');
  protected readonly amount = amount;
  protected readonly decimal = decimal;
  protected readonly fromKg = fromKg;
  protected effort(p: ProgressPoint): string { return effortText(p.rir, p.effortScale); }
  /** What the height of a point stands for. */
  private readonly measure = computed(() => measureOf(this.points(), this.unit()));
  private value(p: ProgressPoint): number { return valueOf(p, this.measure()); }
  /** The point whose numbers show above the chart; the last one until another is picked. */
  protected readonly selected = linkedSignal(() => this.points().length - 1);
  protected readonly shown = computed(() => this.points()[this.selected()] ?? null);

  /** Range of the values, with room above and below; a flat line sits in the middle. */
  private readonly range = computed(() => {
    const ws = this.points().map((p) => this.value(p));
    const lo = Math.min(...ws), hi = Math.max(...ws);
    const pad = hi === lo ? 5 : (hi - lo) * 0.15;
    return { lo: lo - pad, hi: hi + pad, min: lo, max: hi };
  });

  protected readonly dots = computed(() => {
    const pts = this.points();
    const { lo, hi } = this.range();
    const n = pts.length;
    return pts.map((p, i) => ({ p, x: n === 1 ? 50 : (i / (n - 1)) * 100, y: 100 - ((this.value(p) - lo) / (hi - lo)) * 100 }));
  });

  protected readonly line = computed(() => this.dots().map((d) => `${d.x},${d.y}`).join(' '));

  /** Lines at the lowest and highest best set. */
  protected readonly guides = computed(() => {
    if (!this.points().length) return [];
    const { lo, hi, min, max } = this.range();
    const y = (w: number) => 100 - ((w - lo) / (hi - lo)) * 100;
    return (min === max ? [max] : [max, min]).map((w) => ({ y: y(w), label: valueText(w, this.measure()) }));
  });

  protected day(iso: string): string {
    const d = new Date(iso);
    return isNaN(d.getTime()) ? '—' : d.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
  }

  protected label(p: ProgressPoint): string { return `${setText(p.weight, p.reps, this.unit(), p.weightUnit)} ${this.effort(p)}, ${this.day(p.date)}`; }
}
