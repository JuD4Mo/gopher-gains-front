import { Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ThemeService } from '../services/theme.service';
import { SyncStatusComponent } from '../offline/sync-status.component';
import { ToastComponent } from '../../shared/components/toast.component';
import { watchKeyboard } from '../../shared/keyboard';
import { ToastService } from '../../shared/services/toast.service';
import { GuestAdopt } from '../offline/guest-adopt';
import { TPipe, lang, setLang, t, plural } from '../i18n/i18n';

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
  imports: [TPipe, RouterOutlet, RouterLink, ToastComponent, SyncStatusComponent],
  template: `
    <a class="skip" href="#main" (click)="$event.preventDefault(); main.focus()">{{ 'Skip to content' | t }}</a>
    <header class="mast">
      <a [routerLink]="home()" class="mark" [attr.aria-label]="'Gopher Gains home' | t"><i aria-hidden="true"></i></a>
      <nav [attr.aria-label]="'Main' | t">
        @for (item of items(); track item.route) {
          <a [routerLink]="item.route" [class.on]="active(item.route)" [attr.aria-current]="active(item.route) ? 'page' : null">{{ item.label | t }}</a>
        }
      </nav>
      <div class="tools">
        <app-sync-status />
        <button type="button" class="tool" (click)="theme.toggle()">{{ (theme.theme() === 'dark' ? 'Light' : 'Dark') | t }}</button>
        <a routerLink="/account" class="tool acct" [attr.aria-current]="active('/account') ? 'page' : null">{{ 'Account' | t }}</a>
        @if (auth.guest()) { @if (auth.accounts) { <a routerLink="/account" class="tool">{{ 'Sign in' | t }}</a> } }
        @else { <button type="button" class="tool" (click)="auth.logout()">{{ 'Sign out' | t }}</button> }
        <a routerLink="/sessions/new" class="go">{{ 'Start workout' | t }}</a>
      </div>
      <app-sync-status class="sync-small" />
      <button type="button" class="burger" aria-haspopup="dialog" (click)="openMenu()">{{ 'Menu' | t }}</button>
    </header>

    <dialog #menu class="side-menu" [attr.aria-label]="'Menu' | t" (close)="open.set(false)" (click)="$event.target === menu && closeMenu()">
      @if (open()) {
        <div class="menu">
          <div class="top">
            <p><b>{{ auth.me()?.name ?? '' }} {{ auth.me()?.lastName ?? '' }}</b><span class="note">{{ (auth.guest() ? 'Without an account' : auth.isAdmin() ? 'Administrator' : 'Member') | t }}</span></p>
            <button type="button" class="shut" [attr.aria-label]="'Close menu' | t" (click)="closeMenu()"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="2" /></svg></button>
          </div>
          <nav [attr.aria-label]="'Menu' | t">
            @for (item of items(); track item.route) {
              <a [routerLink]="item.route" [class.on]="active(item.route)" [attr.aria-current]="active(item.route) ? 'page' : null" (click)="closeMenu()">{{ item.label | t }}</a>
            }
          </nav>
          <div class="low">
            <div class="line"><span>{{ 'Theme' | t }}</span>
              <span class="two" role="group" [attr.aria-label]="'Theme' | t">
                <button type="button" [attr.aria-pressed]="theme.theme() === 'light'" (click)="theme.theme() === 'dark' && theme.toggle()">{{ 'Light' | t }}</button>
                <button type="button" [attr.aria-pressed]="theme.theme() === 'dark'" (click)="theme.theme() === 'light' && theme.toggle()">{{ 'Dark' | t }}</button>
              </span></div>
            <div class="line"><span>{{ 'Language' | t }}</span>
              <span class="two" role="group" [attr.aria-label]="'Language' | t">
                <button type="button" lang="en" [attr.aria-pressed]="lang === 'en'" (click)="setLang('en')">English</button>
                <button type="button" lang="es" [attr.aria-pressed]="lang === 'es'" (click)="setLang('es')">Español</button>
              </span></div>
            <a class="line" routerLink="/account" [attr.aria-current]="active('/account') ? 'page' : null" (click)="closeMenu()">{{ 'Account' | t }}</a>
            @if (auth.guest()) { <a class="line" routerLink="/trash" [attr.aria-current]="active('/trash') ? 'page' : null" (click)="closeMenu()">{{ 'Trash' | t }}</a> @if (auth.accounts) { <a class="line" routerLink="/account" (click)="closeMenu()">{{ 'Sign in' | t }}</a> } }
            @else { <button type="button" class="line" (click)="auth.logout()">{{ 'Sign out' | t }}</button> }
            <a routerLink="/sessions/new" class="btn wide" (click)="closeMenu()">{{ 'Start workout' | t }}</a>
          </div>
        </div>
      }
    </dialog>

    <main id="main" #main class="shell" tabindex="-1" style="outline: 0"><router-outlet /></main>

    <nav class="dock" [attr.aria-label]="'Quick' | t">
      <a [routerLink]="home()" [class.on]="active(home())">{{ 'Overview' | t }}</a>
      <a routerLink="/routines" [class.on]="active('/routines')">{{ 'Routines' | t }}</a>
      <a routerLink="/sessions/new" class="mid">{{ 'Start' | t }}</a>
      <a routerLink="/sessions" [class.on]="active('/sessions')">{{ 'Sessions' | t }}</a>
      <a routerLink="/progress" [class.on]="active('/progress')">{{ 'Progress' | t }}</a>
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
    inject(DestroyRef).onDestroy(watchKeyboard());
    // Right after signing in: say what moved from this device to the account.
    const adopt = inject(GuestAdopt);
    const toast = inject(ToastService);
    effect(() => {
      const a = adopt.adopted();
      if (!a) return;
      toast.show(t('Moved {sessions} and {routines} to your account', {
        sessions: plural(a.sessions, '{n} session', '{n} sessions'), routines: plural(a.routines, '{n} routine', '{n} routines') }));
      adopt.adopted.set(null);
    });
  }

  private readonly url = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );

  protected readonly home = this.auth.home;
  protected readonly lang = lang;
  protected readonly setLang = setLang;

  protected readonly items = computed(() => NAV.filter((i) => !i.only || i.only === this.auth.currentRole()));

  protected active(route: string): boolean {
    const url = this.url().split(/[?#]/)[0];
    if (url === '/sessions/new') return false;
    return url === route || url.startsWith(route + '/');
  }

  protected openMenu(): void { this.open.set(true); this.menu().nativeElement.showModal(); }
  protected closeMenu(): void { this.menu().nativeElement.close(); this.open.set(false); }
}
