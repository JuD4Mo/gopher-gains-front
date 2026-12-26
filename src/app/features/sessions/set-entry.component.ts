import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EffortService, convert, type EffortScale } from '../../core/services/effort.service';
import { TPipe } from '../../core/i18n/i18n';
import type { SetUnit, Side, WeightUnit } from '../../models/exercise-set.model';
import { closeKeyboard } from '../../shared/keyboard';
import { MOST, MOST_KG, decimal, fromKg, parseDecimal, rememberWeightUnit, toKg } from '../../shared/unit';

/** weight: always kilos, weightUnit is how it was written. side: the side logged, for an exercise logged by side; null otherwise. */
export interface SetValues { weight: number; repetitions: number; rir: number | null; toFailure: boolean; scale: EffortScale; side?: Side | null; warmup: boolean; weightUnit: WeightUnit; }

export const NO_VALUES: SetValues = { weight: 0, repetitions: 0, rir: null, toFailure: false, scale: 'RIR', side: null, warmup: false, weightUnit: 'kg' };

/** Between 0 and 10, in halves. */
const clamp = (n: number): number => Math.min(10, Math.max(0, Math.round(n * 2) / 2));

/** Weight, reps (or seconds) and effort with big targets. Enter saves. */
@Component({
  selector: 'app-set-entry',
  imports: [TPipe, FormsModule],
  template: `
    <form class="entry on-field" (ngSubmit)="save()">
      @if (heading(); as h) { <div class="what"><span class="exn">{{ h.name }}</span><span class="note">{{ warmup() ? h.warm : h.set }}</span>
        <label class="check warm"><input type="checkbox" name="wu" [(ngModel)]="warmup" />{{ 'Warm-up set' | t }}</label></div> }
      @if (picked(); as p) {
        <div class="sides" role="group" [attr.aria-label]="'Side of this set' | t">@for (x of sides; track x) { <button type="button" [attr.aria-pressed]="p === x" (click)="picked.set(x)">{{ (x === 'left' ? 'Left' : 'Right') | t }}</button> }</div>
      }
      <div class="cell"><div class="ehd"><label [for]="uid + 'w'">{{ 'Weight' | t }}</label>
          <span class="scale" role="group" [attr.aria-label]="'Weight unit for this set' | t">@for (x of units; track x) { <button type="button" [attr.aria-pressed]="weightUnit() === x" (click)="pickUnit(x)">{{ x }}</button> }</span></div>
        <div><button type="button" [attr.aria-label]="'Less weight' | t" (click)="bumpWeight(-1)">−</button>
        <input [id]="uid + 'w'" class="num" type="text" inputmode="decimal" autocomplete="off" name="w" [ngModel]="weight()" (ngModelChange)="typeWeight($event)" (focus)="$any($event.target).select()" /><button type="button" [attr.aria-label]="'More weight' | t" (click)="bumpWeight(1)">+</button></div>
        @if (weightUnit() === 'lb') { <span class="note kg">≈ {{ inKg() }} kg</span> }</div>
      <div class="cell"><label [for]="uid + 'r'">{{ (timed() ? 'Seconds' : 'Reps') | t }}</label><div><button type="button" [attr.aria-label]="(timed() ? 'Fewer seconds' : 'Fewer reps') | t" (click)="bump(reps, timed() ? -5 : -1)">−</button>
        <input [id]="uid + 'r'" class="num" type="number" inputmode="numeric" min="0" name="r" [(ngModel)]="reps" (focus)="$any($event.target).select()" /><button type="button" [attr.aria-label]="(timed() ? 'More seconds' : 'More reps') | t" (click)="bump(reps, timed() ? 5 : 1)">+</button></div></div>
      <div class="cell eff">
        <div class="ehd"><label [for]="failure() ? uid + 'f' : uid + 'i'">{{ 'Effort' | t }}</label>
          <span class="scale" role="group" [attr.aria-label]="'Effort scale for this set' | t">@for (x of effort.scales; track x) { <button type="button" [attr.aria-pressed]="scale() === x" (click)="pick(x)">{{ x }}</button> }</span></div>
        @if (failure()) { <div class="step fail"><span class="num">{{ 'Failure' | t }}</span></div> }
        @else {
          <div class="step"><button type="button" [attr.aria-label]="'Lower {scale}' | t: { scale: scale() }" (click)="bumpEffort(-1)">−</button>
            <input [id]="uid + 'i'" class="num" type="text" inputmode="decimal" autocomplete="off" [attr.aria-label]="'{scale}, 0 to 10' | t: { scale: scale() }" [placeholder]="convert(scale(), 3)" name="i" [ngModel]="effortTyped()" (ngModelChange)="typeEffort($event)" (focus)="$any($event.target).select()" /><button type="button" [attr.aria-label]="'Higher {scale}' | t: { scale: scale() }" (click)="bumpEffort(1)">+</button></div>
        }
        <label class="check"><input [id]="uid + 'f'" type="checkbox" name="f" [(ngModel)]="failure" />{{ (timed() ? 'Failure: I could not hold it any longer' : 'Failure: I tried one more rep and missed it') | t }}</label>
      </div>
      @if (bad()) { <p class="bad" role="alert">{{ '{scale} goes from 0 to 10.' | t: { scale: scale() } }}</p> }
      @if (badWeight()) { <p class="bad" role="alert">{{ 'Write the weight as a number, such as 62.5.' | t }}</p> }
      @if (badAmount()) { <p class="bad" role="alert">{{ (timed() ? 'Write the seconds: from 1 to {most}.' : 'Write the reps: from 1 to {most}.') | t: { most: most() } }}</p> }
      <div class="end"><button class="btn big wide" [disabled]="busy()">{{ (busy() ? 'Saving' : label()) | t }}</button><button type="button" class="link" (click)="leave()">{{ 'Cancel' | t }}</button></div>
    </form>
  `,
  styles: `
    /* The exercise's own title may be off screen, above its sets: say it here too. */
    .what { grid-column: 1 / -1; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0 14px; }
    .what .exn { flex-basis: 100%; font-weight: 800; font-size: 19px; line-height: 1.25; overflow-wrap: anywhere; }
    .sides { grid-column: 1 / -1; display: flex; gap: 22px; }
    .sides button { font: 700 18px/1.4 var(--sans); padding: 2px 2px 4px; min-height: 44px; color: var(--on-field-soft); border-bottom: 3px solid transparent; }
    .sides button[aria-pressed='true'] { color: var(--on-field); border-color: var(--on-field); }
    .sides button:hover { color: var(--on-field); text-decoration: underline; }
    .entry { background: var(--field); color: var(--on-field); display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(170px, .9fr); gap: 20px; padding: 18px 20px; }
    label { font-weight: 700; font-size: 15px; }
    .cell > div:not(.ehd) { display: flex; align-items: center; border-bottom: 3px solid var(--on-field-soft); }
    .cell > div:not(.ehd):focus-within { border-color: var(--on-field); }
    .ehd { display: flex; justify-content: space-between; align-items: baseline; }
    .scale { display: flex; gap: 12px; }
    .cell .scale button { width: auto; height: auto; min-height: 24px; font-size: 15px; line-height: 1.4; padding: 0 2px; color: var(--on-field-soft); border-bottom: 3px solid transparent; }
    .cell .scale button[aria-pressed='true'] { color: var(--on-field); font-weight: 700; border-color: var(--on-field); }
    .cell .scale button:hover { background: none; color: var(--on-field); text-decoration: underline; }
    .fail { min-height: 88px; justify-content: center; } .fail .num { font-size: clamp(30px, 3.2vw, 46px); }
    .bad { grid-column: 1 / -1; order: 5; margin: 0; font-weight: 700; color: inherit; }
    .check { display: flex; gap: 9px; align-items: center; font-weight: 400; font-size: 14px; line-height: 1.25; padding-top: 10px; min-height: 44px; cursor: pointer; }
    .check input { width: 20px; height: 20px; flex: none; appearance: auto; padding: 0; accent-color: var(--live); }
    .what .warm { padding: 0; font-size: 15px; }
    .kg { display: block; text-align: center; padding-top: 4px; }
    .cell button { width: 48px; height: 56px; font-size: 30px; line-height: 1; flex: none; }
    .cell button:hover { background: var(--on-field); color: var(--field); }
    .cell input.num { width: 100%; min-width: 0; background: transparent; border: 0; text-align: center; font-size: clamp(40px, 4.4vw, 62px); padding: 6px 0; color: inherit; appearance: textfield; -moz-appearance: textfield; }
    .cell input.num:focus { outline: 0; }
    input::placeholder { color: var(--on-field-soft); opacity: .7; }
    input::-webkit-outer-spin-button, input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
    .end { display: grid; align-content: start; padding-top: 22px; justify-items: center; }
    @media (max-width: 860px) { .entry { grid-template-columns: 1fr; gap: 12px; } .cell { display: grid; grid-template-columns: 108px 1fr; align-items: center; } .cell:not(.eff) > .ehd { display: grid; gap: 2px; justify-items: start; } .kg { grid-column: 2; } .cell.eff { display: block; } .end { padding-top: 0; } .bad { order: 0; } }
    /* Phone: a lower form, so "Log set" fits on screen above the bottom bar. */
    @media (max-width: 520px) {
      .entry { gap: 6px; padding: 12px 14px 14px; scroll-margin-bottom: calc(80px + env(safe-area-inset-bottom)); }
      .cell { grid-template-columns: 84px 1fr; }
      .cell button { height: 48px; }
      .cell input.num { font-size: 34px; padding: 2px 0; }
      .fail { min-height: 52px; }
      .check { padding-top: 4px; }
      .end { grid-template-columns: 1fr auto; align-items: center; gap: 16px; padding-top: 4px; }
    }
  `,
})
export class SetEntryComponent {
  private static count = 0;
  protected readonly uid = `set${SetEntryComponent.count++}`;
  readonly start = input<SetValues>(NO_VALUES);
  readonly label = input('Log set');
  /** What is being filled: the exercise and the set, by its number as an effective set and as a warm-up. */
  readonly heading = input<{ name: string; set: string; warm: string } | null>(null);
  /** What the amount counts. */
  readonly unit = input<SetUnit>('reps');
  protected readonly timed = computed(() => this.unit() === 'seconds');
  protected readonly most = computed(() => MOST[this.unit()]);
  /** The side to log, for an exercise logged by side: shows a Left | Right choice. */
  readonly side = input<Side | null>(null);
  protected readonly sides: Side[] = ['left', 'right'];
  protected readonly picked = signal<Side | null>(null);
  readonly busy = input(false);
  readonly saved = output<SetValues>();
  readonly cancel = output<void>();

