import type { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { lang } from './i18n';

/** Tells the API the app's language, so the exercise catalog comes in it. A request that names its own language keeps it. */
export const langInterceptor: HttpInterceptorFn = (req, next) =>
  req.url.startsWith(`${environment.apiUrl}/`) && !req.headers.has('Accept-Language')
    ? next(req.clone({ setHeaders: { 'Accept-Language': lang } }))
    : next(req);
