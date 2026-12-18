import { inject } from '@angular/core';
import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';

const apiBaseUrl = 'http://localhost:5088/api/';
const csrfUrl = `${apiBaseUrl}admin/csrf`;

export const credentialsInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(apiBaseUrl)) {
    return next(req);
  }

  const request = req.clone({ withCredentials: true });
  const router = inject(Router);
  const isUnsafeMethod = ['POST', 'PUT', 'PATCH', 'DELETE']
    .includes(req.method);

  const authenticatedRequest = isUnsafeMethod
    ? inject(HttpClient)
        .get<{ token: string }>(csrfUrl, { withCredentials: true })
        .pipe(
          switchMap(({ token }) => {
            sessionStorage.setItem('csrfToken', token);

            return next(request.clone({
              setHeaders: { 'X-CSRF-TOKEN': token }
            }));
          })
        )
    : next(request);

  return authenticatedRequest.pipe(
    catchError(error => {
      if (
        error.status === 401 &&
        req.url.includes('/api/admin/') &&
        !req.url.endsWith('/admin/login')
      ) {
        localStorage.removeItem('admin');
        sessionStorage.removeItem('csrfToken');
        void router.navigate(['/admin/login']);
      }

      return throwError(() => error);
    })
  );
};
