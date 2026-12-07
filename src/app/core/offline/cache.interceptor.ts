import { HttpErrorResponse, HttpResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, of, switchMap, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SyncService } from './sync.service';

/**
 * API reads go to the network and keep the answer on the device. Without
 * internet the kept answer comes back instead, so routines and exercises
 * still show. Sessions and sets do not pass here: they are local already.
 */
export const cacheInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method !== 'GET' || !req.url.startsWith(`${environment.apiUrl}/`) || req.url.includes('/sync/')) return next(req);
  const sync = inject(SyncService);
  // English answers keep the plain address, as before there were languages.
  const asked = req.headers.get('Accept-Language');
  const key = !asked || asked === 'en' ? req.urlWithParams : `${req.urlWithParams}#${asked}`;

  const kept = (err: unknown) => from(Promise.resolve(sync.database?.cache.get(key))).pipe(
    switchMap((hit) => hit ? of(new HttpResponse({ status: 200, body: hit.body, url: key })) : throwError(() => err)),
  );

  if (!navigator.onLine) return kept(new HttpErrorResponse({ status: 0, statusText: 'Offline', url: key }));
  return next(req).pipe(
    tap((ev) => { if (ev instanceof HttpResponse && ev.ok) void sync.database?.cache.put({ url: key, body: ev.body, at: Date.now() }); }),
    catchError((err) => err instanceof HttpErrorResponse && err.status === 0 ? kept(err) : throwError(() => err)),
  );
};
