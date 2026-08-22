import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, SafeHtmlPipe],
  template: `
    <div class="landing-page">
      <a routerLink="/" class="brand-mark" aria-label="Gopher Gains home">
        <span>GG</span>
        <b>GOPHER<br />GAINS</b>
      </a>

      <div class="landing-copy">
        <p class="eyebrow">FIELD GUIDE / STRENGTH JOURNAL</p>
        <h1>Build your base.</h1>
        <p>Gopher Gains is a focused training log for consistent work, clear progress, and stronger days ahead.</p>
        <div class="landing-actions">
          <a routerLink="/login" class="button primary">
            Enter the gym
            <span class="w-[15px] h-[15px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.arrowUpRight | safeHtml" aria-hidden="true"></span>
          </a>
          <a routerLink="/exercises" class="button secondary">Browse the index</a>
        </div>
      </div>

      <div class="landing-note">VOLUME 01 / KEEP BUILDING</div>
    </div>
  `,
})
export class LandingPage {
  protected readonly icons = ICONS;
}