import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class DashboardService {

  private baseUrl = 'http://192.168.100.88:5003/api/v1';

  constructor(private http: HttpClient) {}

  private getHeaders() {
    const token = localStorage.getItem('accessToken');
    const tenant = localStorage.getItem('tenantSlug'); 
    
    console.log("Token actual:", token ? "Sí hay token" : "TOKEN VACÍO/NULL");

    let headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    if (tenant) {
      headers = headers.append('tenant', tenant); 
    }

    return { headers: headers };
  }

  obtenerEstadisticasAdmin(): Observable<any> {
    return this.http.get(`${this.baseUrl}/admin/dashboard`, this.getHeaders());
  }

  obtenerActivos(): Observable<any> {
    return this.http.get(`${this.baseUrl}/coolers`, this.getHeaders());
  }

  crearActivo(payload: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/coolers`, payload, this.getHeaders());
  }
}