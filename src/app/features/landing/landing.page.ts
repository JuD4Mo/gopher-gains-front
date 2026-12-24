import { Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PlateComponent } from '../../shared/components/ui';
import { canInstallOnIos } from '../../shared/install';
import { TPipe, lang, setLang } from '../../core/i18n/i18n';

@Component({
  selector: 'app-landing',
  imports: [TPipe, RouterLink, PlateComponent],
  template: `
    <main class="flyer paper noisy">
      <div class="stage">
        <app-plate art="web" class="web" />
        <app-plate art="gopher" class="gopher" />
        <app-plate art="flower" class="flower" />
        <h1><img src="/art/logo.svg" alt="Gopher Gains" width="1324" height="880" /></h1>
      </div>
      <div class="venue on-field black" [class.two]="auth.accounts && !splash()">
        <p class="strip">{{ 'Write down every set' | t }}</p>
        @if (!splash()) {
        <p class="note">{{ (auth.accounts ? 'A training log. Then lift a little more. Without an account it stays on this device; sign in later to keep it.' : 'A training log. Then lift a little more. What you log stays on this device.') | t }}
          @if (install) { <b class="ios">{{ 'On iPhone, install it before you start: in Safari tap Share, then Add to Home Screen. The installed app keeps its own data.' | t }}</b> }</p>
        <div class="acts">
          @if (auth.accounts) { <a routerLink="/login" class="btn big">{{ 'Log in' | t }}</a> }
          <button type="button" class="btn big" [class.line]="auth.accounts" [disabled]="busy()" (click)="start()">{{ (auth.accounts ? 'Start without an account' : 'Start') | t }}</button>
          <button type="button" class="link lang" [attr.lang]="other" (click)="setLang(other)">{{ other === 'es' ? 'Español' : 'English' }}</button>
        </div>
        }
      </div>
    </main>
  `,
  styles: `
    .flyer { position: relative; isolation: isolate; min-height: 100dvh; overflow: hidden; display: grid; grid-template-rows: 1fr auto; --noise: .3; }
    .stage { position: relative; isolation: isolate; min-height: 0; display: flex; align-items: center; padding: calc(22px + env(safe-area-inset-top)) var(--gut) 22px; }
    h1 { margin: 0; rotate: -3deg; width: min(66vw, 112vh); }
    h1 img { display: block; width: 100%; height: auto; max-height: 74dvh; object-fit: contain; object-position: left; }
    .plate { position: absolute; background: var(--ink); }
    .web { width: min(25vw, 330px); right: 0; top: env(safe-area-inset-top); scale: -1 1; z-index: -1; }
    .gopher { width: min(31vw, 62vh); right: 1.5vw; bottom: 1vw; rotate: 4deg; z-index: -1; }
    .flower { width: min(13vw, 190px); right: 37vw; bottom: 1vw; rotate: -10deg; z-index: -1; }
    .venue { background: var(--field); color: var(--on-field); padding: clamp(16px, 2vw, 28px) var(--gut) calc(clamp(16px, 2vw, 28px) + env(safe-area-inset-bottom)); display: grid; grid-template-columns: auto 1fr auto; gap: 8px 34px; align-items: center; }
    .venue .strip { font-weight: 900; text-transform: uppercase; letter-spacing: -.03em; line-height: 1; font-size: clamp(26px, 3.1vw, 54px); margin: 0; padding-left: .15em; }
    .venue .note { margin: 0; }
    .ios { display: block; margin-top: 8px; color: var(--on-field); }
    .acts { padding: 0; }
    .lang { color: inherit; min-height: 44px; }
    /* With two buttons the words get no room between them and the title: they go under it. */
    @media (min-width: 981px) { .two { grid-template-columns: 1fr auto; } .two .acts { grid-column: 2; grid-row: 1 / 3; } }
    @media (max-width: 980px) {
      .venue { grid-template-columns: 1fr; }
      .stage { flex-direction: column; align-items: start; justify-content: start; padding-top: calc(34px + env(safe-area-inset-top)); }
      h1 { width: 100%; }
      .gopher { width: min(74vw, 48dvh); right: 50%; translate: 50% 0; bottom: 2vw; }
      .flower { display: none; } .web { width: 40vw; }
      .btn, .acts { width: 100%; }
    }
  `,
})
export class LandingPage {
  /** Shown for a moment when the app opens, without the buttons. */
  readonly splash = input(false);
  protected readonly auth = inject(AuthService);
  protected readonly install = canInstallOnIos();
  private readonly router = inject(Router);
  protected readonly busy = signal(false);
  /** The language the link switches to. */
  protected readonly other = lang === 'es' ? 'en' : 'es';
  protected readonly setLang = setLang;

  /** Straight in: the data stays on this device until the person signs in. */
  protected async start() {
    this.busy.set(true);
    await this.auth.startGuest();
    await this.router.navigate(['/my']);
  }
}
