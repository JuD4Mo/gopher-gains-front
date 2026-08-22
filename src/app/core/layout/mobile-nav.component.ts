import { Component, inject, computed } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';
import { AuthService } from '../services/auth.service';

interface MobileItem {
  label: string;
  route: string;
  icon: string;
}

@Component({
  selector: 'app-mobile-nav',
  standalone: true,
  imports: [RouterLink, SafeHtmlPipe],
  template: `
    <nav class="mobile-nav" aria-label="Mobile navigation">
      @for (item of items(); track item.route) {
        <a
          [routerLink]="item.route"
          [class.active]="isActive(item.route)"
          [attr.aria-current]="isActive(item.route) ? 'page' : null"
        >
          <span class="w-[18px] h-[18px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="item.icon | safeHtml" aria-hidden="true"></span>
          <small>{{ item.label }}</small>
        </a>
      }
    </nav>
  `,
})
export class MobileNavComponent {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  protected readonly items = computed<MobileItem[]>(() => {
    const overview = this.auth.currentRole() === 'admin' ? '/admin' : '/my';
    return [
      { label: 'Overview',    route: overview,       icon: ICONS.dashboard },
      { label: 'Workout',     route: '/sessions/new',icon: ICONS.workout },
      { label: 'Exercises',   route: '/exercises',    icon: ICONS.exercises },
      { label: 'Routines',    route: '/routines',     icon: ICONS.routines },
      { label: 'Sessions',    route: '/sessions',     icon: ICONS.sessions },
    ];
  });

  protected isActive(route: string): boolean {
    if (route === '/admin' || route === '/my') return this.router.url === route;
    return this.router.url.startsWith(route);
  }
}