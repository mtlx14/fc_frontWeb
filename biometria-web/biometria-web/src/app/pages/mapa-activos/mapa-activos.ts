import { Component, OnInit, AfterViewInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { StoresService } from '../../services/stores';
import { AuthService } from '../../services/auth';
import * as L from 'leaflet';

@Component({
  selector: 'app-mapa-activos',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './mapa-activos.html',
  styleUrl: './mapa-activos.css'
})
export class MapaActivos implements OnInit, AfterViewInit {
  map!: L.Map;
  tiendas: any[] = [];
  tiendaSeleccionada: any = null;

  mostrarNotificaciones: boolean = false;
  notificaciones: any[] = []; 

  get notificacionesNoLeidas() {
    return this.notificaciones.filter(n => !n.leida).length;
  }

  constructor(
    private storesService: StoresService,
    private auth: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef // 👈 Inyectamos el detector de cambios
  ) {}

  ngOnInit() {
  }

  ngAfterViewInit() {
    this.initMap();
    this.cargarTiendas();
  }

  toggleNotificaciones() { this.mostrarNotificaciones = !this.mostrarNotificaciones; }
  marcarComoLeidas() { this.notificaciones = []; this.mostrarNotificaciones = false; }
  cerrarSesion() { this.auth.logout(); this.router.navigate(['/login']); }

  private initMap() {
    this.map = L.map('map').setView([-33.4489, -70.6693], 12); 
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(this.map);

    const iconRetinaUrl = 'assets/marker-icon-2x.png';
    const iconUrl = 'assets/marker-icon.png';
    const shadowUrl = 'assets/marker-shadow.png';
    const iconDefault = L.icon({
      iconRetinaUrl, iconUrl, shadowUrl,
      iconSize: [25, 41], iconAnchor: [12, 41],
      popupAnchor: [1, -34], tooltipAnchor: [16, -28], shadowSize: [41, 41]
    });
    L.Marker.prototype.options.icon = iconDefault;
  }

  cargarTiendas() {
    this.storesService.listarTiendas().subscribe({
      next: (data: any) => {
        this.tiendas = Array.isArray(data) ? data : (data.items || data.data || []);
        
        if (this.tiendas.length === 0) {
          this.tiendas = this.generarTiendasSimuladas();
        }
        
        this.dibujarMarcadores();
      },
      error: (err) => {
        console.error('Error al cargar tiendas:', err);
        this.tiendas = this.generarTiendasSimuladas();
        this.dibujarMarcadores();
      }
    });
  }

  dibujarMarcadores() {
    if (!this.map) return;

    this.tiendas.forEach((tienda, index) => {
      const lat = tienda.latitude || tienda.lat || (-33.4489 + (Math.random() - 0.5) * 0.1);
      const lng = tienda.longitude || tienda.lng || tienda.long || (-70.6693 + (Math.random() - 0.5) * 0.1);

      let colorMarcador = '#22c55e'; 
      const coolers = tienda.assets || tienda.coolers || tienda.activos || [];
      const tieneFallas = coolers.some((c: any) => {
        const est = (c.status || c.estado || '').toLowerCase();
        return est.includes('mantenimiento') || est.includes('falla');
      });

      if (tieneFallas) {
        colorMarcador = '#f97316'; 
      }

      const marker = L.circleMarker([lat, lng], {
        color: colorMarcador,
        fillColor: colorMarcador,
        fillOpacity: 0.9,
        radius: 9,
        weight: 2
      }).addTo(this.map);

      const nombreTienda = tienda.nombre || tienda.name || tienda.storeName || `Local #${tienda.id || index}`;
      marker.bindPopup(`<b>${nombreTienda}</b>`);

      marker.on('click', () => {
        this.procesarTiendaSeleccionada(tienda);
      });
    });
  }

  procesarTiendaSeleccionada(tiendaCruda: any) {
    // Aquí mapeamos los datos reales del local
    this.tiendaSeleccionada = {
      name: tiendaCruda.nombre || tiendaCruda.name || tiendaCruda.storeName || 'Sin Nombre',
      address: tiendaCruda.direccion || tiendaCruda.address || tiendaCruda.streetAddress || 'Dirección no registrada',
      assets: []
    };

    // Mapeamos los activos (congeladoras) reales asociados a este local
    const coolersRaw = tiendaCruda.assets || tiendaCruda.coolers || tiendaCruda.activos || [];
    this.tiendaSeleccionada.assets = coolersRaw.map((c: any) => ({
      model: c.model || c.tipo || c.name || 'Modelo Desconocido',
      status: c.status || c.estado || 'Operativo',
      nfcId: c.nfcTag || c.tag || c.nfcId || 'Sin Tag'
    }));

    // 👈 FORZAMOS A ANGULAR A ACTUALIZAR EL RECUADRO DERECHO
    this.cdr.detectChanges();
  }

  generarTiendasSimuladas() {
    return [
      {
        id: 1, name: "Tienda Savory Chile #10", address: "Av. Recoleta 1234",
        lat: -33.41, lng: -70.64, 
        assets: [ { model: "Cooler SN-SAV-010", status: "Operativo", nfcId: "4e964033" } ]
      },
      {
        id: 2, name: "Minimarket El Sol", address: "Providencia 555",
        lat: -33.42, lng: -70.61, 
        assets: [ { model: "Congeladora Bresler", status: "En Mantenimiento", nfcId: "6fb444a6" } ]
      }
    ];
  }
}