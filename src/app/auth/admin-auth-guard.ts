import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, of } from 'rxjs';

export const adminAuthGuard: CanActivateFn = () => {
  const router = inject(Router);
  const http = inject(HttpClient);

  return http.get<{ authenticated: boolean }>(
    'http://localhost:5088/api/admin/session',
    { withCredentials: true }
  ).pipe(
    map(() => true),
    catchError(() => {
      localStorage.removeItem('admin');
      return of(router.createUrlTree(['/admin/login']));
    })
  );
};