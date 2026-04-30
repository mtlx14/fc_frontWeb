import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private apiUrl = 'http://192.168.100.88:5003/api/v1/Auth/login';

  constructor(private http: HttpClient) {}

  // Esta es la función que protege la privacidad de los tenants
  private obtenerSlugPorEmail(correo: string): string {
    if (!correo || !correo.includes('@')) return 'admin';
    
    const dominio = correo.split('@')[1].toLowerCase();
    
    // Mapeamos los dominios de los correos con el slug exacto que pide el backend
    switch (dominio) {
      case 'savory.cl': return 'savory-chile';
      case 'coppelia.cl': return 'coppelia-chile';
      case 'bresler.cl': return 'bresler-chile';
      case 'test.com': return 'admin';
      default: return 'admin';
    }
  }

  // Volvemos a pedir solo 2 datos al usuario (Correo y Contraseña)
  login(correo: string, contrasena: string): Observable<any> {
    
    // Calculamos la empresa de forma invisible
    const slugCalculado = this.obtenerSlugPorEmail(correo);

    const body = {
      email: correo,
      password: contrasena,
      tenantSlug: slugCalculado
    };

    return this.http.post<any>(this.apiUrl, body).pipe(
      tap(respuesta => {

        if (respuesta && respuesta.success && respuesta.data) {
          
          const datosDelBackend = respuesta.data;

          if (datosDelBackend.accessToken) {
            localStorage.setItem('accessToken', datosDelBackend.accessToken);
          }
          
          if (datosDelBackend.userFullName) {
            localStorage.setItem('userName', datosDelBackend.userFullName);
          }

          const rol = datosDelBackend.role || datosDelBackend.perfil || '';
          localStorage.setItem('userRole', rol);

          localStorage.setItem('tenantSlug', slugCalculado);
        }
      })
    );
  }

  logout() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('userName');
    localStorage.removeItem('userRole');
    localStorage.removeItem('tenantSlug');
  }

  estaAutenticado(): boolean {
    return !!localStorage.getItem('accessToken');
  }

  esAdministrador(): boolean {
    const rol = localStorage.getItem('userRole') || '';
    return rol.toLowerCase().includes('admin');
  }
}