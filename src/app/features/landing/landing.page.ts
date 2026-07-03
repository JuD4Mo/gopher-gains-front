import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MascotComponent } from '../../shared/components/mascot.component';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, MascotComponent, SafeHtmlPipe],
  template: `
    <div class="min-h-dvh flex flex-col" style="background-color: var(--color-base); color: var(--color-text);">

      <!-- Nav -->
      <header class="sticky top-0 z-20 flex items-center justify-between px-5 md:px-10 h-16 flex-shrink-0"
        style="background-color: color-mix(in srgb, var(--color-base) 82%, transparent); backdrop-filter: blur(14px); border-bottom: 1px solid var(--color-border);">
        <a routerLink="/" class="flex items-center gap-2.5">
          <app-mascot variant="main" size="xs" alt="Gopher Gains" />
          <span class="text-[15px] font-bold font-display tracking-tightest">Gopher<span style="color: var(--color-accent);">Gains</span></span>
        </a>
        <nav class="hidden md:flex items-center gap-8 text-[13px]" style="color: var(--color-muted);">
          <a href="#how" class="hover:text-[var(--color-text)] transition-colors">How it works</a>
          <a href="#features" class="hover:text-[var(--color-text)] transition-colors">Features</a>
        </nav>
        <a routerLink="/login" class="btn-primary text-[13px] px-5 py-2">Sign in</a>
      </header>

      <!-- Hero -->
      <section class="relative overflow-hidden px-5 md:px-10 pt-16 md:pt-24 pb-20">
        <div class="absolute inset-0 bg-grid opacity-[0.5] pointer-events-none" aria-hidden="true"></div>

        <div class="relative max-w-6xl mx-auto grid lg:grid-cols-[1.05fr_0.95fr] gap-14 lg:gap-10 items-center">
          <!-- Left: the thesis -->
          <div class="max-w-xl">
            <p class="eyebrow mb-5 animate-rise">A training ledger for lifters</p>
            <h1 class="text-[2.6rem] sm:text-6xl font-extrabold font-display leading-[0.98] tracking-tightest mb-6 animate-rise" style="animation-delay:60ms">
              Log the work.<br />
              <span class="text-gradient">Watch it climb.</span>
            </h1>
            <p class="text-lg leading-relaxed mb-9 animate-rise" style="color: var(--color-muted); animation-delay:120ms; max-width: 30rem;">
              Gopher Gains keeps every set, rep and PR in one place. No coaches, no assigned programs —
              just your routines and the numbers that prove you're getting stronger.
            </p>
            <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 animate-rise" style="animation-delay:180ms">
              <a routerLink="/login" class="btn-primary px-7 py-3.5 text-[15px] rounded-xl">Start training</a>
              <a href="#how" class="btn-secondary px-7 py-3.5 text-[15px] rounded-xl">See how it works</a>
            </div>
            <p class="mt-6 text-[12px] font-mono animate-rise" style="color: var(--color-faint); animation-delay:220ms">
              Free demo · No account required
            </p>
          </div>

          <!-- Right: the signature — a live-feeling ledger card with the mascot -->
          <div class="relative animate-pop" style="animation-delay:200ms">
            <div class="absolute -inset-6 rounded-[2rem] blur-2xl opacity-40 pointer-events-none"
              style="background: radial-gradient(60% 60% at 60% 30%, var(--color-accent-glow), transparent 70%);" aria-hidden="true"></div>

            <div class="relative panel shadow-lift p-6 sm:p-7">
              <div class="flex items-center justify-between mb-6">
                <div class="flex items-center gap-2.5">
                  <span class="w-2 h-2 rounded-full animate-pulse" style="background-color: var(--color-accent);"></span>
                  <span class="text-[12px] font-mono uppercase tracking-widest" style="color: var(--color-muted);">Push Day · Live</span>
                </div>
                <app-mascot variant="celebrating" size="sm" alt="Gopher celebrating a new record" />
              </div>

              <!-- The set that just went up — the emotional payload -->
              <div class="flex items-end justify-between gap-4 pb-6" style="border-bottom: 1px solid var(--color-border);">
                <div>
                  <p class="text-[13px] font-medium mb-2" style="color: var(--color-muted);">Bench Press</p>
                  <div class="flex items-baseline gap-1.5">
                    <span class="stat-figure text-6xl">102.5</span>
                    <span class="text-lg font-mono" style="color: var(--color-muted);">kg</span>
                  </div>
                </div>
                <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-bold font-mono"
                  style="background-color: var(--color-gold-dim); color: var(--color-gold);">
                  <svg viewBox="0 0 24 24" class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 11 12 6 7 11"/><polyline points="17 18 12 13 7 18"/></svg>
                  New PR
                </span>
              </div>

              <!-- Consistency grid — the ledger motif, repeated across the product -->
              <div class="pt-6">
                <div class="flex items-center justify-between mb-3">
                  <span class="text-[11px] font-mono uppercase tracking-widest" style="color: var(--color-faint);">Last 4 weeks</span>
                  <span class="text-[11px] font-mono" style="color: var(--color-accent);">18 sessions</span>
                </div>
                <div class="grid grid-cols-7 gap-1.5">
                  @for (on of grid; track $index) {
                    <div class="aspect-square" [class.ledger-cell]="!on" [class.ledger-cell-on]="on"
                      [style.opacity]="on ? '1' : '0.5'"></div>
                  }
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Manifesto band -->
      <section class="px-5 md:px-10 py-20" style="background-color: var(--color-surface); border-top: 1px solid var(--color-border); border-bottom: 1px solid var(--color-border);">
        <div class="max-w-3xl mx-auto text-center">
          <p class="eyebrow-muted mb-6">Self-directed by design</p>
          <p class="text-[1.7rem] sm:text-4xl font-bold font-display tracking-tightest leading-[1.15]">
            You own your training.
            <span style="color: var(--color-muted);"> No trainers assigning your week, no gamified noise — the routine is yours and the numbers don't lie.</span>
          </p>
        </div>
      </section>

      <!-- How it works — a real sequence, so the numbering carries meaning -->
      <section id="how" class="px-5 md:px-10 py-24">
        <div class="max-w-5xl mx-auto">
          <div class="max-w-xl mb-16">
            <p class="eyebrow mb-4">How it works</p>
            <h2 class="text-3xl sm:text-4xl font-bold font-display tracking-tightest">Three steps from empty page to progress.</h2>
          </div>

          <div class="grid md:grid-cols-3 gap-px rounded-2xl overflow-hidden" style="background-color: var(--color-border);">
            @for (step of steps; track step.n) {
              <div class="p-7 lg:p-8 flex flex-col gap-4" style="background-color: var(--color-card);">
                <div class="flex items-center gap-4">
                  <span class="stat-figure text-4xl" style="color: var(--color-accent);">{{ step.n }}</span>
                  <app-mascot [variant]="step.mascot" size="sm" alt="" />
                </div>
                <h3 class="text-lg font-bold font-display mt-2">{{ step.title }}</h3>
                <p class="text-[14px] leading-relaxed" style="color: var(--color-muted);">{{ step.body }}</p>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- Features -->
      <section id="features" class="px-5 md:px-10 pb-24">
        <div class="max-w-5xl mx-auto">
          <div class="grid md:grid-cols-3 gap-5">
            @for (f of features; track f.title) {
              <div class="card p-7 hover:shadow-card-hover hover:-translate-y-1">
                <div class="w-11 h-11 rounded-xl flex items-center justify-center mb-5"
                  [style.background-color]="f.tint" [style.color]="f.color">
                  <span class="w-5 h-5 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="f.icon | safeHtml"></span>
                </div>
                <h3 class="text-[16px] font-bold font-display mb-2">{{ f.title }}</h3>
                <p class="text-[13.5px] leading-relaxed" style="color: var(--color-muted);">{{ f.body }}</p>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- CTA -->
      <section class="px-5 md:px-10 pb-28">
        <div class="max-w-4xl mx-auto relative overflow-hidden rounded-3xl px-8 py-16 text-center"
          style="background: linear-gradient(160deg, var(--color-card), var(--color-surface)); border: 1px solid var(--color-border);">
          <div class="absolute inset-0 bg-grid opacity-40 pointer-events-none" aria-hidden="true"></div>
          <div class="relative flex flex-col items-center">
            <app-mascot variant="celebrating" size="2xl" alt="Gopher ready to celebrate your first session" />
            <h2 class="text-3xl sm:text-4xl font-bold font-display tracking-tightest mt-6 mb-4">Your first rep starts here.</h2>
            <p class="text-[15px] mb-9 max-w-md" style="color: var(--color-muted);">
              Log a session today. Come back in twelve weeks to a record of every kilo you moved.
            </p>
            <a routerLink="/login" class="btn-primary px-9 py-4 text-[16px] rounded-xl">Start training</a>
          </div>
        </div>
      </section>

      <!-- Footer -->
      <footer class="px-5 md:px-10 py-8 flex flex-col sm:flex-row items-center justify-between gap-3" style="border-top: 1px solid var(--color-border);">
        <div class="flex items-center gap-2.5">
          <app-mascot variant="main" size="xs" alt="" />
          <span class="text-[14px] font-bold font-display tracking-tightest">Gopher<span style="color: var(--color-accent);">Gains</span></span>
        </div>
        <p class="text-[12px] font-mono" style="color: var(--color-faint);">Your training. Your progress. Your gains.</p>
      </footer>
    </div>
  `,
})
export class LandingPage {
  // A plausible 4-week consistency pattern for the hero ledger (Mon→Sun × 4).
  protected readonly grid = [
    true, true, false, true, true, false, false,
    true, false, true, true, true, false, false,
    true, true, false, true, false, true, false,
    true, true, true, false, true, false, false,
  ];

