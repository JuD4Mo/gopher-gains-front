import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AuthService } from './services/auth.service';

export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return auth.accounts ? router.createUrlTree(['/login'], { queryParams: { back: state.url } }) : router.createUrlTree(['/']);
  await auth.loadMe();
  return auth.isAuthenticated();
};

/** Landing and login are for people who are not signed in. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return !auth.isAuthenticated() || inject(Router).createUrlTree([auth.home()]);
};

/** Nothing to sign in to: back to the door. */
export const accountsGuard: CanActivateFn = () => inject(AuthService).accounts || inject(Router).createUrlTree(['/']);

/** Only without an account: its trash is on the device. */
export const trashGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.guest() || inject(Router).createUrlTree([auth.home()]);
};

/** The API enforces this too; here it only avoids showing a page that cannot work. */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAdmin() || inject(Router).createUrlTree([auth.home()]);
};
