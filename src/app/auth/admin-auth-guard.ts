import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, of, timeout } from 'rxjs';

export const adminAuthGuard: CanActivateFn = () => {
  const router = inject(Router);
  const http = inject(HttpClient);

  if (typeof window === 'undefined') {
    return of(router.createUrlTree(['/admin/login']));
  }

  return http.get<{ authenticated?: boolean }>(
    'http://localhost:5088/api/admin/session',
    { withCredentials: true }
  ).pipe(
    timeout(4000),
    map((res) => (res?.authenticated === false ? router.createUrlTree(['/admin/login']) : true)),
    catchError(() => {
      try {
        localStorage.removeItem('admin');
      } catch {
        // Ignore storage errors.
      }
      return of(router.createUrlTree(['/admin/login']));
    })
  );
};
