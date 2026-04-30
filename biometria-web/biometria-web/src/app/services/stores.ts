import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class StoresService {
  
  private apiUrl = 'http://192.168.100.88:5003/api/v1/Stores';

  constructor(private http: HttpClient) {}

  // 1. GET - Listar todas las tiendas
  listarTiendas(): Observable<any[]> {
    return this.http.get<any[]>(this.apiUrl);
  }

  // 2. POST - Crear nueva tienda
  crearTienda(datosTienda: any): Observable<any> {
    return this.http.post<any>(this.apiUrl, datosTienda);
  }

  // 3. GET - Obtener detalle por ID
  obtenerDetalleTienda(id: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/${id}`);
  }

  // 4. PUT - Actualizar tienda
  actualizarTienda(id: number, datosTienda: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${id}`, datosTienda);
  }

  // 5. DELETE - Eliminar tienda
  eliminarTienda(id: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${id}`);
  }
}