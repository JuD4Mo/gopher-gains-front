import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import Keycloak from 'keycloak-js';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { ApiResponse } from '../../models/api-response.model';
import type { User, UserRole } from '../../models/user.model';

/** Signs people in with Keycloak. Tokens live in memory only. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly kc = new Keycloak({ url: environment.keycloakUrl, realm: environment.keycloakRealm, clientId: environment.keycloakClient });

  readonly currentRole = signal<UserRole | null>(null);
  readonly isAuthenticated = computed(() => this.currentRole() !== null);
  readonly isAdmin = computed(() => this.currentRole() === 'admin');
  /** The signed in user as the API knows it. */
  readonly me = signal<User | null>(null);
  /** False when Keycloak could not be reached. */
  readonly available = signal(true);
  /** True right after coming back from a successful password change. */
  readonly passwordChanged = signal(false);
  readonly home = computed(() => (this.isAdmin() ? '/admin' : '/my'));

  async init(): Promise<void> {
    this.kc.onAuthSuccess = () => this.readRole();
    this.kc.onAuthRefreshSuccess = () => this.readRole();
    this.kc.onActionUpdate = (status, action) => this.passwordChanged.set(status === 'success' && action === 'UPDATE_PASSWORD');
    this.kc.onAuthLogout = () => this.clear();
    try {
      await this.kc.init({
        onLoad: 'check-sso',
        pkceMethod: 'S256',
        checkLoginIframe: false,
        silentCheckSsoRedirectUri: `${location.origin}/silent-check-sso.html`,
      });
    } catch {
      this.available.set(false);
    }
    this.readRole();
  }

  private readRole(): void {
    this.currentRole.set(!this.kc.authenticated ? null : this.kc.hasRealmRole('admin') ? 'admin' : 'user');
  }

  private clear(): void {
    this.currentRole.set(null);
    this.me.set(null);
  }

  /** Loads the user once. Pages still open if it fails, and show their own error. */
  async loadMe(): Promise<void> {
    if (this.me()) return;
    try {
      this.me.set((await firstValueFrom(this.http.get<ApiResponse<User>>(`${environment.apiUrl}/users/me`))).data);
    } catch { /* shown by the page */ }
  }

  /** A token that is valid for at least 30 more seconds, or null. */
  async token(): Promise<string | null> {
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
    this.clear();
    this.router.navigate(['/login'], { queryParams: { back } });
  }

  login(back?: string): Promise<void> { return this.kc.login({ redirectUri: this.target(back) }); }
  register(back?: string): Promise<void> { return this.kc.register({ redirectUri: this.target(back) }); }
  /** Keycloak asks for the current password, then comes back to the account page. */
  changePassword(): Promise<void> { return this.kc.login({ action: 'UPDATE_PASSWORD', prompt: 'login', redirectUri: `${location.origin}/account` }); }
  logout(): Promise<void> { return this.kc.logout({ redirectUri: `${location.origin}/` }); }

  /** Only paths of this app. */
  private target(back?: string): string {
    const safe = back && back.startsWith('/') && !back.startsWith('//') && !back.startsWith('/login') ? back : '/login';
    return location.origin + safe;
  }
}
