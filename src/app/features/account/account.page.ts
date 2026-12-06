import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { UserService } from '../../services/user.service';
import { ErrorComponent, PageHeadComponent, PlateComponent } from '../../shared/components/ui';
import { apiMessage } from '../../shared/format';
import { ToastService } from '../../shared/services/toast.service';

@Component({
  selector: 'app-account',
  imports: [FormsModule, PageHeadComponent, PlateComponent, ErrorComponent, ConfirmDialogComponent],
  template: `
    <div class="sheet">
      <app-page-head title="Account" art="halves" />
      <app-error [message]="error()" />
      @if (auth.guest()) {
        <div class="form">
          <div class="body">
            <div class="fld"><span>Without an account</span>
              <p class="mail">Everything you log is only on this device.</p>
              <p class="note">Sign in or create an account to keep it safe and use it on your other devices. What you did here moves to the account.</p>
            </div>
            <div class="acts">
              <button type="button" class="btn big" [disabled]="busy()" (click)="enter('login')">Log in</button>
              <button type="button" class="btn big line" [disabled]="busy()" (click)="enter('register')">Create account</button>
            </div>
            <div class="pass">
              <h2 class="shout h2">This device</h2>
              <p class="note">Erases your sessions, sets and routines from this device and goes back to the start.</p>
              <div class="acts"><button type="button" class="btn line" (click)="erase()">Erase my data</button></div>
            </div>
          </div>
          <app-plate art="lunar" />
        </div>
        <app-confirm-dialog />
      } @else if (auth.me(); as me) {
        <form class="form" (ngSubmit)="save()">
          <div class="body">
            <label class="fld"><span>First name</span><input class="in" [(ngModel)]="name" name="name" autocomplete="given-name" maxlength="50" /></label>
            <label class="fld"><span>Last name</span><input class="in" [(ngModel)]="lastName" name="lastName" autocomplete="family-name" maxlength="50" /></label>
            <div class="fld"><span>Email</span><p class="mail">{{ me.email }}</p><p class="note">Ask an administrator to change it.</p></div>
            <div class="acts"><button class="btn big" [disabled]="busy()">{{ busy() ? 'Saving' : 'Save changes' }}</button></div>
            <div class="pass">
              <h2 class="shout h2">Password</h2>
              <p class="note">You type your current password first, then the new one.</p>
              <div class="acts"><button type="button" class="btn line" (click)="password()">Change password</button></div>
            </div>
          </div>
          <app-plate art="lunar" />
        </form>
      } @else {
        <app-error message="Your account could not be loaded. Reload the page to try again." />
      }
    </div>
  `,
  styles: `
    .mail { font-size: clamp(21px, 2.1vw, 29px); margin: 0; padding: 6px 0; overflow-wrap: anywhere; }
    .pass { border-top: 2px solid var(--ink); padding-top: 26px; margin-top: 20px; }
  `,
})
export class AccountPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly users = inject(UserService);
  private readonly toast = inject(ToastService);

  protected readonly name = signal('');
  protected readonly lastName = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit() {
    this.name.set(this.auth.me()?.name ?? '');
    this.lastName.set(this.auth.me()?.lastName ?? '');
    if (this.auth.passwordChanged()) {
      this.auth.passwordChanged.set(false);
      this.toast.show('Password changed');
    }
  }

  protected save() {
    const dto = { name: this.name().trim(), lastName: this.lastName().trim() };
    if (!dto.name || !dto.lastName) { this.error.set('First name and last name are required.'); return; }
    this.busy.set(true); this.error.set(null);
    this.users.updateMe(dto).subscribe({
      next: ({ data }) => { this.auth.me.set(data); this.busy.set(false); this.toast.show('Account saved'); },
      error: (err) => { this.error.set(apiMessage(err)); this.busy.set(false); },
    });
  }

  private readonly dialog = viewChild(ConfirmDialogComponent);

  /** Leaves for Keycloak; the data on this device moves to the account on the way back. */
  protected async enter(what: 'login' | 'register') {
    this.busy.set(true); this.error.set(null);
    try { await this.auth[what]('/my'); }
    catch {
      this.error.set('The sign in service cannot be reached. Check your connection and try again; your data stays here.');
      this.busy.set(false);
    }
  }

  protected erase() {
    this.dialog()?.open({
      title: 'Erase your data?',
      message: 'Your sessions, sets and routines on this device are deleted. This cannot be undone.',
      confirmText: 'Erase',
      onConfirm: () => void this.auth.leaveGuest(),
    });
  }

  protected async password() {
    this.error.set(null);
    try { await this.auth.changePassword(); }
    catch { this.error.set('The sign in service is not responding. Try again in a moment.'); }
  }
}
