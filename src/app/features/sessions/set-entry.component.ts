import { Component, effect, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface SetValues { weight: number; repetitions: number; rir: number | null; }

/** Weight, reps and RIR with big targets. Enter saves. */
@Component({
  selector: 'app-set-entry',
  imports: [FormsModule],
  template: `
    <form class="entry on-field" (ngSubmit)="save()">
      <div class="cell"><label [for]="uid + 'w'">Weight, kg</label><div><button type="button" aria-label="Less weight" (click)="bump(weight, -2.5)">−</button>
        <input [id]="uid + 'w'" class="num" type="number" inputmode="decimal" step="any" min="0" name="w" [(ngModel)]="weight" (focus)="$any($event.target).select()" /><button type="button" aria-label="More weight" (click)="bump(weight, 2.5)">+</button></div></div>
      <div class="cell"><label [for]="uid + 'r'">Reps</label><div><button type="button" aria-label="Fewer reps" (click)="bump(reps, -1)">−</button>
        <input [id]="uid + 'r'" class="num" type="number" inputmode="numeric" min="0" name="r" [(ngModel)]="reps" (focus)="$any($event.target).select()" /><button type="button" aria-label="More reps" (click)="bump(reps, 1)">+</button></div></div>
      <div class="cell"><label [for]="uid + 'i'">RIR, 0 to 10</label><div><button type="button" aria-label="Lower RIR" (click)="bump(rir, -1)">−</button>
        <input [id]="uid + 'i'" class="num" type="number" inputmode="numeric" min="0" max="10" placeholder="3" name="i" [(ngModel)]="rir" (focus)="$any($event.target).select()" /><button type="button" aria-label="Higher RIR" (click)="bump(rir, 1)">+</button></div></div>
      <div class="end"><button class="btn big wide" [disabled]="busy()">{{ busy() ? 'Saving' : label() }}</button><button type="button" class="link" (click)="cancel.emit()">Cancel</button></div>
    </form>
  `,
  styles: `
    .entry { background: var(--field); color: var(--on-field); display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(170px, .9fr); gap: 20px; padding: 18px 20px; }
    label { font-weight: 700; font-size: 15px; }
    .cell > div { display: flex; align-items: center; border-bottom: 3px solid var(--on-field-soft); }
    .cell > div:focus-within { border-color: var(--on-field); }
    .cell button { width: 48px; height: 56px; font-size: 30px; line-height: 1; flex: none; }
    .cell button:hover { background: var(--on-field); color: var(--field); }
    input { width: 100%; min-width: 0; background: transparent; border: 0; text-align: center; font-size: clamp(40px, 4.4vw, 62px); padding: 6px 0; color: inherit; appearance: textfield; -moz-appearance: textfield; }
    input:focus { outline: 0; }
    input::placeholder { color: var(--on-field-soft); opacity: .7; }
    input::-webkit-outer-spin-button, input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
    .end { display: grid; align-content: end; justify-items: center; }
    @media (max-width: 860px) { .entry { grid-template-columns: 1fr; gap: 12px; } .cell { display: grid; grid-template-columns: 108px 1fr; align-items: center; } }
  `,
})
export class SetEntryComponent {
  private static count = 0;
  protected readonly uid = `set${SetEntryComponent.count++}`;
  readonly start = input<SetValues>({ weight: 0, repetitions: 0, rir: null });
  readonly label = input('Log set');
  readonly busy = input(false);
  readonly saved = output<SetValues>();
  readonly cancel = output<void>();

  protected readonly weight = signal<number | null>(0);
  protected readonly reps = signal<number | null>(0);
  protected readonly rir = signal<number | null>(null);

  constructor() {
    effect(() => {
      const s = this.start();
      untracked(() => { this.weight.set(s.weight); this.reps.set(s.repetitions); this.rir.set(s.rir); });
    });
  }

  protected bump(sig: { (): number | null; set(v: number): void }, by: number) {
    const top = sig === this.rir ? 10 : Infinity;
    const from = sig() ?? (sig === this.rir ? 3 : 0);
    sig.set(Math.min(top, Math.max(0, Number(from) + by)));
  }

  protected save() {
    this.saved.emit({ weight: Number(this.weight() ?? 0), repetitions: Number(this.reps() ?? 0), rir: this.rir() });
  }
}
