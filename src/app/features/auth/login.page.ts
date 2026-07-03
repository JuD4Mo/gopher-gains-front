import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { MascotComponent } from '../../shared/components/mascot.component';
import type { UserRole } from '../../models/user.model';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [RouterLink, FormsModule, MascotComponent],
  template: `
    <div class="min-h-dvh grid lg:grid-cols-[1fr_1.05fr]" style="background-color: var(--color-base);">

      <!-- Left: the form -->
      <div class="flex flex-col justify-center px-6 sm:px-10 py-12">
        <div class="w-full max-w-sm mx-auto animate-rise">
          <a routerLink="/" class="inline-flex items-center gap-1.5 text-[13px] font-medium mb-12 transition-colors w-fit hover:text-[var(--color-text)]" style="color: var(--color-muted);">
            <svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
            Back to home
          </a>

          <a routerLink="/" class="flex items-center gap-2.5 mb-10 w-fit">
            <app-mascot variant="main" size="sm" alt="Gopher Gains" />
            <span class="text-[16px] font-bold font-display tracking-tightest">Gopher<span style="color: var(--color-accent);">Gains</span></span>
          </a>

          <h1 class="text-[28px] font-bold font-display tracking-tightest mb-1.5">Welcome back.</h1>
          <p class="text-sm mb-8" style="color: var(--color-muted);">Sign in to pick up your training where you left off.</p>

          <form (ngSubmit)="submitForm()" class="flex flex-col gap-4">
            <div class="flex flex-col gap-1.5">
              <label for="email" class="text-[13px] font-medium">Email</label>
              <input id="email" type="email" [(ngModel)]="email" name="email" placeholder="you@example.com" class="input" autocomplete="email" />
            </div>

            <div class="flex flex-col gap-1.5">
              <div class="flex items-center justify-between">
                <label for="password" class="text-[13px] font-medium">Password</label>
                <a href="#" class="text-[12px] transition-colors hover:underline" style="color: var(--color-accent);">Forgot password?</a>
              </div>
              <input id="password" type="password" [(ngModel)]="password" name="password" placeholder="••••••••" class="input" autocomplete="current-password" />
            </div>

            @if (error()) {
              <p class="text-[13px] px-3 py-2.5 rounded-lg" style="background-color: var(--color-danger-dim); color: #FF7B7B; border: 1px solid rgba(207,34,46,0.24);">{{ error() }}</p>
            }

            <button type="submit" class="btn-primary w-full py-3 text-[15px] mt-1" [disabled]="loading()">
              @if (loading()) {
                <svg class="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3"/>
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                </svg>
                Signing in…
              } @else { Sign in }
            </button>
          </form>

          <div class="flex items-center gap-3 my-7">
            <div class="flex-1 h-px" style="background-color: var(--color-border);"></div>
            <span class="eyebrow-muted">Or try a demo</span>
            <div class="flex-1 h-px" style="background-color: var(--color-border);"></div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <button (click)="demoLogin('admin')" class="group flex flex-col items-start gap-2 p-4 rounded-xl text-left transition-all hover:-translate-y-0.5 hover:border-[color:var(--color-accent)]" style="background-color: var(--color-surface); border: 1px solid var(--color-border);">
              <div class="w-9 h-9 rounded-lg flex items-center justify-center" style="background-color: var(--color-accent-dim); color: var(--color-accent);">
                <svg viewBox="0 0 24 24" class="w-4.5 h-4.5" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
              </div>
              <div>
                <p class="text-[13.5px] font-semibold font-display">Demo Admin</p>
                <p class="text-[11.5px] mt-0.5 leading-snug" style="color: var(--color-muted);">Manage the platform</p>
              </div>
            </button>

            <button (click)="demoLogin('user')" class="group flex flex-col items-start gap-2 p-4 rounded-xl text-left transition-all hover:-translate-y-0.5 hover:border-[color:var(--color-gold)]" style="background-color: var(--color-surface); border: 1px solid var(--color-border);">
              <div class="w-9 h-9 rounded-lg flex items-center justify-center" style="background-color: var(--color-gold-dim); color: var(--color-gold);">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
              </div>
              <div>
                <p class="text-[13.5px] font-semibold font-display">Demo User</p>
                <p class="text-[11.5px] mt-0.5 leading-snug" style="color: var(--color-muted);">Track your workouts</p>
              </div>
            </button>
          </div>
        </div>
      </div>

      <!-- Right: the payoff -->
      <div class="relative hidden lg:flex flex-col items-center justify-center px-12 overflow-hidden" style="background-color: var(--color-surface); border-left: 1px solid var(--color-border);">
        <div class="absolute inset-0 bg-grid opacity-60 pointer-events-none" aria-hidden="true"></div>
        <div class="absolute -top-24 left-1/2 -translate-x-1/2 w-[36rem] h-[36rem] rounded-full blur-3xl opacity-30 pointer-events-none"
          style="background: radial-gradient(circle, var(--color-accent-glow), transparent 65%);" aria-hidden="true"></div>

        <div class="relative flex flex-col items-center text-center max-w-sm">
          <app-mascot variant="celebrating" size="3xl" alt="Gopher celebrating your gains" />
          <div class="flex items-baseline gap-2 mt-6">
            <span class="stat-figure text-5xl" style="color: var(--color-accent);">147</span>
            <span class="text-sm font-mono" style="color: var(--color-muted);">sessions logged</span>
          </div>
          <p class="text-2xl font-bold font-display tracking-tightest mt-6 mb-3">Your gains are waiting.</p>
          <p class="text-[15px] leading-relaxed" style="color: var(--color-muted);">Every session you log is a line in a record only you are writing. Sign in and add today's.</p>
        </div>
      </div>
    </div>
  `,
})
export class LoginPage {
  private readonly auth   = inject(AuthService);
  private readonly router = inject(Router);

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
