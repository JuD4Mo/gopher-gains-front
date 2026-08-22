import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';
import type { UserRole } from '../../models/user.model';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [RouterLink, FormsModule, SafeHtmlPipe],
  template: `
    <div class="auth-page">
      <a routerLink="/" class="auth-back">&#8592; GOPHER GAINS</a>

      <section class="panel auth-panel">
        <p class="eyebrow">MEMBER ACCESS / 001</p>
        <h1>Welcome back.</h1>
        <p class="auth-copy">Pick up where your training left off.</p>

        <form class="auth-form" (ngSubmit)="submitForm()">
          <label>
            Email address
            <input type="email" [(ngModel)]="email" name="email" placeholder="you@example.com" autocomplete="email" />
          </label>
          <label>
            Password
            <input type="password" [(ngModel)]="password" name="password" placeholder="••••••••" autocomplete="current-password" />
          </label>

          @if (error()) {
            <p class="text-[13px] px-3 py-2.5" role="alert"
              style="background-color: var(--soft-red); color: var(--red);">{{ error() }}</p>
          }

          <button type="submit" class="button primary" [disabled]="loading()">
            {{ loading() ? 'Signing in…' : 'Log in' }}
            <span class="w-[15px] h-[15px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.arrowUpRight | safeHtml" aria-hidden="true"></span>
          </button>
        </form>

        <p class="auth-switch">New to Gopher Gains? <a routerLink="/">Start at home</a></p>

        <p class="eyebrow" style="margin-top: 30px; padding-top: 20px; border-top: 1px solid var(--color-border);">Or try a demo</p>
        <div class="grid grid-cols-2 gap-3">
          <button type="button" class="button" (click)="demoLogin('admin')">Demo Admin</button>
          <button type="button" class="button" (click)="demoLogin('user')">Demo User</button>
        </div>
      </section>
    </div>
  `,
})
export class LoginPage {
  private readonly auth   = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly icons = ICONS;

  protected email    = '';
  protected password = '';
  protected readonly loading = signal(false);
  protected readonly error   = signal('');

  submitForm(): void {
    this.error.set('');
    if (!this.email.trim()) { this.error.set('Enter your email address to continue.'); return; }
    if (!this.password.trim()) { this.error.set('Enter your password to continue.'); return; }
    this.loading.set(true);
    setTimeout(() => {
      this.loading.set(false);
      const role: UserRole = this.email.toLowerCase().startsWith('admin') ? 'admin' : 'user';
      this.goToRole(role);
    }, 600);
  }

  demoLogin(role: UserRole): void {
    this.goToRole(role);
  }

  private goToRole(role: UserRole): void {
    this.auth.login(role);
    this.router.navigate([role === 'admin' ? '/admin' : '/my']);
  }
}