import { ApplicationConfig, inject, isDevMode, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { TitleStrategy, provideRouter } from '@angular/router';
import { TranslatedTitle } from './core/i18n/i18n';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { cacheInterceptor } from './core/offline/cache.interceptor';
import { langInterceptor } from './core/i18n/lang.interceptor';
import { authInterceptor } from './core/services/auth.interceptor';
import { AuthService } from './core/services/auth.service';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: TitleStrategy, useClass: TranslatedTitle },
    // The language goes first, so the cache keeps each language apart. The cache
    // goes before the token: without internet it answers before one is asked for.
    provideHttpClient(withInterceptors([langInterceptor, cacheInterceptor, authInterceptor])),
    provideAppInitializer(() => inject(AuthService).init()),
    // Keeps the app's files, so it opens without internet. Only in builds, not in ng serve.
    provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' }),
  ],
};
