import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import Keycloak from 'keycloak-js';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { ApiResponse } from '../../models/api-response.model';
import type { User, UserRole } from '../../models/user.model';
import { GUEST, GuestMode } from '../offline/guest';
import { GuestAdopt } from '../offline/guest-adopt';
import { SyncService } from '../offline/sync.service';

/** offline_access gives a refresh token that lasts while the app is used at least every 30 days. */
const SCOPE = 'openid offline_access';
const TOKENS = 'gg_kc';
const ME = 'gg_me';

interface Tokens { token: string; refreshToken: string; idToken?: string; }

function read<T>(key: string): T | null {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : null; } catch { return null; }
}
function write(key: string, value: unknown): void {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
}

/**
 * Signs people in with Keycloak. The tokens are kept on the device so the app
 * opens without internet; it reconnects to Keycloak when the connection comes
 * back. Signing out removes them.
 *
 * Someone can also start without an account (guest): the app then never talks
 * to Keycloak or the API until they sign in, and what they did moves to the
 * account.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly sync = inject(SyncService);
  private readonly guestMode = inject(GuestMode);
  private readonly adopt = inject(GuestAdopt);
  private kc = this.create();
  private started = false;
  private retry: ReturnType<typeof setInterval> | undefined;

  readonly currentRole = signal<UserRole | null>(null);
  readonly isAuthenticated = computed(() => this.currentRole() !== null);
  readonly isAdmin = computed(() => this.currentRole() === 'admin');
  /** The signed in user as the API knows it. */
  readonly me = signal<User | null>(null);
  /** False when Keycloak could not be reached. */
  readonly available = signal(true);
  /** Signed in from what the device saved, because Keycloak cannot be reached. */
  readonly offline = signal(false);
  /** True right after coming back from a successful password change. */
  readonly passwordChanged = signal(false);
  readonly home = computed(() => (this.isAdmin() ? '/admin' : '/my'));
  /** Using the app without an account. */
  readonly guest = this.guestMode.active;
  /** Whether there is a server to sign in to. Without one the app never offers it. */
  readonly accounts = environment.accounts;

  private create(): Keycloak {
    const kc = new Keycloak({ url: environment.keycloakUrl, realm: environment.keycloakRealm, clientId: environment.keycloakClient });
    kc.onAuthSuccess = () => { this.save(kc); this.readRole(kc); };
    kc.onAuthRefreshSuccess = () => { this.save(kc); this.readRole(kc); };
    kc.onActionUpdate = (status, action) => this.passwordChanged.set(status === 'success' && action === 'UPDATE_PASSWORD');
    kc.onAuthLogout = () => this.clear();
    return kc;
  }

  async init(): Promise<void> {
    const saved = read<Tokens>(TOKENS);
    // Nobody signed in on this device: open right away, without waiting for a
    // server that may not be there (a phone's first start). Keycloak starts
    // when the person taps Log in, and again here when they come back.
    if (!saved && !this.backFromKeycloak()) { if (this.guestMode.chosen) await this.startGuest(); return; }
    if (saved && !navigator.onLine) { this.goOffline(); return; }
    let reached = true;
    this.started = true;
    try {
      await this.kc.init({
        onLoad: 'check-sso',
        pkceMethod: 'S256',
        checkLoginIframe: false,
        silentCheckSsoRedirectUri: `${location.origin}/silent-check-sso.html`,
        messageReceiveTimeout: 5000,
        scope: SCOPE,
        ...(saved ?? {}),
      });
    } catch {
      reached = false;
      this.available.set(false);
    }
    this.readRole(this.kc);
    if (this.kc.authenticated) return;
    // Keycloak answered and there is no session: the saved one is over.
    if (reached && await this.reachable()) write(TOKENS, null);
    else if (saved) { this.goOffline(); return; }
    // Did not finish signing in: back to the data on this device.
    if (this.guestMode.chosen) await this.startGuest();
  }

  /** Keycloak sends the person back with the answer in the address. */
  private backFromKeycloak(): boolean {
    return /[#&?]state=/.test(location.href) && /[#&?](code|error)=/.test(location.href);
  }

  /** Starts, or opens again, the app without an account. */
  async startGuest(): Promise<void> {
    this.guestMode.chosen = true;
    this.guestMode.active.set(true);
    this.me.set(GUEST);
    this.currentRole.set('user');
    await this.sync.openGuest();
    // This is the only copy: ask the browser not to clear it when space runs low.
    void navigator.storage?.persist?.().catch(() => false);
  }

  /** Erases what was done without an account here, and goes back to the door. */
  async leaveGuest(): Promise<void> {
    await this.sync.eraseGuest();
    this.guestMode.chosen = false;
    this.guestMode.active.set(false);
    this.clear();
    await this.router.navigate(['/']);
  }

  /** Keycloak answers, so a failed sign in is a real "no". */
  private async reachable(): Promise<boolean> {
    try {
      const r = await fetch(`${environment.keycloakUrl}/realms/${environment.keycloakRealm}`, { signal: AbortSignal.timeout(3000) });
      return r.ok;
    } catch { return false; }
  }

  private goOffline(): void {
    const me = read<User>(ME);
    if (!me) return;
    this.offline.set(true);
    this.me.set(me);
    this.currentRole.set(me.role === 'admin' ? 'admin' : 'user');
    if (me.role !== 'admin') void this.sync.open(me.id);
    addEventListener('online', this.reconnect);
    clearInterval(this.retry);
    this.retry = setInterval(this.reconnect, 60_000);
  }

  /** Back online: a fresh Keycloak with the saved tokens. */
  private readonly reconnect = async (): Promise<void> => {
    const saved = read<Tokens>(TOKENS);
    if (!saved || !navigator.onLine || !this.offline()) return;
    const kc = this.create();
    try {
      await kc.init({ pkceMethod: 'S256', checkLoginIframe: false, scope: SCOPE, ...saved });
    } catch {
      if (await this.reachable()) this.expire(); // Keycloak is there and said no
      return;
    }
    removeEventListener('online', this.reconnect);
    clearInterval(this.retry);
    this.kc = kc;
    this.offline.set(false);
    this.available.set(true);
    this.readRole(kc);
    void this.sync.sync();
  };

  private save(kc: Keycloak): void {
    if (kc.token && kc.refreshToken) write(TOKENS, { token: kc.token, refreshToken: kc.refreshToken, idToken: kc.idToken });
  }

  private readRole(kc: Keycloak): void {
    if ((this.offline() || this.guest()) && !kc.authenticated) return;
    if (kc.authenticated && (this.guest() || this.guestMode.chosen)) {
      // Signed in: from now on the account. Its data arrives with loadMe.
      this.guestMode.active.set(false);
      this.guestMode.chosen = false;
      this.me.set(null);
    }
    this.currentRole.set(!kc.authenticated ? null : kc.hasRealmRole('admin') ? 'admin' : 'user');
  }

  private clear(): void {
    this.currentRole.set(null);
    this.me.set(null);
  }

  /**
   * Loads the user once, and opens a member's local data. Pages still open if
   * it fails, and show their own error. Right after someone signs in, what
   * they did without an account moves to the account.
   */
  async loadMe(): Promise<void> {
    if (this.guest()) return;
    if (!this.me()) {
      try {
        const me = (await firstValueFrom(this.http.get<ApiResponse<User>>(`${environment.apiUrl}/users/me`))).data;
        this.me.set(me);
        write(ME, { ...me, role: this.currentRole() ?? me.role });
      } catch { /* shown by the page; offline, goOffline already set the saved person */ }
    }
    const me = this.me();
    if (!me || this.isAdmin()) return;
    await this.sync.open(me.id);
    if (!this.offline()) await this.adopt.run(me.id).catch(() => undefined); // tried again on the next start
  }

  /** A token that is valid for at least 30 more seconds, or null. */
  async token(): Promise<string | null> {
    if (this.guest()) return null;
    if (this.offline()) return read<Tokens>(TOKENS)?.token ?? null;
    if (!this.kc.authenticated) return null;
    try {
      await this.kc.updateToken(30);
      return this.kc.token ?? null;
    } catch {
      // keycloak-js drops the tokens only when the session is really over.
      if (!this.kc.authenticated || !this.kc.refreshToken) this.expire();
      return null;
    }
  }

  /** The session is over: back to the door, remembering where the person was. */
  expire(): void {
    if (!this.isAuthenticated()) return;
    const back = this.router.url;
    this.kc.clearToken();
    write(TOKENS, null);
    this.offline.set(false);
    clearInterval(this.retry);
    this.clear();
    this.router.navigate(['/login'], { queryParams: { back } });
  }

  async login(back?: string): Promise<void> { await this.ready(); return this.kc.login({ redirectUri: this.target(back) }); }
  async register(back?: string): Promise<void> { await this.ready(); return this.kc.register({ redirectUri: this.target(back) }); }

  /**
   * A guest's app never started Keycloak. Checks the server answers first: on a
   * phone, leaving for a page that cannot load would strand the person.
   */
  private async ready(): Promise<void> {
    if (this.started) return;
    if (!(await this.reachable())) throw new Error('Keycloak cannot be reached');
    await this.kc.init({ pkceMethod: 'S256', checkLoginIframe: false, scope: SCOPE });
    this.started = true;
  }
  /** Keycloak asks for the current password, then comes back to the account page. */
  changePassword(): Promise<void> { return this.kc.login({ action: 'UPDATE_PASSWORD', prompt: 'login', redirectUri: `${location.origin}/account` }); }

  /** Sends what is left to sync, forgets the device's copy and the tokens, then signs out of Keycloak. */
  async logout(): Promise<void> {
    if (this.guest()) return this.leaveGuest();
    await this.sync.signOut();
    write(TOKENS, null);
    write(ME, null);
    if (this.offline()) { this.offline.set(false); clearInterval(this.retry); this.clear(); await this.router.navigate(['/']); return; }
    return this.kc.logout({ redirectUri: `${location.origin}/` });
  }

  /** Only paths of this app. */
  private target(back?: string): string {
    const safe = back && back.startsWith('/') && !back.startsWith('//') && !back.startsWith('/login') ? back : '/login';
    return location.origin + safe;
  }
}
