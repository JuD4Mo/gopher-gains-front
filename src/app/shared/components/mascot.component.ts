import { Component, input, computed } from '@angular/core';

export type MascotVariant = 'main' | 'thinking' | 'clipboard' | 'celebrating';

/**
 * Illustration slot — v0 "topo-line + ▲" placeholder treatment.
 *
 * The reserved illustration space renders in the approved v0 language: a soft
 * teal field with a mono topo-line, a large mountain glyph, and an editorial
 * caption. This is the intentional placeholder, not final artwork.
 */
const CAPTIONS: Record<MascotVariant, string> = {
  main:       'THE WORK IS THE WAY',
  thinking:   'REST / RECOVER',
  clipboard:  'PLAN / PREPARE',
  celebrating:'RECORD / MOVE UP',
};

const SIZE_MAP: Record<string, string> = {
  xs:  'w-8 h-8',
  sm:  'w-12 h-12',
  md:  'w-20 h-20',
  lg:  'w-28 h-28',
  xl:  'w-36 h-36',
  '2xl': 'w-44 h-44',
  '3xl': 'w-56 h-56',
};

const CAPTION_SIZES = new Set(['md', 'lg', 'xl', '2xl', '3xl']);

@Component({
  selector: 'app-mascot',
  standalone: true,
  template: `
    <div
      class="relative aspect-square rounded-[2px] select-none pointer-events-none overflow-hidden flex items-center justify-center"
      [class]="sizeClass()"
      style="background-color: #d9e3df; color: #315d72;"
      role="img"
      [attr.aria-label]="alt()"
    >
      <span class="absolute top-2 left-2 font-mono uppercase" style="font-size: 0.32em; letter-spacing: 0.14em; color: #315d72;">EST. 2024 / KEEP MOVING</span>
      <span class="leading-[0.7]" style="font-size: 4em; color: #93b2ae; transform: scaleX(1.25);" aria-hidden="true">&#9650;</span>
      @if (showCaption()) {
        <span
          class="absolute bottom-1.5 left-2 font-mono uppercase text-center leading-tight"
          style="font-size: 0.32em; letter-spacing: 0.12em; color: #315d72;"
        >{{ caption() }}</span>
      }
    </div>
  `,
})
export class MascotComponent {
  readonly variant = input<MascotVariant>('main');
  readonly size = input<string>('md');
  readonly alt = input('');

  protected readonly caption = computed(() => CAPTIONS[this.variant()] ?? CAPTIONS.main);
  protected readonly showCaption = computed(() => CAPTION_SIZES.has(this.size()));
  protected readonly sizeClass = computed(() => SIZE_MAP[this.size()] ?? SIZE_MAP['md']);
}