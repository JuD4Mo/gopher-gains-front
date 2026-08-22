import { Component, inject, computed } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';
import { SidebarService } from './sidebar.service';
import { AuthService } from '../services/auth.service';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  adminOnly?: boolean;
  index: string;
}

const LOGOUT_ICON = `<svg viewBox="0 0 24 24" class="w-[17px] h-[17px] flex-shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`;

const MORE_ICON = ICONS.more;

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, SafeHtmlPipe],
  template: `
    @if (sidebar.open()) {
      <div class="fixed inset-0 z-30 bg-black/50 lg:hidden" (click)="sidebar.close()" role="presentation"></div>
    }

    <aside class="sidebar" [class.mobile-open]="sidebar.open()">
      <a routerLink="/" class="brand-mark" aria-label="Gopher Gains home">
        <span>GG</span>
        <b>GOPHER<br />GAINS</b>
      </a>

      <p class="rail-label">VOLUME 01 / TRAINING INDEX</p>
      <nav role="navigation" aria-label="Main navigation">
        @for (item of navItems(); track item.route) {
          <a
            [routerLink]="item.route"
            (click)="sidebar.close()"
            [class.active]="isActive(item.route)"
            [attr.aria-current]="isActive(item.route) ? 'page' : null"
          >
            <span class="nav-index">{{ item.index }}</span>
            <span class="w-[17px] h-[17px] flex-shrink-0 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="item.icon | safeHtml" aria-hidden="true"></span>
            {{ item.label }}
          </a>
        }
      </nav>

      <div class="rail-spacer"></div>

      <div style="border-top: 1px solid #596162;">
        <button (click)="logout()" class="flex items-center gap-3 w-full px-3 py-3 text-[13px]" style="background: transparent; border: 0; text-align: left; color: #aeb5b3; cursor: pointer;">
          <span [innerHTML]="logoutIcon | safeHtml" aria-hidden="true"></span>
          <span class="flex-1">Sign out</span>
        </button>
      </div>

      <button class="profile">
        <span class="avatar">{{ initials() }}</span>
        <span><b>{{ profileName() }}</b><small>{{ profileSub() }}</small></span>
        <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="moreIcon | safeHtml" aria-hidden="true"></span>
      </button>
      <div class="sidebar-foot"><span>GOPHER GAINS / 01</span><span>KEEP BUILDING</span></div>
    </aside>
  `,
})
export class SidebarComponent {
  private readonly router = inject(Router);
  protected readonly sidebar = inject(SidebarService);
  private readonly auth = inject(AuthService);

  protected readonly logoutIcon = LOGOUT_ICON;
  protected readonly moreIcon = MORE_ICON;

  private readonly allNavItems: NavItem[] = [
    { label: 'Overview',    route: '/admin',      icon: ICONS.dashboard,   adminOnly: true,  index: '01' },
    { label: 'Overview',    route: '/my',         icon: ICONS.dashboard,                     index: '01' },
    { label: 'My workout',  route: '/sessions/new', icon: ICONS.workout,                     index: '02' },
    { label: 'Exercises',   route: '/exercises',  icon: ICONS.exercises,                     index: '03' },
    { label: 'Routines',    route: '/routines',   icon: ICONS.routines,                      index: '04' },
    { label: 'Progress',    route: '/progress',   icon: ICONS.progress,                      index: '05' },
    { label: 'Sessions',    route: '/sessions',   icon: ICONS.sessions,                      index: '06' },
    { label: 'Users',       route: '/users',      icon: ICONS.users,       adminOnly: true,  index: '07' },
    { label: 'Assignments', route: '/assignments',icon: ICONS.assignments, adminOnly: true,  index: '08' },
  ];

  protected readonly navItems = computed(() => {
    const role = this.auth.currentRole();
    return this.allNavItems.filter(i => i.adminOnly ? role === 'admin' : i.route !== (role === 'admin' ? '/my' : '/admin'));
  });

  protected readonly initials = computed(() => (this.auth.currentRole() === 'admin' ? 'A' : 'M'));
  protected readonly profileName = computed(() => (this.auth.currentRole() === 'admin' ? 'Administrator' : 'Member'));
  protected readonly profileSub = () => 'Gopher Gains account';

  protected isActive(route: string): boolean {
    if (route === '/admin' || route === '/my') return this.router.url === route;
    return this.router.url.startsWith(route);
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}