  /** As typed, so "62," is not lost halfway to "62,5". */
  protected readonly weight = signal('0');
  protected readonly units: WeightUnit[] = ['kg', 'lb'];
  protected readonly weightUnit = signal<WeightUnit>('kg');
  /** The weight in kilos; NaN when what was typed is not a number. */
  private readonly kilos = signal(0);
  /** A number just typed keeps its digits when the unit changes; one that was already there is converted. */
  private typed = false;
  protected readonly inKg = computed(() => (Number.isNaN(this.kilos()) ? '—' : decimal(Math.round(this.kilos() * 10) / 10)));
  protected readonly badWeight = signal(false);
  protected readonly warmup = signal(false);
  protected readonly reps = signal<number | null>(0);
  protected readonly effort = inject(EffortService);
  protected readonly convert = convert;
  protected readonly scale = signal<EffortScale>('RIR');
  /** As typed, in the scale on screen. */
  protected readonly effortTyped = signal('');
  /** Always RIR, whatever the scale on screen; null when empty. */
  protected readonly rir = computed(() => { const v = parseDecimal(this.effortTyped()); return v === null ? null : convert(this.scale(), v); });
  protected readonly bad = signal(false);
  protected readonly badAmount = signal(false);
  protected readonly failure = signal(false);

  constructor() {
    effect(() => { const s = this.side(); untracked(() => this.picked.set(s)); });
    effect(() => {
      const s = this.start();
      untracked(() => { 
        this.weightUnit.set(s.weightUnit); this.setWeight(s.weight); this.warmup.set(s.warmup);
        this.reps.set(s.repetitions); this.failure.set(s.toFailure); this.scale.set(s.scale);
        this.effortTyped.set(s.rir === null ? '' : decimal(convert(s.scale, s.rir)));
        this.bad.set(false); this.badAmount.set(false); this.badWeight.set(false);
        if (this.side() !== null) this.picked.set(s.side ?? this.side()); });
    });
  }

