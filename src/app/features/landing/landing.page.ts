import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlateComponent } from '../../shared/components/ui';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, PlateComponent],
  template: `
    <main class="flyer paper noisy">
      <div class="stage">
        <app-plate art="web" class="web" />
        <app-plate art="gopher" class="gopher" />
        <app-plate art="flower" class="flower" />
        <h1><img src="/art/logo.svg" alt="Gopher Gains" width="1324" height="880" /></h1>
      </div>
      <div class="venue on-field black">
        <p class="strip">Write down every set</p>
        <p class="note">A training log. Then lift a little more.</p>
        <div class="acts">
          <a routerLink="/login" class="btn big">Log in</a>
          <a routerLink="/exercises" class="btn big line">Browse exercises</a>
        </div>
      </div>
    </main>
  `,
  styles: `
    .flyer { position: relative; isolation: isolate; min-height: 100dvh; overflow: hidden; display: grid; grid-template-rows: 1fr auto; --noise: .3; }
    .stage { position: relative; isolation: isolate; min-height: 0; display: flex; align-items: center; padding: 22px var(--gut); }
    h1 { margin: 0; rotate: -3deg; width: min(66vw, 112vh); }
    h1 img { display: block; width: 100%; height: auto; max-height: 74dvh; object-fit: contain; object-position: left; }
    .plate { position: absolute; background: var(--ink); }
    .web { width: min(25vw, 330px); right: 0; top: 0; scale: -1 1; z-index: -1; }
    .gopher { width: min(31vw, 62vh); right: 1.5vw; bottom: 1vw; rotate: 4deg; z-index: -1; }
    .flower { width: min(13vw, 190px); right: 37vw; bottom: 1vw; rotate: -10deg; z-index: -1; }
    .venue { background: var(--field); color: var(--on-field); padding: clamp(16px, 2vw, 28px) var(--gut); display: grid; grid-template-columns: auto 1fr auto; gap: 8px 34px; align-items: center; }
    .venue .strip { font-weight: 900; text-transform: uppercase; letter-spacing: -.03em; line-height: 1; font-size: clamp(26px, 3.1vw, 54px); margin: 0; padding-left: .15em; }
    .venue .note { margin: 0; }
    .acts { padding: 0; }
    @media (max-width: 980px) {
      .venue { grid-template-columns: 1fr; }
      .stage { flex-direction: column; align-items: start; justify-content: start; padding-top: 34px; }
      h1 { width: 100%; }
      .gopher { width: min(74vw, 48dvh); right: 50%; translate: 50% 0; bottom: 2vw; }
      .flower { display: none; } .web { width: 40vw; }
      .btn, .acts { width: 100%; }
    }
  `,
})
export class LandingPage {}
