import { Injectable, signal } from '@angular/core';
import type { User } from '../../models/user.model';
import { t } from '../i18n/i18n';

const FLAG = 'gg_guest';

/** The person using the app without an account. Not a real user id, so it never meets one from the API. */
export const GUEST: User = { id: -1, name: t('Guest'), lastName: '', email: '', role: 'user', createdAt: '', updatedAt: '' };

/**
 * Using the app without an account: everything stays on this device until
 * the person signs in, and then it moves to their account. Its own service,
 * so the data services can ask without depending on AuthService.
 */
@Injectable({ providedIn: 'root' })
export class GuestMode {
  readonly active = signal(false);

  /** The person chose to start without an account on this device before. */
  get chosen(): boolean {
    try { return localStorage.getItem(FLAG) === '1'; } catch { return false; }
  }

  set chosen(on: boolean) {
    try { if (on) localStorage.setItem(FLAG, '1'); else localStorage.removeItem(FLAG); } catch { /* private mode */ }
  }
}
