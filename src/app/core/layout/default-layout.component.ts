import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ThemeService } from '../services/theme.service';
import { SyncStatusComponent } from '../offline/sync-status.component';
import { ToastComponent } from '../../shared/components/toast.component';
import { ToastService } from '../../shared/services/toast.service';
import { GuestAdopt } from '../offline/guest-adopt';

interface NavItem { label: string; route: string; only?: 'admin' | 'user'; }

const NAV: NavItem[] = [
  { label: 'Overview', route: '/admin', only: 'admin' },
  { label: 'Overview', route: '/my', only: 'user' },
  { label: 'Exercises', route: '/exercises' },
  { label: 'Routines', route: '/routines' },
  { label: 'Sessions', route: '/sessions' },
  { label: 'Progress', route: '/progress' },
  { label: 'Users', route: '/users', only: 'admin' },
  { label: 'Assignments', route: '/assignments', only: 'admin' },
];

@Component({
  selector: 'app-default-layout',
  imports: [RouterOutlet, RouterLink, ToastComponent, SyncStatusComponent],
  template: `
    <a class="skip" href="#main" (click)="$event.preventDefault(); main.focus()">Skip to content</a>
    <header class="mast">
      <a [routerLink]="home()" class="mark" aria-label="Gopher Gains home"><i aria-hidden="true"></i></a>
      <nav aria-label="Main">
        @for (item of items(); track item.route) {
          <a [routerLink]="item.route" [class.on]="active(item.route)" [attr.aria-current]="active(item.route) ? 'page' : null">{{ item.label }}</a>
        }
      </nav>
      <div class="tools">
        <app-sync-status />
        <button type="button" class="tool" (click)="theme.toggle()">{{ theme.theme() === 'dark' ? 'Light' : 'Dark' }}</button>
        <a routerLink="/account" class="tool acct" [attr.aria-current]="active('/account') ? 'page' : null">Account</a>
        @if (auth.guest()) { <a routerLink="/account" class="tool">Sign in</a> }
        @else { <button type="button" class="tool" (click)="auth.logout()">Sign out</button> }
        <a routerLink="/sessions/new" class="go">Start workout</a>
      </div>
      <app-sync-status class="sync-small" />
      <button type="button" class="burger" aria-haspopup="dialog" (click)="openMenu()">Menu</button>
    </header>

    <dialog #menu class="side-menu" aria-label="Menu" (close)="open.set(false)" (click)="$event.target === menu && closeMenu()">
      @if (open()) {
        <div class="menu">
          <div class="top">
            <p><b>{{ auth.me()?.name ?? '' }} {{ auth.me()?.lastName ?? '' }}</b><span class="note">{{ auth.guest() ? 'Without an account' : auth.isAdmin() ? 'Administrator' : 'Member' }}</span></p>
            <button type="button" class="shut" aria-label="Close menu" (click)="closeMenu()"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="2" /></svg></button>
          </div>
          <nav aria-label="Menu">
            @for (item of items(); track item.route) {
              <a [routerLink]="item.route" [class.on]="active(item.route)" [attr.aria-current]="active(item.route) ? 'page' : null" (click)="closeMenu()">{{ item.label }}</a>
            }
          </nav>
          <div class="low">
            <div class="line"><span>Theme</span>
              <span class="two" role="group" aria-label="Theme">
                <button type="button" [attr.aria-pressed]="theme.theme() === 'light'" (click)="theme.theme() === 'dark' && theme.toggle()">Light</button>
                <button type="button" [attr.aria-pressed]="theme.theme() === 'dark'" (click)="theme.theme() === 'light' && theme.toggle()">Dark</button>
              </span></div>
            <a class="line" routerLink="/account" [attr.aria-current]="active('/account') ? 'page' : null" (click)="closeMenu()">Account</a>
            @if (auth.guest()) { <a class="line" routerLink="/account" (click)="closeMenu()">Sign in</a> }
            @else { <button type="button" class="line" (click)="auth.logout()">Sign out</button> }
            <a routerLink="/sessions/new" class="btn wide" (click)="closeMenu()">Start workout</a>
          </div>
        </div>
      }
    </dialog>

    <main id="main" #main class="shell" tabindex="-1" style="outline: 0"><router-outlet /></main>

    <nav class="dock" aria-label="Quick">
      <a [routerLink]="home()" [class.on]="active(home())">Overview</a>
      <a routerLink="/routines" [class.on]="active('/routines')">Routines</a>
      <a routerLink="/sessions/new" class="mid">Start</a>
      <a routerLink="/sessions" [class.on]="active('/sessions')">Sessions</a>
      <a routerLink="/progress" [class.on]="active('/progress')">Progress</a>
    </nav>
    <app-toast />
  `,
})
export class DefaultLayoutComponent {
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly menu = viewChild.required<ElementRef<HTMLDialogElement>>('menu');
  protected readonly open = signal(false);

  constructor() {
    // Right after signing in: say what moved from this device to the account.
    const adopt = inject(GuestAdopt);
    const toast = inject(ToastService);
    effect(() => {
      const a = adopt.adopted();
      if (!a) return;
      const n = (k: number, one: string) => `${k} ${one}${k === 1 ? '' : 's'}`;
      toast.show(`Moved ${n(a.sessions, 'session')} and ${n(a.routines, 'routine')} to your account`);
      adopt.adopted.set(null);
    });
  }

  private readonly url = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );

  protected readonly home = this.auth.home;
  protected readonly items = computed(() => NAV.filter((i) => !i.only || i.only === this.auth.currentRole()));

  protected active(route: string): boolean {
    const url = this.url().split(/[?#]/)[0];
    if (url === '/sessions/new') return false;
    return url === route || url.startsWith(route + '/');
  }

  protected openMenu(): void { this.open.set(true); this.menu().nativeElement.showModal(); }
  protected closeMenu(): void { this.menu().nativeElement.close(); this.open.set(false); }
}
