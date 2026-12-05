import { Component, computed, inject } from '@angular/core';
import { SyncService } from './sync.service';

/** Where the person's data stands. A tap syncs now. Hidden for admins, who do not sync. */
@Component({
  selector: 'app-sync-status',
  template: `
    @if (label(); as l) {
      <button type="button" class="sync" [class.warn]="warn()" (click)="sync.sync()" [attr.aria-label]="l + '. Sync now'" [disabled]="sync.state() === 'syncing'">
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
  protected readonly warn = computed(() => ['offline', 'error'].includes(this.sync.state()));
  protected readonly label = computed(() => {
    const n = this.sync.pending();
    const left = n ? ` · ${n} to sync` : '';
    switch (this.sync.state()) {
      case 'off': return null;
      case 'syncing': return 'Syncing';
      case 'offline': return `Offline${left}`;
      case 'error': return `Sync failed${left}`;
      default: return n ? `${n} to sync` : 'Synced';
    }
  });
}
