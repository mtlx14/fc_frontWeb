import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // Buscamos si hay un token guardado en el navegador
  const token = localStorage.getItem('accessToken');

  // Si hay un token, clonamos la petición original y le agregamos el header
  if (token) {
    const clonedReq = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
    // Mandamos la petición modificada al backend
    return next(clonedReq);
  }

  // Si no hay token (ej. cuando se hace login), mandamos la petición tal cual
  return next(req);
};