  protected bump(sig: { (): number | null; set(v: number): void }, by: number) {
    sig.set(Math.max(0, Number(sig() ?? 0) + by));
  }

  /** Shows a weight in kilos, in the unit on screen. */
  private setWeight(kg: number) {
    this.kilos.set(kg);
    this.weight.set(decimal(fromKg(kg, this.weightUnit())));
    this.typed = false;
  }

  protected typeWeight(text: string) {
    this.weight.set(text);
    this.kilos.set(toKg(parseDecimal(text) ?? 0, this.weightUnit()));
    this.typed = true;
    this.badWeight.set(false);
  }

  protected bumpWeight(way: 1 | -1) {
    const unit = this.weightUnit(), now = parseDecimal(this.weight()) || 0;
    this.setWeight(toKg(Math.max(0, now + way * (unit === 'lb' ? 5 : 2.5)), unit));
  }

  protected pickUnit(unit: WeightUnit) {
    if (unit === this.weightUnit()) return;
    this.weightUnit.set(unit);
    rememberWeightUnit(unit);
    if (this.typed) this.typeWeight(this.weight()); else this.setWeight(this.kilos());
  }

  protected typeEffort(text: string) { this.bad.set(false); this.effortTyped.set(text); }

  protected pick(scale: EffortScale) {
    const r = this.rir();
    this.scale.set(scale);
    if (r !== null && !Number.isNaN(r)) this.effortTyped.set(decimal(convert(scale, r)));
    this.effort.remember(scale);
  }

