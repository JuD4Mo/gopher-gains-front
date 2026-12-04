import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { UserService } from '../../services/user.service';
import { ErrorComponent, PageHeadComponent, PlateComponent } from '../../shared/components/ui';
import { apiMessage } from '../../shared/format';
import { ToastService } from '../../shared/services/toast.service';

@Component({
  selector: 'app-account',
  imports: [FormsModule, PageHeadComponent, PlateComponent, ErrorComponent],
  template: `
    <div class="sheet">
      <app-page-head title="Account" art="halves" />
      <app-error [message]="error()" />
      @if (auth.me(); as me) {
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

  protected async password() {
    this.error.set(null);
    try { await this.auth.changePassword(); }
    catch { this.error.set('The sign in service is not responding. Try again in a moment.'); }
  }
}
