import { Injectable, signal } from '@angular/core';

export type EffortScale = 'RIR' | 'RPE';

/** How effort is shown and typed. The API always stores RIR; RPE is 10 - RIR. */
@Injectable({ providedIn: 'root' })
export class EffortService {
  readonly scales: EffortScale[] = ['RIR', 'RPE'];
  readonly scale = signal<EffortScale>(saved());

  set(scale: string): void {
    const next: EffortScale = scale === 'RPE' ? 'RPE' : 'RIR';
    this.scale.set(next);
    try { localStorage.setItem('gg_effort', next); } catch { /* private mode: keep it for this visit */ }
  }

  /** RIR to the chosen scale, and back: the operation is the same. */
  convert(value: number): number { return this.scale() === 'RPE' ? 10 - value : value; }
}

function saved(): EffortScale {
  try { return localStorage.getItem('gg_effort') === 'RPE' ? 'RPE' : 'RIR'; } catch { return 'RIR'; }
}
