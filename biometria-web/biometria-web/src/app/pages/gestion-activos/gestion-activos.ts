import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth';
import { DashboardService } from '../../services/dashboard.service';

@Component({
  selector: 'app-gestion-activos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './gestion-activos.html',
  styleUrl: './gestion-activos.css'
})
export class GestionActivos implements OnInit {

  constructor(
    private auth: AuthService,
    private router: Router,
    private dashboardService: DashboardService, 
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) {}

  esSuperAdmin: boolean = false; 
  empresasDisponibles: any[] = []; 
  tiendasDisponibles: any[] = []; 

  ngOnInit() {
    this.verificarRolUsuario(); 
    this.cargarActivosDesdeBackend();
    this.cargarTiendas(); 

    if (this.esSuperAdmin) {
      this.cargarEmpresas();
    }
  }

  verificarRolUsuario() {
    this.esSuperAdmin = false;
    const token = localStorage.getItem('accessToken');
    
    if (token) {
      try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function(c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        
        const payload = JSON.parse(jsonPayload);
        const role = String(payload.role || payload.Role || payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] || payload.perfil || '').toLowerCase();
        
        if (role === '5' || role.includes('platform') || role.includes('super')) {
          this.esSuperAdmin = true;
          return;
        }
      } catch(e) {
        console.error('Error al decodificar token:', e);
      }
    }
  }

  toastActivo: boolean = false;
  toastMensaje: string = '';
  toastEsError: boolean = false;
  private toastTimeoutId: any;

  mostrarToast(mensaje: string, esError: boolean = false) {
    this.toastMensaje = mensaje;
    this.toastEsError = esError;
    this.toastActivo = true;
    
    if (this.toastTimeoutId) clearTimeout(this.toastTimeoutId);
    
    this.toastTimeoutId = setTimeout(() => {
      this.toastActivo = false;
      this.cdr.detectChanges(); 
    }, 4000); 
  }

  cargarEmpresas() {
    const token = localStorage.getItem('accessToken');
    const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });

    this.http.get<any>(`${environment.apiUrl}/platform/tenants`, { headers }).subscribe({
      next: (res) => {
        let listaRaw = [];
        if (res && res.data && Array.isArray(res.data)) listaRaw = res.data;
        else if (res && res.items && Array.isArray(res.items)) listaRaw = res.items;
        else if (Array.isArray(res)) listaRaw = res;
        else if (res && typeof res === 'object') {
          const arraysDentroData = Object.values(res).find(v => Array.isArray(v));
          if (arraysDentroData) listaRaw = arraysDentroData as any[];
        }
        
        this.empresasDisponibles = listaRaw.map((e: any) => ({
          id: e.id || e.tenantId || e.guid || e.tenantSlug || e.slug, 
          nombre: e.name || e.nombre || e.slug || e.tenantSlug || 'Empresa' 
        }));
        
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error cargando empresas:', err)
    });
  }

  cargarTiendas() {
    const token = localStorage.getItem('accessToken');
    const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });

    this.http.get<any>(`${environment.apiUrl}/stores`, { headers }).subscribe({
      next: (res) => {
        let listaRaw = [];
        if (res && res.data && Array.isArray(res.data)) listaRaw = res.data;
        else if (res && res.items && Array.isArray(res.items)) listaRaw = res.items;
        else if (Array.isArray(res)) listaRaw = res;
        
        this.tiendasDisponibles = listaRaw.map((t: any) => ({
          id: t.id || t.storeId || t.guid, 
          nombre: t.name || t.nombre || 'Tienda sin nombre' 
        }));
        
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error cargando tiendas:', err)
    });
  }

  mostrarNotificaciones: boolean = false;
  notificaciones: any[] = [];
  get notificacionesNoLeidas() { return this.notificaciones.filter(n => !n.leida).length; }
  toggleNotificaciones() { this.mostrarNotificaciones = !this.mostrarNotificaciones; }
  marcarComoLeidas() { this.notificaciones = []; this.mostrarNotificaciones = false; }
  cerrarSesion() { this.auth.logout(); this.router.navigate(['/login']); }

  busqueda: string = '';
  filtroEstado: string = '';
  filtroTipo: string = '';
  paginaActual: number = 1;
  activosPorPagina: number = 5;
  verDadosDeBaja: boolean = false; // Variable para la papelera
  
  mostrarModalNuevo: boolean = false;
  mostrarModalEditar: boolean = false;
  mostrarModalNFC: boolean = false;
  mostrarModalNuevaTienda: boolean = false; 
  
  activoEditando: any = null;
  activoNFC: any = null;

  nuevoActivo = { nombre: '', tipo: '', tienda: '', nfc: '', estado: 'Operativo', empresa: '', serie: '' };
  
  nuevaTienda: any = { nombre: '', direccion: '', comuna: '', ciudad: '', region: '', empresa: '' };

  activos: any[] = [];
  cargando: boolean = false;

  mostrarHistorialGlobal: boolean = false;
  mostrarHistorialEspecifico: boolean = false;
  activoHistorial: any = null;
  datosHistorial: any[] = [];

  cargarActivosDesdeBackend() {
    this.cargando = true;
    this.dashboardService.obtenerActivos().subscribe({
      next: (respuesta) => {
        const listaRaw = respuesta.data || respuesta || respuesta.items || [];

        this.activos = listaRaw.map((c: any) => {
          let estadoOriginal = c.estado || c.status || 'Desconocido';
          if (estadoOriginal.toLowerCase().includes('reparaci')) estadoOriginal = 'En Mantenimiento';
          
          // Mapeamos los borrados lógicos como Dado de Baja
          if (c.isDeleted || c.deletedAt || estadoOriginal.toLowerCase().includes('baja') || estadoOriginal.toLowerCase().includes('eliminado')) {
            estadoOriginal = 'Dado de Baja';
          }

          return {
            id: c.id || c.coolerId || 'N/A',
            nombre: c.nombre || c.name || 'Equipo FrioChek',
            tipo: c.tipo || c.model || c.type || 'Estándar',
            tiendaNombre: c.storeName || (c.tienda ? c.tienda.name : 'Sin Tienda'), 
            tienda: c.storeId || (c.tienda ? c.tienda.id : ''), 
            comuna: c.comuna || (c.tienda ? c.tienda.address : 'Santiago'),
            estado: estadoOriginal,
            nfc: c.tag || c.nfcTag || c.tagId || 'Sin Tag',
            escaneo: c.ultimoEscaneo || c.lastScanDate || 'Sin registros'
          };
        });

        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar activos:', err);
        this.cargando = false;
      }
    });
  }

  get activosFiltrados() {
    return this.activos.filter(a => {
      // Lógica de la papelera: Si está de baja y no queremos verlo, se oculta
      if (a.estado === 'Dado de Baja' && !this.verDadosDeBaja) return false;

      const busq = this.busqueda.toLowerCase();
      const coincideBusqueda = a.nombre.toLowerCase().includes(busq) || a.id.toString().toLowerCase().includes(busq) || a.tiendaNombre.toLowerCase().includes(busq);
      const coincideEstado = !this.filtroEstado || a.estado === this.filtroEstado;
      const coincideTipo = !this.filtroTipo || a.tipo === this.filtroTipo;
      return coincideBusqueda && coincideEstado && coincideTipo;
    });
  }

  get totalPaginas() { return Math.max(1, Math.ceil(this.activosFiltrados.length / this.activosPorPagina)); }
  get activosPagina() {
    const inicio = (this.paginaActual - 1) * this.activosPorPagina;
    return this.activosFiltrados.slice(inicio, inicio + this.activosPorPagina);
  }

  get totalOperativos() { return this.activos.filter(a => a.estado === 'Operativo').length; }
  get totalMantenimiento() { return this.activos.filter(a => a.estado === 'En Mantenimiento').length; }

  paginaAnterior() { if (this.paginaActual > 1) this.paginaActual--; }
  paginaSiguiente() { if (this.paginaActual < this.totalPaginas) this.paginaActual++; }

  estadoClass(estado: string): string {
    const s = estado.toLowerCase();
    if (s === 'operativo' || s === 'activo') return 'green';
    if (s === 'en mantenimiento' || s === 'mantenimiento' || s === 'reparacion') return 'orange';
    if (s === 'dado de baja' || s === 'baja' || s === 'inactivo') return 'gray'; // Añadido gris para bajas
    return 'gray';
  }

  obtenerIconoEstado(estado: string): string {
    const clase = this.estadoClass(estado);
    if (clase === 'green') return '✔';
    if (clase === 'orange') return '🔧';
    if (clase === 'red') return '❌';
    if (estado.toLowerCase() === 'dado de baja') return '⚰️'; 
    return '';
  }

  abrirModalNuevo() { 
    this.mostrarModalNuevo = true; 
    this.nuevoActivo = { nombre: '', tipo: '', tienda: '', nfc: '', estado: 'Operativo', empresa: '', serie: '' }; 
  }
  cerrarModalNuevo() { this.mostrarModalNuevo = false; }

  abrirModalNuevaTienda() {
    this.mostrarModalNuevaTienda = true;
    this.nuevaTienda = { nombre: '', direccion: '', comuna: '', ciudad: '', region: '', empresa: this.nuevoActivo.empresa || '' };
  }
  cerrarModalNuevaTienda() { this.mostrarModalNuevaTienda = false; }

  guardarTienda() {
    if (!this.nuevaTienda.nombre || !this.nuevaTienda.direccion || !this.nuevaTienda.comuna || !this.nuevaTienda.ciudad || !this.nuevaTienda.region) {
      this.mostrarToast('Por favor completa todos los campos obligatorios (*).', true);
      return;
    }
    if (this.esSuperAdmin && !this.nuevaTienda.empresa) {
      this.mostrarToast('Debes asignar una empresa (Tenant) a la tienda.', true);
      return;
    }

    const direccionCompleta = `${this.nuevaTienda.direccion}, ${this.nuevaTienda.comuna}, ${this.nuevaTienda.ciudad}, ${this.nuevaTienda.region}`;

    const payload: any = {
      name: this.nuevaTienda.nombre,
      address: direccionCompleta, 
      streetAddress: this.nuevaTienda.direccion, 
      calle: this.nuevaTienda.direccion, 
      comuna: this.nuevaTienda.comuna,
      city: this.nuevaTienda.ciudad, 
      region: this.nuevaTienda.region
    };

    if (this.esSuperAdmin) payload.tenantId = this.nuevaTienda.empresa;

    const token = localStorage.getItem('accessToken');
    const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });

    this.http.post(`${environment.apiUrl}/stores`, payload, { headers }).subscribe({
      next: () => {
        this.mostrarToast('Tienda creada exitosamente');
        this.cargarTiendas(); 
        this.cerrarModalNuevaTienda();
      },
      error: (err) => {
        console.error('Error al crear tienda:', err);
        let motivo = err.error?.message || err.statusText;
        if(err.error?.errors) motivo = Object.values(err.error.errors).flat()[0] as string;
        this.mostrarToast(`Error al crear tienda: ${motivo}`, true);
      }
    });
  }

  guardarActivo() { 
    if (!this.nuevoActivo.nombre || !this.nuevoActivo.tipo || !this.nuevoActivo.serie || !this.nuevoActivo.tienda) {
      this.mostrarToast('Por favor completa los campos obligatorios (*)', true);
      return;
    }

    if (this.esSuperAdmin && !this.nuevoActivo.empresa) {
      this.mostrarToast('Debes asignar una empresa (Tenant) a la congeladora.', true);
      return;
    }

    const payload: any = {
      serialNumber: this.nuevoActivo.serie, 
      name: this.nuevoActivo.nombre,
      model: this.nuevoActivo.tipo,
      type: this.nuevoActivo.tipo,
      storeId: this.nuevoActivo.tienda, 
      nfcTag: this.nuevoActivo.nfc,
      status: this.nuevoActivo.estado
    };

    if (this.esSuperAdmin) payload.tenantId = this.nuevoActivo.empresa; 

    const token = localStorage.getItem('accessToken');
    const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });

    this.http.post(`${environment.apiUrl}/coolers`, payload, { headers }).subscribe({
      next: () => {
        this.mostrarToast('Activo registrado exitosamente');
        this.cargarActivosDesdeBackend(); 
        this.cerrarModalNuevo();
      },
      error: (err) => {
        console.error('Error al crear activo:', err);
        let motivo = err.error?.message || err.statusText;
        if(err.error?.errors) motivo = Object.values(err.error.errors).flat()[0] as string;
        this.mostrarToast(`Error al crear activo: ${motivo}`, true);
      }
    });
  }

  abrirModalEditar(activo: any) { 
    this.activoEditando = { ...activo }; 
    this.mostrarModalEditar = true; 
  }
  
  cerrarModalEditar() { 
    this.mostrarModalEditar = false; 
  }

  guardarEdicion() { 
    if (!this.activoEditando || !this.activoEditando.id) return;

    const payload: any = {
      name: this.activoEditando.nombre,
      model: this.activoEditando.tipo,
      type: this.activoEditando.tipo,
      status: this.activoEditando.estado
    };

    if (this.activoEditando.tienda) payload.storeId = this.activoEditando.tienda;

    const token = localStorage.getItem('accessToken');
    const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });

    this.http.put(`${environment.apiUrl}/coolers/${this.activoEditando.id}`, payload, { headers }).subscribe({
      next: () => {
        this.mostrarToast('Cambios guardados correctamente.');
        this.cargarActivosDesdeBackend(); 
        this.cerrarModalEditar();
      },
      error: (err) => {
        console.error('Error al actualizar activo:', err);
        let motivo = err.error?.message || err.statusText;
        if(err.error?.errors) motivo = Object.values(err.error.errors).flat()[0] as string;
        this.mostrarToast(`Error al actualizar activo: ${motivo}`, true);
      }
    });
  }

  abrirModalNFC(activo: any) { this.activoNFC = activo; this.mostrarModalNFC = true; }
  cerrarModalNFC() { this.mostrarModalNFC = false; }
  desvincularNFC() { if (confirm(`¿Desvincular tag de ${this.activoNFC.id}?`)) this.cerrarModalNFC(); }
  
  darDeBaja(activo: any) { 
    if (confirm(`¿Estás seguro de que deseas dar de baja la congeladora ${activo.nombre} (${activo.id})? Esta acción no se puede deshacer.`)) {
      const token = localStorage.getItem('accessToken');
      const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });

      this.http.delete(`${environment.apiUrl}/coolers/${activo.id}`, { headers }).subscribe({
        next: () => {
          this.mostrarToast(`✅ Activo ${activo.id} dado de baja exitosamente`);
          this.cargarActivosDesdeBackend(); 
        },
        error: (err) => {
          console.error('Error al dar de baja el activo:', err);
          let motivo = err.error?.message || err.statusText;
          if(err.error?.errors) motivo = Object.values(err.error.errors).flat()[0] as string;
          this.mostrarToast(`No se pudo dar de baja: ${motivo}`, true);
        }
      });
    } 
  }

  restaurarActivo(activo: any) {
    if (confirm(`¿Deseas reactivar el equipo ${activo.nombre} (${activo.id})?`)) {
      const token = localStorage.getItem('accessToken');
      const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });

      const payload = { status: 'Operativo', isDeleted: false };
      
      this.http.put(`${environment.apiUrl}/coolers/${activo.id}/restore`, payload, { headers }).subscribe({
        next: () => {
          this.mostrarToast('✅ Equipo restaurado correctamente');
          this.cargarActivosDesdeBackend();
        },
        error: (err) => {
          console.error('Error al restaurar equipo:', err);
          this.mostrarToast('Error al restaurar equipo. Consulta con el backend si la ruta /restore existe.', true);
        }
      });
    }
  }

  abrirHistorialGlobal() {
    this.datosHistorial = [
      { fecha: '20/04/2026 14:30', equipo: 'Visi-102', tecnico: 'Juan Pérez', accion: 'Escaneo de Control' },
      { fecha: '20/04/2026 11:15', equipo: 'FRZ-005', tecnico: 'Carlos Gómez', accion: 'Reporte Falla' }
    ];
    this.mostrarHistorialGlobal = true;
  }
  cerrarHistorialGlobal() { this.mostrarHistorialGlobal = false; }

  abrirHistorialEspecifico(activo: any) {
    this.activoHistorial = activo;
    this.datosHistorial = [{ fecha: '20/04/2026 09:00', tecnico: 'Juan Pérez', accion: 'Escaneo de rutina: OK' }];
    this.mostrarHistorialEspecifico = true;
  }
  cerrarHistorialEspecifico() { this.mostrarHistorialEspecifico = false; this.activoHistorial = null; }
}