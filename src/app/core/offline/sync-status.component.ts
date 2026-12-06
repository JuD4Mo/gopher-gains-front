import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { SyncService } from './sync.service';

/**
 * Where the person's data stands. A tap syncs now; without an account it goes
 * to the account page, where they can sign in. Hidden for admins, who do not sync.
 */
@Component({
  selector: 'app-sync-status',
  template: `
    @if (label(); as l) {
      <button type="button" class="sync" [class.warn]="warn()" (click)="tap()" [attr.aria-label]="l + (sync.state() === 'guest' ? '. Sign in to keep it' : '. Sync now')" [disabled]="sync.state() === 'syncing'">
        <i aria-hidden="true"></i>{{ l }}
      </button>
    }
  `,
  styles: `
    .sync { display: inline-flex; align-items: center; gap: 7px; min-height: 44px; padding: 0 12px; font: 400 14px var(--type); color: var(--soft); white-space: nowrap; }
    .sync:hover:not(:disabled) { color: var(--ink); text-decoration: underline; text-underline-offset: 4px; }
    .sync i { width: 8px; height: 8px; border-radius: 50%; background: var(--live, #304B37); flex: none; }
    .sync.warn { color: var(--ink); }
    .sync.warn i { background: var(--danger, #9B3B2E); }
    .sync:disabled i { animation: blink 1s steps(2) infinite; }
    @keyframes blink { 50% { opacity: .2; } }
  `,
})
export class SyncStatusComponent {
  protected readonly sync = inject(SyncService);
  private readonly router = inject(Router);
  protected readonly warn = computed(() => ['offline', 'error', 'guest'].includes(this.sync.state()));

  protected tap(): void {
    if (this.sync.state() === 'guest') void this.router.navigate(['/account']);
    else void this.sync.sync();
  }
  protected readonly label = computed(() => {
    const n = this.sync.pending();
    const left = n ? ` · ${n} to sync` : '';
    switch (this.sync.state()) {
      case 'off': return null;
      case 'guest': return 'Only on this device';
      case 'syncing': return 'Syncing';
      case 'offline': return `Offline${left}`;
      case 'error': return `Sync failed${left}`;
      default: return n ? `${n} to sync` : 'Synced';
    }
  });
}
