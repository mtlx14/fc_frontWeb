import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class UsersService {
  
  private apiUrl = 'http://192.168.100.88:5003/api/v1/users';

  constructor(private http: HttpClient) {}
  
  private getHeaders() {
    const token = localStorage.getItem('accessToken');
    return {
      headers: new HttpHeaders({
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      })
    };
  }

  listarUsuarios(pageNumber: number = 1, pageSize: number = 10): Observable<any> { 
    return this.http.get<any>(`${this.apiUrl}?pageNumber=${pageNumber}&pageSize=${pageSize}`, this.getHeaders());
  }

  obtenerUsuarioPorId(id: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/${id}`, this.getHeaders());
  }
  
  crearUsuario(datosUsuario: any): Observable<any> { 
    return this.http.post<any>(this.apiUrl, datosUsuario, this.getHeaders()); 
  }

  actualizarUsuario(id: string, datosUsuario: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${id}`, datosUsuario, this.getHeaders());
  }

  eliminarUsuario(id: string): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${id}`, this.getHeaders());
  }

  bloquearUsuario(id: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${id}/lock`, {}, this.getHeaders());
  }

  desbloquearUsuario(id: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${id}/unlock`, {}, this.getHeaders());
  }
}