import { Component, computed, input, linkedSignal, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TPipe, locale, plural, t } from '../../core/i18n/i18n';
import type { Exercise } from '../../models/exercise.model';
import { number } from '../format';
import { MUSCLES, muscleOf } from '../muscles';
import { total, weeksOf, type Volume, type Week } from '../sets';
import { TabsComponent } from './ui';

interface Block { title: string; value: string; unit: string; change: string; bars: { height: number; label: string }[]; }
interface Row { key: string; name: string; sets: string; kg: string; change: string; id: number | null; }

const ALL = 'All';
/** Exercises that are no longer in the list, so the rows still add up to the total. */
const OTHER = 'Other';

const title = (m: string): string => m.charAt(0).toUpperCase() + m.slice(1);
const setWords = (n: number): string => plural(n, '{n} set', '{n} sets');
const kgWords = (n: number): string => `${number(n)} kg`;
/** "+2 sets, −300 kg from the week before". */
function changeWords(now: Volume, before: Volume | undefined): string {
  if (!before) return t('None the week before');
  const parts = [[now.sets - before.sets, setWords], [Math.round(now.kg) - Math.round(before.kg), kgWords]] as const;
  const change = parts.filter(([n]) => n !== 0).map(([n, words]) => `${n > 0 ? '+' : '−'}${words(Math.abs(n))}`).join(', ');
  return change ? t('{change} from the week before', { change }) : t('Same as the week before');
}

/**
 * Effective sets and tonnage week by week, of everything or of one muscle,
 * and what they are made of in the week picked by tapping or focusing a bar:
 * the muscles, or the exercises of the muscle. An exercise counts only for
 * the muscle it works most.
 */
@Component({
  selector: 'app-weekly-volume',
  imports: [TPipe, NgTemplateOutlet, RouterLink, TabsComponent],
  template: `
    <app-tabs label="Main muscle" [options]="options()" [selected]="muscle()" (selectedChange)="muscle.set($event)" />
    <p class="note when">{{ when() }}</p>
    <div class="two">
      @for (b of blocks(); track b.title) {
        <div>
          <h3 class="name">{{ b.title | t }}</h3>
          <p class="big"><b class="num">{{ b.value }}<small>{{ b.unit }}</small></b><span class="note">{{ b.change }}</span></p>
          <div class="columns">
            @for (bar of b.bars; track $index) {
              <button type="button" [class.on]="$index === picked()" [attr.aria-label]="bar.label" [attr.aria-pressed]="$index === picked()"
                (click)="picked.set($index)" (focus)="picked.set($index)"><i [style.height.%]="bar.height"></i></button>
            }
          </div>
          <p class="ends note" [style.width.%]="weeks().length < 5 ? null : weeks().length * 12.5">
            @if (weeks().length > 1) { <span>{{ day(weeks()[0].start) }}</span> @if (weeks().length < 5) { <span>·</span> } }
            <span>{{ 'This week' | t }}</span>
          </p>
        </div>
      }
    </div>
    <h3 class="name parts">{{ (muscle() === all ? 'By muscle' : 'By exercise') | t }}<span class="note">{{ when() }}</span></h3>
    <div class="tracks">
      @for (r of rows(); track r.key) {
        @if (r.id === null) { <button type="button" class="track" (click)="muscle.set(r.key)"><ng-container [ngTemplateOutlet]="row" [ngTemplateOutletContext]="{ $implicit: r }" /></button> }
        @else { <a class="track" [routerLink]="['/exercises', r.id]"><ng-container [ngTemplateOutlet]="row" [ngTemplateOutletContext]="{ $implicit: r }" /></a> }
      } @empty { <p class="note">{{ 'No effective sets that week.' | t }}</p> }
    </div>
    <ng-template #row let-r><span class="ttl name">{{ r.name }}</span><span class="dots"></span><span class="rec"><span class="val">{{ r.sets }} · {{ r.kg }}</span><span class="note">{{ r.change }}</span></span></ng-template>
  `,
  styles: `
    :host { display: block; }
    .when { margin: 8px 0 14px; }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 34px clamp(28px, 5vw, 80px); }
    h3 { font-size: 20px; margin: 0 0 8px; }
    .parts { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 14px; margin-top: 30px; }
    .rec { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
    .track .ttl { font-size: 20px; } .track .val { font-size: 19px; } .track .note { font-size: 14px; }
    /* The sets and kilos lead, also on a phone, where a track moves its value to the end. */
    .track .rec .val { order: 0; margin-left: 0; }
    .track:hover .note { color: var(--on-field-soft); }
    button.track { font: inherit; color: inherit; background: none; border: 0; border-bottom: 1px solid var(--hair); }
    @media (max-width: 620px) { .rec { flex-basis: 100%; align-items: flex-start; } }
    .big { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 14px; margin: 0 0 14px; }
    .big .num { font-size: clamp(40px, 4.6vw, 64px); } .big small { font-size: .4em; font-weight: 600; padding-left: .2em; }
    .columns { display: flex; align-items: stretch; height: clamp(120px, 14vw, 180px); border-bottom: 2px solid var(--ink); }
    /* Room for 8 weeks from the first day, so the chart fills to the right instead of stretching one bar. */
    /* The whole column answers to a finger, also in a week without training. */
    .columns button { flex: 0 0 12.5%; min-width: 0; display: flex; align-items: flex-end; padding: 0 1.2%; }
    /* A week without sets keeps a mark, to show there is something to tap. */
    .columns i { display: block; width: 100%; min-height: 4px; background: var(--edge); }
    .columns .on i { background: var(--ink); }
    .columns .on { box-shadow: inset 0 -5px 0 var(--ink); }
    .columns button:focus-visible { outline-offset: -3px; }
    .ends { display: flex; gap: 0 1ch; margin: 6px 0 0; font-size: 13px; }
    .ends[style*='width'] { justify-content: space-between; }
    @media (max-width: 720px) { .two { grid-template-columns: 1fr; } }
  `,
})
export class WeeklyVolumeComponent {
  /** Oldest first; the last one is this week. */
  readonly everything = input.required<Week[]>({ alias: 'weeks' });
  readonly exercises = input.required<Map<number, Exercise>>();
  protected readonly all = ALL;
  /** 'All', or a muscle as its tab says it. */
  protected readonly muscle = signal(ALL);
  protected readonly picked = linkedSignal(() => this.everything().length - 1);

