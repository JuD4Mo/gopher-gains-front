import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EffortService, convert, type EffortScale } from '../../core/services/effort.service';
import { TPipe } from '../../core/i18n/i18n';
import type { SetUnit, Side } from '../../models/exercise-set.model';
import { MOST } from '../../shared/unit';

/** side: the side logged, for an exercise logged by side; null otherwise. */
export interface SetValues { weight: number; repetitions: number; rir: number | null; toFailure: boolean; scale: EffortScale; side?: Side | null; }

/** Between 0 and 10, in halves. */
const clamp = (n: number): number => Math.min(10, Math.max(0, Math.round(n * 2) / 2));

/** Weight, reps (or seconds) and effort with big targets. Enter saves. */
@Component({
  selector: 'app-set-entry',
  imports: [TPipe, FormsModule],
  template: `
    <form class="entry on-field" (ngSubmit)="save()">
      @if (heading(); as h) { <p class="what"><span class="exn">{{ h.name }}</span><span class="note">{{ h.set }}</span></p> }
      @if (picked(); as p) {
        <div class="sides" role="group" [attr.aria-label]="'Side of this set' | t">@for (x of sides; track x) { <button type="button" [attr.aria-pressed]="p === x" (click)="picked.set(x)">{{ (x === 'left' ? 'Left' : 'Right') | t }}</button> }</div>
      }
      <div class="cell"><label [for]="uid + 'w'">{{ 'Weight, kg' | t }}</label><div><button type="button" [attr.aria-label]="'Less weight' | t" (click)="bump(weight, -2.5)">−</button>
        <input [id]="uid + 'w'" class="num" type="number" inputmode="decimal" step="any" min="0" name="w" [(ngModel)]="weight" (focus)="$any($event.target).select()" /><button type="button" [attr.aria-label]="'More weight' | t" (click)="bump(weight, 2.5)">+</button></div></div>
      <div class="cell"><label [for]="uid + 'r'">{{ (timed() ? 'Seconds' : 'Reps') | t }}</label><div><button type="button" [attr.aria-label]="(timed() ? 'Fewer seconds' : 'Fewer reps') | t" (click)="bump(reps, timed() ? -5 : -1)">−</button>
        <input [id]="uid + 'r'" class="num" type="number" inputmode="numeric" min="0" name="r" [(ngModel)]="reps" (focus)="$any($event.target).select()" /><button type="button" [attr.aria-label]="(timed() ? 'More seconds' : 'More reps') | t" (click)="bump(reps, timed() ? 5 : 1)">+</button></div></div>
      <div class="cell eff">
        <div class="ehd"><label [for]="failure() ? uid + 'f' : uid + 'i'">{{ 'Effort' | t }}</label>
          <span class="scale" role="group" [attr.aria-label]="'Effort scale for this set' | t">@for (x of effort.scales; track x) { <button type="button" [attr.aria-pressed]="scale() === x" (click)="pick(x)">{{ x }}</button> }</span></div>
        @if (failure()) { <div class="step fail"><span class="num">{{ 'Failure' | t }}</span></div> }
        @else {
          <div class="step"><button type="button" [attr.aria-label]="'Lower {scale}' | t: { scale: scale() }" (click)="bumpEffort(-1)">−</button>
            <input [id]="uid + 'i'" class="num" type="number" inputmode="decimal" step="any" min="0" max="10" [attr.aria-label]="'{scale}, 0 to 10' | t: { scale: scale() }" [placeholder]="convert(scale(), 3)" name="i" [ngModel]="shown()" (ngModelChange)="type($event)" (focus)="$any($event.target).select()" /><button type="button" [attr.aria-label]="'Higher {scale}' | t: { scale: scale() }" (click)="bumpEffort(1)">+</button></div>
        }
        <label class="check"><input [id]="uid + 'f'" type="checkbox" name="f" [(ngModel)]="failure" />{{ (timed() ? 'Failure: I could not hold it any longer' : 'Failure: I tried one more rep and missed it') | t }}</label>
      </div>
      @if (bad()) { <p class="bad" role="alert">{{ '{scale} goes from 0 to 10.' | t: { scale: scale() } }}</p> }
      @if (badAmount()) { <p class="bad" role="alert">{{ (timed() ? 'Write the seconds: from 1 to {most}.' : 'Write the reps: from 1 to {most}.') | t: { most: most() } }}</p> }
      <div class="end"><button class="btn big wide" [disabled]="busy()">{{ (busy() ? 'Saving' : label()) | t }}</button><button type="button" class="link" (click)="cancel.emit()">{{ 'Cancel' | t }}</button></div>
    </form>
  `,
  styles: `
    /* The exercise's own title may be off screen, above its sets: say it here too. */
    .what { grid-column: 1 / -1; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0 14px; margin: 0; }
    .what .exn { font-weight: 800; font-size: 19px; line-height: 1.25; overflow-wrap: anywhere; }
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
    .cell button { width: 48px; height: 56px; font-size: 30px; line-height: 1; flex: none; }
    .cell button:hover { background: var(--on-field); color: var(--field); }
    .cell input.num { width: 100%; min-width: 0; background: transparent; border: 0; text-align: center; font-size: clamp(40px, 4.4vw, 62px); padding: 6px 0; color: inherit; appearance: textfield; -moz-appearance: textfield; }
    .cell input.num:focus { outline: 0; }
    input::placeholder { color: var(--on-field-soft); opacity: .7; }
    input::-webkit-outer-spin-button, input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
    .end { display: grid; align-content: start; padding-top: 22px; justify-items: center; }
    @media (max-width: 860px) { .entry { grid-template-columns: 1fr; gap: 12px; } .cell { display: grid; grid-template-columns: 108px 1fr; align-items: center; } .cell.eff { display: block; } .end { padding-top: 0; } .bad { order: 0; } }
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
  readonly start = input<SetValues>({ weight: 0, repetitions: 0, rir: null, toFailure: false, scale: 'RIR' });
  readonly label = input('Log set');
  /** What is being filled: the exercise and the set. */
  readonly heading = input<{ name: string; set: string } | null>(null);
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

  protected readonly weight = signal<number | null>(0);
  protected readonly reps = signal<number | null>(0);
  protected readonly effort = inject(EffortService);
  protected readonly convert = convert;
  protected readonly scale = signal<EffortScale>('RIR');
  /** Always RIR, whatever the scale on screen. */
  protected readonly rir = signal<number | null>(null);
  protected readonly bad = signal(false);
  protected readonly badAmount = signal(false);
  protected readonly failure = signal(false);
  protected readonly shown = computed(() => { const r = this.rir(); return r === null ? null : convert(this.scale(), r); });

  constructor() {
    effect(() => { const s = this.side(); untracked(() => this.picked.set(s)); });
    effect(() => {
      const s = this.start();
      untracked(() => { this.weight.set(s.weight); this.reps.set(s.repetitions); this.badAmount.set(false); this.rir.set(s.rir); this.failure.set(s.toFailure); this.scale.set(s.scale); if (this.side() !== null) this.picked.set(s.side ?? this.side()); });
    });
  }

  protected bump(sig: { (): number | null; set(v: number): void }, by: number) {
    sig.set(Math.max(0, Number(sig() ?? 0) + by));
  }

  protected type(v: number | null) { this.bad.set(false); this.rir.set(v === null ? null : convert(this.scale(), v)); }

  protected pick(scale: EffortScale) { this.scale.set(scale); this.effort.remember(scale); }

  /** RPE is used with half points. */
  protected bumpEffort(way: 1 | -1) {
    const s = this.scale(), by = s === 'RPE' ? .5 : 1;
    this.rir.set(convert(s, clamp((this.shown() ?? convert(s, 3)) + way * by)));
  }

  protected save() {
    const r = this.rir();
    this.bad.set(!this.failure() && r !== null && (r < 0 || r > 10));
    // The API takes whole amounts from 1; one it refuses would hold back the whole sync.
    const reps = Math.round(Number(this.reps() ?? 0));
    this.badAmount.set(reps < 1 || reps > this.most());
    if (this.bad() || this.badAmount()) return;
    this.saved.emit({ weight: Number(this.weight() ?? 0), repetitions: reps, rir: r === null ? null : clamp(r), toFailure: this.failure(), scale: this.scale(), side: this.picked() });
  }
}
