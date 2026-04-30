import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface Notificacion {
  icono: string;
  mensaje: string;
  tiempo: string;
  leida: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class NotificacionesService {
  
  private notificacionesSource = new BehaviorSubject<Notificacion[]>([]);
  notificaciones$ = this.notificacionesSource.asObservable();

  constructor() {}

  agregarNotificacion(icono: string, mensaje: string, tiempo: string) {
    const actuales = this.notificacionesSource.value;
    const nueva: Notificacion = { icono, mensaje, tiempo, leida: false };
    this.notificacionesSource.next([nueva, ...actuales]);
  }

  limpiarNotificaciones() {
    this.notificacionesSource.next([]);
  }
}