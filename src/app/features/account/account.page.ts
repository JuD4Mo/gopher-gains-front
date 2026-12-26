import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { BackupService } from '../../core/offline/backup';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { UserService } from '../../services/user.service';
import { ErrorComponent, PageHeadComponent, PlateComponent } from '../../shared/components/ui';
import { apiMessage, fullDate } from '../../shared/format';
import { ToastService } from '../../shared/services/toast.service';
import { TPipe, lang, plural, setLang, t } from '../../core/i18n/i18n';

@Component({
  selector: 'app-account',
  imports: [TPipe, FormsModule, RouterLink, PageHeadComponent, PlateComponent, ErrorComponent, ConfirmDialogComponent],
  template: `
    <div class="sheet">
      <app-page-head title="Account" art="halves" />
      <app-error [message]="error()" />
      @if (auth.guest()) {
        <div class="form">
          <div class="body">
            <div class="fld"><span>{{ 'Without an account' | t }}</span>
              <p class="mail">{{ 'Everything you log is only on this device.' | t }}</p>
              @if (auth.accounts) { <p class="note">{{ 'Sign in or create an account to keep it safe and use it on your other devices. What you did here moves to the account.' | t }}</p> }
              @else { <p class="note">{{ 'There are no accounts yet. If you delete the app or clear the browser data, what you logged is lost, unless you keep a backup.' | t }}</p> }
            </div>
            @if (auth.accounts) { <div class="acts">
              <button type="button" class="btn big" [disabled]="busy()" (click)="enter('login')">{{ 'Log in' | t }}</button>
              <button type="button" class="btn big line" [disabled]="busy()" (click)="enter('register')">{{ 'Create account' | t }}</button>
            </div> }
            <div class="pass">
              <h2 class="shout h2">{{ 'Backup' | t }}</h2>
              <p class="note">{{ 'A file with all your workouts, routines and exercises. Keep it outside this device: in your cloud, or send it to yourself.' | t }}</p>
              <p class="last">{{ lastBackup() ? ('Last backup: {day}' | t: { day: fullDate(lastBackup()!) }) : ('You have not made a backup yet.' | t) }}</p>
              <div class="acts">
                <button type="button" class="btn" [disabled]="busy()" (click)="saveBackup()">{{ 'Save a backup' | t }}</button>
                <button type="button" class="btn line" [disabled]="busy()" (click)="picker.click()">{{ 'Restore a backup' | t }}</button>
                <input #picker type="file" hidden (change)="restoreBackup(picker)" />
              </div>
              <p class="note told" role="status">{{ restored() || ('Restoring adds to what is here and never erases it.' | t) }}</p>
              <app-error [message]="backupError()" />
            </div>
            <div class="pass">
              <h2 class="shout h2">{{ 'This device' | t }}</h2>
              <p class="note">{{ 'Erases your sessions, sets and routines from this device and goes back to the start.' | t }}</p>
              <div class="acts"><button type="button" class="btn line" (click)="erase()">{{ 'Erase my data' | t }}</button><a routerLink="/trash" class="link">{{ 'Open the trash' | t }}</a></div>
            </div>
          </div>
          <app-plate art="lunar" />
        </div>
        <app-confirm-dialog />
      } @else if (auth.me(); as me) {
        <form class="form" (ngSubmit)="save()">
          <div class="body">
            <label class="fld"><span>{{ 'First name' | t }}</span><input class="in" [(ngModel)]="name" name="name" autocomplete="given-name" maxlength="50" /></label>
            <label class="fld"><span>{{ 'Last name' | t }}</span><input class="in" [(ngModel)]="lastName" name="lastName" autocomplete="family-name" maxlength="50" /></label>
            <div class="fld"><span>{{ 'Email' | t }}</span><p class="mail">{{ me.email }}</p><p class="note">{{ 'Ask an administrator to change it.' | t }}</p></div>
            <div class="acts"><button class="btn big" [disabled]="busy()">{{ (busy() ? 'Saving' : 'Save changes') | t }}</button></div>
            <div class="pass">
              <h2 class="shout h2">{{ 'Password' | t }}</h2>
              <p class="note">{{ 'You type your current password first, then the new one.' | t }}</p>
              <div class="acts"><button type="button" class="btn line" (click)="password()">{{ 'Change password' | t }}</button></div>
            </div>
          </div>
          <app-plate art="lunar" />
        </form>
      } @else {
        <app-error message="Your account could not be loaded. Reload the page to try again." />
      }
      <section class="lang">
        <h2 class="shout h2">{{ 'Language' | t }}</h2>
        <div class="two" role="group" [attr.aria-label]="'Language' | t">
          <button type="button" lang="en" [attr.aria-pressed]="lang === 'en'" (click)="setLang('en')">English</button>
          <button type="button" lang="es" [attr.aria-pressed]="lang === 'es'" (click)="setLang('es')">Español</button>
        </div>
      </section>
    </div>
  `,
  styles: `
    .mail { font-size: clamp(21px, 2.1vw, 29px); margin: 0; padding: 6px 0; overflow-wrap: anywhere; }
    .pass { border-top: 2px solid var(--ink); padding-top: 26px; margin-top: 20px; }
    .told { margin-top: 14px; }
    .last { margin: 10px 0 0; font-weight: 700; }
    .lang { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 30px; border-top: 2px solid var(--ink); padding-top: 22px; margin-top: 40px; }
    .two { display: flex; border: 2px solid var(--ink); }
    .two button { min-height: 48px; padding: 0 22px; font-size: 16px; }
    .two [aria-pressed='true'] { background: var(--ink); color: var(--ground); font-weight: 700; }
  `,
})
export class AccountPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly users = inject(UserService);
  private readonly toast = inject(ToastService);

  protected readonly lang = lang;
  protected readonly setLang = setLang;
  protected readonly name = signal('');
  protected readonly lastName = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly backup = inject(BackupService);
  protected readonly fullDate = fullDate;
  protected readonly lastBackup = signal<string | null>(null);
  /** What the restore brought back, in words. */
  protected readonly restored = signal('');
  /** Next to its buttons: the page's own error is far above them on a phone. */
  protected readonly backupError = signal<string | null>(null);

  protected async saveBackup() {
    this.busy.set(true); this.backupError.set(null); this.restored.set('');
    try { if (await this.backup.save()) this.lastBackup.set(await this.backup.last()); }
    catch { this.backupError.set('The copy could not be saved. Try again.'); }
    this.busy.set(false);
  }

  protected async restoreBackup(picker: HTMLInputElement) {
    const file = picker.files?.[0];
    if (!file) return;
    this.busy.set(true); this.backupError.set(null); this.restored.set('');
    try {
      const r = await this.backup.restore(await file.text());
      const parts = [
        r.sessions && plural(r.sessions, '{n} session', '{n} sessions'), r.sets && plural(r.sets, '{n} set', '{n} sets'),
        r.routines && plural(r.routines, '{n} routine', '{n} routines'), r.exercises && plural(r.exercises, '{n} exercise', '{n} exercises'),
      ].filter(Boolean);
      this.restored.set(parts.length ? t('Restored: {what}.', { what: parts.join(', ') }) : t('Everything in this backup was already here.'));
    } catch (err) { this.backupError.set((err as Error).message); }
    picker.value = ''; // so the same file can be picked again
    this.busy.set(false);
  }

  ngOnInit() {
    if (this.auth.guest()) void this.backup.last().then((at) => this.lastBackup.set(at));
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
      message: 'Your sessions, sets and routines on this device are deleted, and the trash too. This cannot be undone.',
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
