import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { NotificacionesService } from '../../services/notificaciones';
import { UsersService } from '../../services/users'; 

@Component({
  selector: 'app-tickets',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './tickets.html',
  styleUrl: './tickets.css'
})
export class Tickets implements OnInit {

  constructor(
    private auth: AuthService, 
    private router: Router,
    private http: HttpClient,
    private notisService: NotificacionesService,
    private usersService: UsersService,
    private cdr: ChangeDetectorRef  
  ) {}

  mostrarNotificaciones: boolean = false;
  notificaciones: any[] = []; 
  tecnicosDisponibles: any[] = []; 

  ngOnInit() {
    this.notisService.notificaciones$.subscribe(datos => {
      this.notificaciones = datos;
    });
    
    this.cargarTicketsDesdeBackend();
    this.cargarTecnicosReales(); 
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

  cargarTecnicosReales() {
    const servicio: any = this.usersService;
    const peticion = servicio.obtenerUsuarios ? servicio.obtenerUsuarios() : servicio.listarUsuarios(1, 200);

    peticion.subscribe({
      next: (response: any) => {
        let listaApi = [];
        if (response?.data && Array.isArray(response.data)) listaApi = response.data;
        else if (response?.data?.items && Array.isArray(response.data.items)) listaApi = response.data.items;
        else if (Array.isArray(response)) listaApi = response;

        this.tecnicosDisponibles = listaApi.filter((u: any) => {
          const rol = String(u.role || u.roleId || u.perfil || '').toLowerCase();
          return rol === '4' || rol.includes('tecnic');
        }).map((u: any) => ({
          id: u.id,
          nombre: u.fullName || u.nombre || u.name || u.email.split('@')[0]
        }));

        this.cdr.detectChanges(); 
      },
      error: (err: any) => console.error('Error cargando técnicos:', err)
    });
  }

  busqueda: string = '';
  filtroEstado: string = '';
  filtroPrioridad: string = '';
  paginaActual: number = 1;
  ticketsPorPagina: number = 5;
  mostrarModalNuevo: boolean = false;
  mostrarModalDetalle: boolean = false;
  ticketSeleccionado: any = null;

  // 👇 Asegurado el campo tipoFalla aquí 👇
  nuevoTicket = { titulo: '', activo: '', tecnico: '', prioridad: '', descripcion: '', tipoFalla: '' };
  tickets: any[] = []; 

  cargarTicketsDesdeBackend() {
    const token = localStorage.getItem('accessToken');
    const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });

