import { Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<Theme>(document.documentElement.dataset['theme'] === 'dark' ? 'dark' : 'light');

  constructor() { this.paint(this.theme()); }

  toggle(): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(next);
    this.paint(next);
    try { localStorage.setItem('gg_theme', next); } catch { /* private mode: keep it for this visit */ }
  }

  private paint(t: Theme): void {
    document.documentElement.dataset['theme'] = t;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? '#172019' : '#F0EFE7');
  }
}