  protected readonly steps = [
    { n: '01', mascot: 'thinking'  as const, title: 'Build your library', body: 'Add the exercises you actually train. Name them, tag the muscle group, keep an execution tip for the days you forget.' },
    { n: '02', mascot: 'clipboard' as const, title: 'Compose routines',    body: 'Group exercises into a Push day, a Pull day, a leg day. Order the steps and set your weekly frequency.' },
    { n: '03', mascot: 'celebrating' as const, title: 'Log every session',  body: 'Record weight, reps and RIR between sets. Your history compounds into the clearest picture of your progress.' },
  ];

  protected readonly features = [
    {
      title: 'Precise set logging',
      body: 'Weight, reps and reps-in-reserve on every set — the detail that separates guessing from progressive overload.',
      tint: 'var(--color-accent-dim)', color: 'var(--color-accent)',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="4" height="8" rx="1"/><rect x="16" y="11" width="4" height="8" rx="1"/><line x1="8" y1="12" x2="16" y2="12" stroke-width="2.4"/><line x1="8" y1="18" x2="16" y2="18" stroke-width="2.4"/></svg>',
    },
    {
      title: 'Consistency you can see',
      body: 'A weekly ledger grid turns showing up into something visible. Streaks build; gaps stand out.',
      tint: 'var(--color-accent-dim)', color: 'var(--color-accent-light)',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="9" y1="4" x2="9" y2="22"/><line x1="15" y1="4" x2="15" y2="22"/></svg>',
    },
    {
      title: 'Records worth chasing',
      body: 'Personal bests surface as you hit them — the small wins that keep you coming back to the bar.',
      tint: 'var(--color-gold-dim)', color: 'var(--color-gold)',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M6 4h12v5a6 6 0 0 1-12 0z"/><line x1="12" y1="15" x2="12" y2="19"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="19" x2="12" y2="21"/></svg>',
    },
  ];
}
