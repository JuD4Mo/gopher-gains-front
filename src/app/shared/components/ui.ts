import { Component, computed, input, output } from '@angular/core';
import { TPipe } from '../../core/i18n/i18n';

export type Art = 'gopher' | 'moth' | 'bell' | 'web' | 'flower' | 'cat' | 'devil' | 'lunar' | 'bloom' | 'hexes' | 'peaks' | 'bars' | 'halves' | 'diamonds';
const STICKERS: Art[] = ['gopher', 'moth', 'bell', 'flower', 'cat', 'devil', 'lunar', 'bloom'];

/** A one-colour print. Decorative only. */
@Component({
  selector: 'app-plate',
  template: '',
  host: { class: 'plate', 'aria-hidden': 'true', '[class.sticker]': 'sticker()', '[style.--art]': 'url()', '[style.--sticker]': 'sticker() ? paper() : null' },
})
export class PlateComponent {
  readonly art = input.required<Art>();
  protected readonly sticker = computed(() => STICKERS.includes(this.art()));
  protected readonly url = computed(() => `url(/art/${this.art()}.svg)`);
  protected readonly paper = computed(() => `url(/art/${this.art()}-sticker.svg)`);
}

@Component({
  selector: 'app-page-head',
  imports: [PlateComponent, TPipe],
  template: `
    <header class="head" [class.long]="(title() | t).length > 14">
      @if (art(); as a) { <app-plate [art]="a" /> }
      <h1 class="shout" [class.strip]="strip()">{{ title() | t }}</h1>
      <div class="side"><p class="note">{{ note() | t }}</p><ng-content /></div>
    </header>
  `,
})
export class PageHeadComponent {
  readonly title = input.required<string>();
  readonly note = input('');
  readonly art = input<Art | null>(null);
  readonly strip = input(false);
}

@Component({
  selector: 'app-loading',
  imports: [TPipe],
  template: `<div class="wait" role="status"><i></i><i></i><i></i><span class="note">{{ 'Loading' | t }}</span></div>`,
})
export class LoadingComponent {}

@Component({
  selector: 'app-error',
  imports: [TPipe],
  template: `@if (message(); as m) { <p class="err" role="alert">{{ m | t }}</p> }`,
})
export class ErrorComponent {
  readonly message = input<string | null>(null);
}

@Component({
  selector: 'app-empty',
  imports: [PlateComponent, TPipe],
  template: `
    <div class="void">
      <div><h2 class="shout">{{ title() | t }}</h2><p class="note">{{ message() | t }}</p><div class="acts"><ng-content /></div></div>
      <app-plate [art]="art()" />
    </div>
  `,
})
export class EmptyComponent {
  readonly title = input.required<string>();
  readonly message = input('');
  readonly art = input<Art>('gopher');
}

@Component({
  selector: 'app-tabs',
  imports: [TPipe],
  template: `
    <div class="tabs" role="group" [attr.aria-label]="label() | t">
      @for (o of options(); track o) {
        <button type="button" [attr.aria-pressed]="o === selected()" (click)="selectedChange.emit(o)">{{ o | t }}</button>
      }
    </div>
  `,
})
export class TabsComponent {
  readonly label = input('Filter');
  readonly options = input.required<string[]>();
  readonly selected = input.required<string>();
  readonly selectedChange = output<string>();
}

@Component({
  selector: 'app-find',
  imports: [TPipe],
  template: `
    <div class="find">
      <input type="search" [value]="query()" [placeholder]="placeholder() | t" [attr.aria-label]="placeholder() | t"
        (input)="queryChange.emit($any($event.target).value)" />
    </div>
  `,
  styles: `:host { display: contents; }`,
})
export class FindComponent {
  readonly query = input('');
  readonly placeholder = input('Search');
  readonly queryChange = output<string>();
}

@Component({
  selector: 'app-figure',
  imports: [TPipe],
  template: `<span class="note">{{ label() | t }}</span><strong class="num">{{ value() }}@if (unit()) {<small>{{ unit() | t }}</small>}</strong>`,
  host: { class: 'fig', '[style.--chars]': 'chars()' },
})
export class FigureComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly unit = input('');
  /** How wide the number is, in characters, so a long one shrinks to fit its box. */
  protected readonly chars = computed(() => String(this.value()).length + this.unit().length * .4);
}

/** A cover and a lettering picked from the routine id, so each routine always keeps its own. */
const COVERS: { art: Art; bg: string; fg: string; w: string; x: string; y: string; top: boolean; voice: string }[] = [
  { art: 'gopher', bg: '#C6CBBD', fg: '#121512', w: '72%', x: '14%', y: '1%', top: false, voice: 'black-letter' },
  { art: 'moth', bg: '#FAFAF5', fg: '#121512', w: '88%', x: '6%', y: '20%', top: true, voice: 'college' },
  { art: 'hexes', bg: '#304B37', fg: '#F0EFE7', w: '100%', x: '0%', y: '-8%', top: false, voice: 'cut strip' },
  { art: 'bell', bg: '#899184', fg: '#121512', w: '64%', x: '18%', y: '38%', top: true, voice: 'hand' },
  { art: 'web', bg: '#121512', fg: '#B9BFB4', w: '100%', x: '0%', y: '0%', top: false, voice: 'rough' },
  { art: 'flower', bg: '#FAFAF5', fg: '#304B37', w: '84%', x: '8%', y: '0%', top: false, voice: 'crushed' },
  { art: 'cat', bg: '#C6CBBD', fg: '#121512', w: '82%', x: '9%', y: '24%', top: true, voice: 'rough' },
  { art: 'devil', bg: '#FAFAF5', fg: '#121512', w: '70%', x: '15%', y: '2%', top: false, voice: 'black-letter' },
  { art: 'diamonds', bg: '#121512', fg: '#C6CBBD', w: '100%', x: '0%', y: '0%', top: false, voice: 'cut strip' },
  { art: 'lunar', bg: '#899184', fg: '#121512', w: '80%', x: '10%', y: '22%', top: true, voice: 'college' },
  { art: 'bloom', bg: '#304B37', fg: '#F0EFE7', w: '86%', x: '7%', y: '0%', top: false, voice: 'hand' },
];
@Component({
  selector: 'app-sleeve',
  imports: [PlateComponent],
  template: `
    <span class="sleeve" [class.bare]="bare()" [class.top]="c().top" [style.--bg]="c().bg" [style.--fg]="c().fg" [style.--w]="c().w" [style.--x]="c().x" [style.--y]="c().y">
      <app-plate [art]="c().art" />
      @if (!bare()) { <span class="ttl" [style.font-size.cqw]="size()"><span class="tag {{ c().voice }}">{{ title() }}</span></span> }
    </span>
  `,
})
export class SleeveComponent {
  readonly seed = input.required<number>();
  readonly title = input('');
  /** A small, quiet thumbnail: only the drawing, always in the same two colours. */
  readonly bare = input(false);
  /** Steps of 4 through the 11 covers, so routines next to each other look different. */
  protected readonly c = computed(() => COVERS[((this.seed() - 1) * 4 % COVERS.length + COVERS.length) % COVERS.length]);
  protected readonly size = computed(() => (this.title().length > 26 ? 9 : this.title().length > 14 ? 12 : 18));
}
