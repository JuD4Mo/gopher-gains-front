import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import Keycloak from 'keycloak-js';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { ApiResponse } from '../../models/api-response.model';
import type { User, UserRole } from '../../models/user.model';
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
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly sync = inject(SyncService);
  private kc = this.create();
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
    if (saved && !navigator.onLine) { this.goOffline(); return; }
    let reached = true;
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
    if (reached && await this.reachable()) { write(TOKENS, null); return; }
    if (saved) this.goOffline();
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
    if (this.offline() && !kc.authenticated) return;
    this.currentRole.set(!kc.authenticated ? null : kc.hasRealmRole('admin') ? 'admin' : 'user');
  }

  private clear(): void {
    this.currentRole.set(null);
    this.me.set(null);
  }

  /** Loads the user once, and opens a member's local data. Pages still open if it fails, and show their own error. */
  async loadMe(): Promise<void> {
    if (!this.me()) {
      try {
        const me = (await firstValueFrom(this.http.get<ApiResponse<User>>(`${environment.apiUrl}/users/me`))).data;
        this.me.set(me);
        write(ME, { ...me, role: this.currentRole() ?? me.role });
      } catch { /* shown by the page; offline, goOffline already set the saved person */ }
    }
    const me = this.me();
    if (me && !this.isAdmin()) await this.sync.open(me.id);
  }

  /** A token that is valid for at least 30 more seconds, or null. */
  async token(): Promise<string | null> {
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

  login(back?: string): Promise<void> { return this.kc.login({ redirectUri: this.target(back) }); }
  register(back?: string): Promise<void> { return this.kc.register({ redirectUri: this.target(back) }); }
  /** Keycloak asks for the current password, then comes back to the account page. */
  changePassword(): Promise<void> { return this.kc.login({ action: 'UPDATE_PASSWORD', prompt: 'login', redirectUri: `${location.origin}/account` }); }

  /** Sends what is left to sync, forgets the device's copy and the tokens, then signs out of Keycloak. */
  async logout(): Promise<void> {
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
