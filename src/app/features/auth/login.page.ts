import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ErrorComponent, PlateComponent } from '../../shared/components/ui';
import { TPipe } from '../../core/i18n/i18n';

@Component({
  selector: 'app-login',
  imports: [TPipe, RouterLink, ErrorComponent, PlateComponent],
  template: `
    <main class="door">
      <section class="left on-field black noisy">
        <app-plate art="gopher" />
        <a routerLink="/" class="link">Gopher Gains</a>
        @let head = ('Back to it' | t).split(' ');
        <h1 class="shout">{{ head[0] }}<br />{{ head.slice(1).join(' ') }}</h1>
      </section>
      <section class="right">
        @if (!auth.available()) { <app-error [message]="'The sign in service is not responding. Try again in a moment.' | t" /> }
        <app-error [message]="error()" />
        <button type="button" class="btn big wide" [disabled]="busy()" (click)="go('login')">{{ (busy() ? 'Opening' : 'Log in') | t }}</button>
        <div class="new">
          <p class="note">{{ 'First time here?' | t }}</p>
          <button type="button" class="btn line" [disabled]="busy()" (click)="go('register')">{{ 'Create account' | t }}</button>
        </div>
        <a routerLink="/" class="link">{{ 'Start at home' | t }}</a>
      </section>
    </main>
  `,
  styles: `
    .door { min-height: 100dvh; display: grid; grid-template-columns: 7fr 5fr; }
    .left { position: relative; isolation: isolate; overflow: hidden; background: var(--field); color: var(--on-field); padding: calc(22px + env(safe-area-inset-top)) var(--gut) 3vw; display: flex; flex-direction: column; justify-content: space-between; align-items: start; }
    .left .plate { position: absolute; z-index: -1; width: min(80%, 80vh); right: 1%; top: 1%; background: #F0EFE7; }
    h1 { font-size: clamp(90px, 15vw, 250px); margin-left: -.02em; line-height: .8; rotate: -5deg; transform-origin: left bottom; -webkit-text-stroke: .075em #121512; paint-order: stroke fill; text-shadow: .03em .04em 0 #121512, .06em .08em 0 #121512; }
    .right { display: flex; flex-direction: column; justify-content: center; align-items: start; gap: 30px; padding: 40px var(--gut); }
    .new { border-top: 2px solid var(--ink); padding-top: 18px; display: grid; gap: 12px; justify-items: start; width: 100%; }
    @media (max-width: 860px) { .door { grid-template-columns: 1fr; } .left { min-height: 40dvh; } h1 { font-size: 24vw; } .left .plate { width: 62%; right: -2%; top: 4%; } }
  `,
})
export class LoginPage {
  protected readonly auth = inject(AuthService);
  private readonly back: string | undefined = inject(ActivatedRoute).snapshot.queryParamMap.get('back') ?? undefined;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async go(what: 'login' | 'register') {
    this.busy.set(true); this.error.set(null);
    try {
      await this.auth[what](this.back);
    } catch {
      this.error.set('The sign in service is not responding. Try again in a moment.');
      this.busy.set(false);
    }
  }
}
