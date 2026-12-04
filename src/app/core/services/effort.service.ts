import { Injectable, signal } from '@angular/core';

export type EffortScale = 'RIR' | 'RPE';

/** RIR when you counted the reps left, RPE when you estimated. Each set keeps its own. */
@Injectable({ providedIn: 'root' })
export class EffortService {
  readonly scales: EffortScale[] = ['RIR', 'RPE'];
  /** The scale used last, offered for the next set. */
  readonly last = signal<EffortScale>(saved());

  remember(scale: EffortScale): void {
    this.last.set(scale);
    try { localStorage.setItem('gg_effort', scale); } catch { /* private mode: keep it for this visit */ }
  }
}

/** RIR to RPE and back: the operation is the same. */
export const convert = (scale: EffortScale, value: number): number => (scale === 'RPE' ? 10 - value : value);
export const scaleOf = (api: string | undefined): EffortScale => (api === 'rpe' ? 'RPE' : 'RIR');

function saved(): EffortScale {
  try { return localStorage.getItem('gg_effort') === 'RPE' ? 'RPE' : 'RIR'; } catch { return 'RIR'; }
}