  /** RPE is used with half points. */
  protected bumpEffort(way: 1 | -1) {
    const s = this.scale(), by = s === 'RPE' ? .5 : 1;
    const now = parseDecimal(this.effortTyped());
    this.bad.set(false);
    this.effortTyped.set(decimal(clamp((now === null || Number.isNaN(now) ? convert(s, 3) : now) + way * by)));
  }

  protected save() {
    const r = this.rir();
    this.bad.set(!this.failure() && r !== null && !(r >= 0 && r <= 10));
    const kg = this.kilos();
    this.badWeight.set(!(kg >= 0 && kg <= MOST_KG));
    // The API takes whole amounts from 1; one it refuses would hold back the whole sync.
    const reps = Math.round(Number(this.reps() ?? 0));
    this.badAmount.set(reps < 1 || reps > this.most());
    if (this.bad() || this.badAmount() || this.badWeight()) return;
    closeKeyboard();
    // On failure the box is hidden, and what it holds does not matter.
    this.saved.emit({ weight: kg, repetitions: reps, rir: r === null || Number.isNaN(r) ? null : clamp(r), toFailure: this.failure(), scale: this.scale(), side: this.picked(), warmup: this.warmup(), weightUnit: this.weightUnit() });
  }

  protected leave() { closeKeyboard(); this.cancel.emit(); }
}
