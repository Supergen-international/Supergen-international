import { HttpInterceptorFn } from '@angular/common/http';

export const credentialsInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.url.startsWith('http://localhost:5088/api/')) {

    const csrfToken = sessionStorage.getItem('csrfToken');

    const isUnsafeMethod = ['POST', 'PUT', 'PATCH', 'DELETE']
      .includes(req.method);

    let headers = req.headers;

    if (isUnsafeMethod && csrfToken) {
      headers = headers.set('X-CSRF-TOKEN', csrfToken);
    }

    const clonedRequest = req.clone({
      withCredentials: true,
      headers
    });

    return next(clonedRequest);
  }

  return next(req);
};