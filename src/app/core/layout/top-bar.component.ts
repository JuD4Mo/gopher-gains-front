import { Component, input, inject } from '@angular/core';
import { Router } from '@angular/router';
import { SidebarService } from './sidebar.service';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';

@Component({
  selector: 'app-top-bar',
  standalone: true,
  imports: [SafeHtmlPipe],
  template: `
    <header class="topbar">
      <button class="mobile-menu" (click)="sidebar.toggle()" aria-label="Open navigation">
        <span class="w-[19px] h-[19px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.menu | safeHtml" aria-hidden="true"></span>
      </button>

      <div class="crumb">GOPHER GAINS
        <span class="w-[13px] h-[13px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.chevronRight | safeHtml" aria-hidden="true"></span>
        <span>{{ title() || 'TRAINING' }}</span>
      </div>

      <div class="top-actions">
        <button aria-label="Help">
          <span class="w-[18px] h-[18px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.help | safeHtml" aria-hidden="true"></span>
        </button>
        <button aria-label="Notifications">
          <span class="w-[18px] h-[18px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.bell | safeHtml" aria-hidden="true"></span>
        </button>
        <button class="button primary" (click)="startWorkout()">
          <span class="w-[14px] h-[14px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.workout | safeHtml" aria-hidden="true"></span>
          Log a set
        </button>
      </div>
    </header>
  `,
})
export class TopBarComponent {
  readonly title = input<string>('');
  protected readonly sidebar = inject(SidebarService);
  private readonly router = inject(Router);
  protected readonly icons = ICONS;

  startWorkout(): void {
    this.router.navigate(['/sessions/new']);
  }
}