  /** The muscles with sets in these weeks, in the usual order; a group (own exercises without a muscle) after them. */
  protected readonly options = computed(() => {
    const seen = new Set(this.everything().flatMap((w) => [...w.byExercise.keys()].map((id) => this.of(id))));
    const known = MUSCLES.map(title).filter((m) => seen.delete(m));
    return [ALL, ...known, ...[...seen].sort((a, b) => Number(a === OTHER) - Number(b === OTHER))];
  });
  protected readonly weeks = computed(() => (this.muscle() === ALL ? this.everything() : weeksOf(this.everything(), (id) => this.of(id) === this.muscle())));

  /** What the picked week is made of, most sets first. */
  protected readonly rows = computed<Row[]>(() => {
    const all = this.muscle() === ALL;
    const parts = (w: Week | undefined) => {
      const by = new Map<string, Volume & { id: number }>();
      for (const [id, v] of w?.byExercise ?? []) {
        const key = all ? this.of(id) : String(id);
        by.set(key, { ...total([v, by.get(key) ?? { sets: 0, kg: 0 }]), id });
      }
      return by;
    };
    const before = this.weeks()[this.picked() - 1], old = parts(before);
    return [...parts(this.weeks()[this.picked()])]
      .sort(([, a], [, b]) => b.sets - a.sets || b.kg - a.kg)
      .map(([key, v]) => ({
        key, id: all ? null : v.id,
        name: all ? t(key) : this.exercises().get(v.id)?.name ?? t('Deleted exercise'),
        sets: setWords(v.sets), kg: kgWords(v.kg), change: before ? changeWords(v, old.get(key)) : '',
      }));
  });

  private of(id: number): string {
    const e = this.exercises().get(id);
    return e ? title(muscleOf(e)) : OTHER;
  }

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
        change: !before ? '' : diff === 0 ? t('Same as the week before') : t('{change} from the week before', { change: `${diff > 0 ? '+' : '−'}${words(Math.abs(diff))}` }),
        bars: weeks.map((x) => ({ height: (of(x) / most) * 100, label: `${this.day(x.start)}: ${words(of(x))}` })),
      };
    };
    return [
      block('Effective sets', (x) => x.sets, '', setWords),
      block('Tonnage', (x) => x.kg, 'kg', kgWords),
    ];
  });

  protected day(d: Date): string { return d.toLocaleDateString(locale, { month: 'short', day: 'numeric' }); }
}
