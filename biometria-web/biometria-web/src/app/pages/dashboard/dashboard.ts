import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms'; // 👈 Agregado para usar ngModel
import * as XLSX from 'xlsx';
import { AuthService } from '../../services/auth';
import { DashboardService } from '../../services/dashboard.service'; 

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule], // 👈 Añadido FormsModule
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit, OnDestroy {

  constructor(
    private auth: AuthService, 
    private router: Router,
    private dashboardService: DashboardService, 
    private cdr: ChangeDetectorRef
  ) {}

  paginaActual: number = 1;
  mostrarModalActivos: boolean = false;

  // --- VARIABLES PARA FILTROS DEL MODAL ---
  busquedaModal: string = '';
  filtroEstadoModal: string = '';

  // --- LÓGICA DE NOTIFICACIONES ---
  mostrarNotificaciones: boolean = false;
  notificaciones: any[] = []; 
  intervaloPolleo: any;

  get notificacionesNoLeidas() { return this.notificaciones.filter(n => !n.leida).length; }
  toggleNotificaciones() { this.mostrarNotificaciones = !this.mostrarNotificaciones; }
  marcarComoLeidas() { this.notificaciones = []; this.mostrarNotificaciones = false; }
  
  // --- VARIABLES PARA LOS KPIs (TARJETAS) ---
  totalActivos: number = 0;
  operativosCount: number = 0;
  enMantenimientoCount: number = 0;
  usuariosSistemaCount: number = 0;
  escaneosMesString: string = '0';
  tiempoRespuestaString: string = '0h';
  tecnicosActivosCount: number = 0;
  disponibilidadString: string = '0%';

  // --- TABLA DE ACTIVOS ---
  activos: any[] = []; 
  activosPorPagina: number = 5;
  cargandoDatos: boolean = true; 

  ngOnInit() {
    this.cargarDatosDashboard();
  }

  ngOnDestroy() {
    if (this.intervaloPolleo) clearInterval(this.intervaloPolleo);
  }

  cargarDatosDashboard() {
    this.cargandoDatos = true;

    // Cargamos cards
    this.dashboardService.obtenerEstadisticasAdmin().subscribe({
      next: (respuesta) => {
        const stats = respuesta.data || {};
        this.usuariosSistemaCount = stats.totalStores || 0; 
        this.escaneosMesString = (stats.mermasToday || 0).toString(); 
        this.tecnicosActivosCount = 0;
        this.tiempoRespuestaString = '0h';
        this.disponibilidadString = '100%';
        this.cdr.detectChanges();
      },
      error: (err) => console.error("Error al cargar estadísticas:", err)
    });

    // Cargamos la Lista de Coolers
    this.dashboardService.obtenerActivos().subscribe({
      next: (respuesta) => {
        let listaRaw = [];
        if (respuesta.data && Array.isArray(respuesta.data)) listaRaw = respuesta.data;
        else if (Array.isArray(respuesta)) listaRaw = respuesta;
        else if (respuesta.items && Array.isArray(respuesta.items)) listaRaw = respuesta.items;
        
        this.activos = listaRaw.map((c: any) => ({
          id: c.id || c.coolerId || 'N/A',
          nombre: c.nombre || c.name || c.model || 'Equipo FrioChek',
          tipo: c.tipo || c.type || c.brand || 'Estándar',
          comuna: c.comuna || c.location || c.city || 'Ubicación pendiente',
          estado: this.normalizarEstado(c.estado || c.status), // 👈 Normalizamos el estado para no tener errores
          nfc: c.tag || c.nfcTag || c.nfc || 'Sin Tag',
          escaneo: c.ultimoEscaneo || c.lastScanDate || 'Sin registros'
        }));

        this.totalActivos = this.activos.length;
        this.enMantenimientoCount = this.activos.filter(a => a.estado === 'Mantenimiento').length;
        this.operativosCount = this.activos.filter(a => a.estado === 'Operativo').length;

        this.cargandoDatos = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error("Error al cargar lista de activos:", err);
        this.cargandoDatos = false;
      }
    });
  }

  // --- FUNCIONES DE ESTADO Y COLORES ---
  private normalizarEstado(estado: string): string {
    const s = String(estado).toLowerCase();
    if (s.includes('inactiv') || s.includes('baja') || s.includes('falla')) return 'Inactivo';
    if (s.includes('mantenimiento') || s.includes('reparaci')) return 'Mantenimiento';
    return 'Operativo'; // Operativo por defecto
  }

  obtenerClaseColor(estado: string): string {
    if (estado === 'Operativo') return 'green';
    if (estado === 'Mantenimiento') return 'orange';
    return 'red'; // Inactivo
  }

  obtenerIconoEstado(estado: string): string {
    if (estado === 'Operativo') return '✔';
    if (estado === 'Mantenimiento') return '🔧';
    return '❌'; // Inactivo
  }

  // --- LÓGICA DE PAGINACIÓN DE LA VISTA PRINCIPAL ---
  get totalPaginas() { return Math.max(1, Math.ceil(this.activos.length / this.activosPorPagina)); }
  get activosPagina() {
    const inicio = (this.paginaActual - 1) * this.activosPorPagina;
    return this.activos.slice(inicio, inicio + this.activosPorPagina);
  }
  paginaAnterior() { if (this.paginaActual > 1) this.paginaActual--; }
  paginaSiguiente() { if (this.paginaActual < this.totalPaginas) this.paginaActual++; }

  // --- LÓGICA DE FILTRADO PARA EL MODAL ---
  get activosFiltradosModal() {
    return this.activos.filter(a => {
      // Busca en Nombre, ID, o Comuna
      const busquedaLower = this.busquedaModal.toLowerCase();
      const coincideBusqueda = 
        a.nombre.toLowerCase().includes(busquedaLower) ||
        a.id.toString().toLowerCase().includes(busquedaLower) ||
        a.comuna.toLowerCase().includes(busquedaLower);
      
      const coincideEstado = this.filtroEstadoModal ? a.estado === this.filtroEstadoModal : true;
      
      return coincideBusqueda && coincideEstado;
    });
  }

  abrirModalActivos() { 
    this.busquedaModal = ''; // Limpiar búsqueda al abrir
    this.filtroEstadoModal = '';
    this.mostrarModalActivos = true; 
  }
  cerrarModalActivos() { this.mostrarModalActivos = false; }

  cerrarSesion() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  generarInforme() {
    if (this.activos.length === 0) {
      alert("No hay datos para generar el informe.");
      return;
    }
    const datos = this.activos.map(a => ({
      'ID Activo': a.id,
      'Nombre': a.nombre,
      'Tipo': a.tipo,
      'Comuna': a.comuna,
      'Estado': a.estado,
      'Tag NFC': a.nfc,
      'Último Escaneo': a.escaneo
    }));
    const hoja = XLSX.utils.json_to_sheet(datos);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Activos');
    XLSX.writeFile(libro, 'informe-activos.xlsx');
  }
}