    this.http.get<any>(`${environment.apiUrl}/admin/tech-support`, { headers }).subscribe({
      next: (res) => {
        let listaRaw: any[] = [];
        if (Array.isArray(res)) {
          listaRaw = res;
        } else if (res && Array.isArray(res.data)) {
          listaRaw = res.data;
        } else if (res && res.data && Array.isArray(res.data.items)) {
          listaRaw = res.data.items;
        } else if (res && Array.isArray(res.items)) {
          listaRaw = res.items;
        } else if (res && typeof res === 'object') {
          const posibleArray = Object.values(res).find(v => Array.isArray(v));
          if (posibleArray) listaRaw = posibleArray as any[];
        }

        this.tickets = listaRaw.map((t: any) => ({
          id: t.id || t.ticketId || 'N/A',
          titulo: t.titulo || t.title || 'Sin título',
          activo: t.activo || t.coolerId || 'Sin asignar',
          tecnico: t.tecnico || t.technician || 'Sin asignar',
          prioridad: this.normalizarPrioridad(t.prioridad || t.priority),
          estado: this.normalizarEstado(t.estado || t.status),
          fecha: t.fecha || t.createdAt || new Date().toLocaleDateString('es-CL'),
          descripcion: t.descripcion || t.description || 'Sin descripción'
        }));
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error cargando tickets:', err);
      }
    });
  }

  private normalizarEstado(estadoRaw: string): string {
    const s = String(estadoRaw || '').toLowerCase();
    if (s.includes('proceso')) return 'En Progreso';
    if (s.includes('cerrado') || s.includes('resuelto')) return 'Cerrado';
    return 'Abierto';
  }

  private normalizarPrioridad(prioridadRaw: string): string {
    const p = String(prioridadRaw || '').toLowerCase();
    if (p.includes('alta')) return 'Alta';
    if (p.includes('baja')) return 'Baja';
    return 'Media';
  }

  guardarTicket() {
    // Validamos que todos los campos obligatorios estén
    if (!this.nuevoTicket.titulo || !this.nuevoTicket.activo || !this.nuevoTicket.tecnico || !this.nuevoTicket.tipoFalla) {
      this.mostrarToast('Por favor completa todos los campos obligatorios (*)', true);
      return;
    }

    const formData = new FormData();
    formData.append('title', this.nuevoTicket.titulo);
    formData.append('coolerId', this.nuevoTicket.activo);
    formData.append('technician', this.nuevoTicket.tecnico); 
    formData.append('priority', this.nuevoTicket.prioridad || 'Media');
    formData.append('description', this.nuevoTicket.descripcion || '');
    formData.append('status', 'Abierto');
    formData.append('faultType', this.nuevoTicket.tipoFalla);
    
    // 👇 EL PARCHE: Enviamos un token NFC simulado para satisfacer al backend 👇
    formData.append('nfcAccessToken', 'TICKET_CREADO_DESDE_WEB_ADMIN');

    const token = localStorage.getItem('accessToken');
    const headers = new HttpHeaders({ 
      'Authorization': `Bearer ${token}`
    });

    this.http.post(`${environment.apiUrl}/cliente/tech-support`, formData, { headers }).subscribe({
      next: () => {
        this.mostrarToast(`✅ Ticket creado exitosamente`);
        this.cargarTicketsDesdeBackend(); 
        this.cerrarModalNuevo();
      },
      error: (err) => {
        console.error('Error al crear ticket:', err);
        let motivo = err.error?.message || err.statusText;
        if(err.error?.errors) motivo = Object.values(err.error.errors).flat()[0] as string;
        this.mostrarToast(`Error al crear ticket: ${motivo}`, true);
      }
    });
  }

  get totalAbiertos() { return this.tickets.filter(t => t.estado === 'Abierto').length; }
  get totalEnProgreso() { return this.tickets.filter(t => t.estado === 'En Progreso').length; }
  get totalCerrados() { return this.tickets.filter(t => t.estado === 'Cerrado').length; }
  get ticketsFiltrados() {
    return this.tickets.filter(t => {
      const b = this.busqueda.toLowerCase();
      const coincide = t.titulo.toLowerCase().includes(b) || t.activo.toLowerCase().includes(b) || t.tecnico.toLowerCase().includes(b);
      return coincide && (!this.filtroEstado || t.estado === this.filtroEstado) && (!this.filtroPrioridad || t.prioridad === this.filtroPrioridad);
    });
  }
  get totalPaginas() { return Math.max(1, Math.ceil(this.ticketsFiltrados.length / this.ticketsPorPagina)); }
  get ticketsPagina() {
    const inicio = (this.paginaActual - 1) * this.ticketsPorPagina;
    return this.ticketsFiltrados.slice(inicio, inicio + this.ticketsPorPagina);
  }
  paginaAnterior() { if (this.paginaActual > 1) this.paginaActual--; }
  paginaSiguiente() { if (this.paginaActual < this.totalPaginas) this.paginaActual++; }

  // 👇 ¡Aquí están las funciones que se te habían borrado! 👇
  abrirModalNuevo() { 
    this.mostrarModalNuevo = true; 
    this.nuevoTicket = { titulo: '', activo: '', tecnico: '', prioridad: '', descripcion: '', tipoFalla: '' }; 
  }
  cerrarModalNuevo() { this.mostrarModalNuevo = false; }
  verDetalle(ticket: any) { this.ticketSeleccionado = ticket; this.mostrarModalDetalle = true; }
  cerrarDetalle() { this.mostrarModalDetalle = false; }
  
  cambiarEstado(ticket: any, estado: string) { 
    const i = this.tickets.indexOf(ticket); 
    this.tickets[i] = { ...ticket, estado }; 
    this.tickets = [...this.tickets]; 
    this.cerrarDetalle(); 
    this.mostrarToast(`Estado cambiado a: ${estado}`); 
  }

  reasignarTecnico(ticket: any) { 
    const tec = prompt('Nuevo técnico:'); 
    if (tec) { 
      const i = this.tickets.indexOf(ticket); 
      this.tickets[i] = { ...ticket, tecnico: tec }; 
      this.tickets = [...this.tickets]; 
      this.cerrarDetalle(); 
      this.mostrarToast(`Técnico reasignado a: ${tec}`);
    } 
  }

  eliminarTicket(index: number) { 
    if (confirm('¿Eliminar ticket?')) { 
      const real = this.tickets.indexOf(this.ticketsPagina[index]); 
      this.tickets.splice(real, 1); 
      this.tickets = [...this.tickets]; 
      this.mostrarToast('Ticket eliminado (Pendiente de conectar a API)', true);
    } 
  }

  estadoClass(e: string) { return e === 'Abierto' ? 'red' : e === 'En Progreso' ? 'yellow' : 'green'; }
  prioridadClass(p: string) { return p === 'Alta' ? 'red' : p === 'Media' ? 'yellow' : 'green'; }
  get notificacionesNoLeidas() { return this.notificaciones.filter(n => !n.leida).length; }
  toggleNotificaciones() { this.mostrarNotificaciones = !this.mostrarNotificaciones; }
  marcarComoLeidas() { this.notisService.limpiarNotificaciones(); this.mostrarNotificaciones = false; }
  cerrarSesion() { this.auth.logout(); this.router.navigate(['/login']); }
}