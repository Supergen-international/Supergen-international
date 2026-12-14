import { inject } from '@angular/core';
import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { switchMap } from 'rxjs';

const apiBaseUrl = 'http://localhost:5088/api/';
const csrfUrl = `${apiBaseUrl}admin/csrf`;

export const credentialsInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(apiBaseUrl)) {
    return next(req);
  }

  const request = req.clone({ withCredentials: true });
  const isUnsafeMethod = ['POST', 'PUT', 'PATCH', 'DELETE']
    .includes(req.method);

  if (!isUnsafeMethod) {
    return next(request);
  }

  return inject(HttpClient)
    .get<{ token: string }>(csrfUrl, { withCredentials: true })
    .pipe(
      switchMap(({ token }) => {
        sessionStorage.setItem('csrfToken', token);

        return next(request.clone({
          setHeaders: { 'X-CSRF-TOKEN': token }
        }));
      })
    );
};