import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { LandingPage } from './features/landing/landing.page';

const SEEN = 'gg_splash';

/**
 * The cover greets the person for a moment each time the app opens, also when
 * they are already signed in and go straight to their pages. A tap skips it.
 * Once per opening: reloading the same tab does not show it again.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, LandingPage],
  template: `
    <router-outlet />
    @if (splash()) {
      <div class="splash" [class.out]="leaving()" (click)="skip()" aria-hidden="true"><app-landing [splash]="true" /></div>
    }
  `,
  styles: `
    .splash { position: fixed; inset: 0; z-index: 100; background: var(--ground); cursor: pointer; transition: opacity .35s var(--ease, ease); }
    .splash.out { opacity: 0; pointer-events: none; }
    @media (prefers-reduced-motion: reduce) { .splash { transition: none; } }
  `,
})
export class App {
  private readonly auth = inject(AuthService);
  protected readonly splash = signal(this.auth.isAuthenticated() && !seen());
  protected readonly leaving = signal(false);
  private readonly timer = this.splash() ? setTimeout(() => this.skip(), 1500) : undefined;

  constructor() {
    if (this.splash()) remember();
  }

  protected skip(): void {
    clearTimeout(this.timer);
    this.leaving.set(true);
    setTimeout(() => this.splash.set(false), 350);
  }
}

function seen(): boolean {
  try { return sessionStorage.getItem(SEEN) === '1'; } catch { return false; }
}
function remember(): void {
  try { sessionStorage.setItem(SEEN, '1'); } catch { /* private mode */ }
}
