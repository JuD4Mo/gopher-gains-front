import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ThemeService } from '../services/theme.service';
import { ToastComponent } from '../../shared/components/toast.component';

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
  imports: [RouterOutlet, RouterLink, ToastComponent],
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
        <button type="button" class="tool" (click)="theme.toggle()">{{ theme.theme() === 'dark' ? 'Light' : 'Dark' }}</button>
        <a routerLink="/account" class="tool acct" [attr.aria-current]="active('/account') ? 'page' : null">Account</a>
        <button type="button" class="tool" (click)="auth.logout()">Sign out</button>
        <a routerLink="/sessions/new" class="go">Start workout</a>
      </div>
      <button type="button" class="burger" aria-haspopup="dialog" (click)="openMenu()">Menu</button>
    </header>

    <dialog #menu aria-label="Menu" (close)="open.set(false)">
      @if (open()) {
        <div class="menu on-field black">
          <div class="row"><span class="note">{{ auth.me()?.name ?? '' }} {{ auth.me()?.lastName ?? '' }}{{ auth.me() ? ', ' : '' }}{{ auth.isAdmin() ? 'administrator' : 'member' }}</span><button type="button" class="link" (click)="closeMenu()">Close</button></div>
          <ol>
            @for (item of items(); track item.route; let i = $index) {
              <li><a class="shout" [routerLink]="item.route" [class.on]="active(item.route)" (click)="closeMenu()"><span class="note">{{ i + 1 }}</span>{{ item.label }}</a></li>
            }
          </ol>
          <div class="acts">
            <a routerLink="/sessions/new" class="btn" (click)="closeMenu()">Start workout</a>
            <button type="button" class="link" (click)="theme.toggle()">{{ theme.theme() === 'dark' ? 'Light theme' : 'Dark theme' }}</button>
            <a routerLink="/account" class="link" (click)="closeMenu()">Account</a>
            <button type="button" class="link" (click)="auth.logout()">Sign out</button>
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
