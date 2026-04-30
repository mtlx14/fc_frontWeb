import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http'; 
import { environment } from '../../../environments/environment'; 
import { AuthService } from '../../services/auth';
import { UsersService } from '../../services/users'; 

@Component({
  selector: 'app-gestion-usuarios',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './gestion-usuarios.html',
  styleUrl: './gestion-usuarios.css'
})
export class GestionUsuarios implements OnInit {

  constructor(
    private auth: AuthService, 
    private router: Router,
    private usersService: UsersService,
    private http: HttpClient, 
    private cdr: ChangeDetectorRef 
  ) {}

  esSuperAdmin: boolean = false; 
  empresasDisponibles: any[] = []; 

  ngOnInit() {
    this.verificarRolUsuario(); 
    this.cargarUsuariosDesdeBackend();
    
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
    
    const userStr = localStorage.getItem('usuario') || localStorage.getItem('user');
    if (userStr) {
      try {
        const u = JSON.parse(userStr);
        const r = String(u.role || u.perfil || '').toLowerCase();
        if (r === '5' || r.includes('platform') || r.includes('super')) {
          this.esSuperAdmin = true;
        }
      } catch(e) {}
    }
  }

  mostrarNotificaciones: boolean = false;
  notificaciones: any[] = []; 

  get notificacionesNoLeidas() { return this.notificaciones.filter(n => !n.leida).length; }
  toggleNotificaciones() { this.mostrarNotificaciones = !this.mostrarNotificaciones; }
  marcarComoLeidas() { this.notificaciones = []; this.mostrarNotificaciones = false; }

  cerrarSesion() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  busqueda: string = '';
  filtroPerfil: string = '';
  filtroEstado: string = '';
  paginaActual: number = 1;
  usuariosPorPagina: number = 10;
  mostrarModal: boolean = false;
  mostrarModalEditar: boolean = false;
  usuarioEditando: any = null;

  nuevoUsuario: any = { nombre: '', perfil: '', correo: '', estado: 'Activo', empresa: '' };
  usuarios: any[] = []; 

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

  private normalizarTexto(texto: string): string {
    return String(texto || '').toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  private obtenerRolId(perfil: any): number {
    const normal = this.normalizarTexto(perfil);
    if (normal === '5' || normal.includes('super admin') || normal.includes('platform')) return 5;
    if (normal === '1' || normal.includes('admin')) return 1;
    if (normal === '3' || normal.includes('transport')) return 3;
    if (normal === '4' || normal.includes('tecnic')) return 4;
    if (normal === '6' || normal.includes('supervisor')) return 6;
    if (normal === '7' || normal.includes('vended') || normal.includes('ejecutivo')) return 7;
    return 2; 
  }

  cargarEmpresas() {
    const token = localStorage.getItem('accessToken');
    const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });

    this.http.get<any>(`${environment.apiUrl}/platform/tenants`, { headers }).subscribe({
      next: (res) => {
        console.log("Respuesta de /tenantSlug desde el backend:", res); 
        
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
          nombre: e.name || e.nombre || e.slug || e.tenantSlug || 'Empresa sin nombre' 
        }));
        
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error cargando la lista de empresas:', err);
        this.mostrarToast(`Error cargando empresas (Revisa la URL): ${err.status}`, true);
      }
    });
  }

  cargarUsuariosDesdeBackend() {
    const servicio: any = this.usersService;
    const peticion = servicio.obtenerUsuarios ? servicio.obtenerUsuarios() : servicio.listarUsuarios(1, 100);

    peticion.subscribe({
      next: (response: any) => {
        let listaApi = [];
        if (response?.data && Array.isArray(response.data)) listaApi = response.data;
        else if (response?.data?.items && Array.isArray(response.data.items)) listaApi = response.data.items;
        else if (response?.items && Array.isArray(response.items)) listaApi = response.items;
        else if (Array.isArray(response)) listaApi = response;
        else if (response?.data && typeof response.data === 'object') {
            const arraysDentroData = Object.values(response.data).find(v => Array.isArray(v));
            if (arraysDentroData) listaApi = arraysDentroData as any[];
        }

        const colores = ['purple', 'blue', 'green', 'orange', 'teal'];
        
        // 1. Primero mapeamos y traducimos todos los datos
        const usuariosMapeados = listaApi.map((u: any) => {
          let nombreMostrar = u.fullName || u.name || u.nombre || u.userFullName;
          if (!nombreMostrar && u.firstName && u.lastName) nombreMostrar = `${u.firstName} ${u.lastName}`;
          if (!nombreMostrar && u.email) nombreMostrar = u.email.split('@')[0];
          if (!nombreMostrar) nombreMostrar = 'Sin Nombre';

          let perfilCrudo = String(u.role || u.roleId || u.perfil || u.roleName || '2');
          let normal = this.normalizarTexto(perfilCrudo);

          let perfilTexto = 'Cliente';
          if (normal === '5' || normal.includes('super') || normal.includes('platform')) perfilTexto = 'Super Admin';
          else if (normal === '1' || normal.includes('admin')) perfilTexto = 'Administrador';
          else if (normal === '3' || normal.includes('transport')) perfilTexto = 'Transportista';
          else if (normal === '4' || normal.includes('tecnic')) perfilTexto = 'Técnico';
          else if (normal === '6' || normal.includes('supervisor')) perfilTexto = 'Supervisor';
          else if (normal === '7' || normal.includes('vended') || normal.includes('ejecutivo')) perfilTexto = 'Vendedor';

          let estadoFinal = (u.isActive === false || u.isLocked === true || u.status === 'Inactivo' || u.estado === 'Inactivo' || u.isDeleted === true || u.deletedAt) ? 'Inactivo' : 'Activo';

          return {
            ...u,
            id: u.id, 
            nombre: nombreMostrar,
            iniciales: nombreMostrar.substring(0, 2).toUpperCase(),
            color: colores[Math.floor(Math.random() * colores.length)],
            perfil: perfilTexto, 
            estado: estadoFinal, 
            correo: u.email || u.correo || 'Sin correo',
            acceso: u.lastLogin || 'Recién creado'
          };
        });

        // 👇 2. AHORA FILTRAMOS (100% a prueba de fallos) 👇
        this.usuarios = usuariosMapeados.filter((u: any) => {
          if (this.esSuperAdmin) return true; // El SuperAdmin ve a todos
          return u.perfil !== 'Super Admin';  // El Admin normal NUNCA ve a los Super Admins
        });

        this.cdr.detectChanges(); 
      },
      error: (err: any) => console.error('Error al cargar los usuarios de la BD:', err)
    });
  }

  guardarUsuario() {
    if (!this.nuevoUsuario.nombre || !this.nuevoUsuario.perfil || !this.nuevoUsuario.correo) {
      this.mostrarToast('Por favor completa todos los campos obligatorios', true);
      return;
    }

    if (this.esSuperAdmin && !this.nuevoUsuario.empresa) {
      this.mostrarToast('Debes asignar una empresa (Tenant) al usuario.', true);
      return;
    }

    const payload: any = {
      fullName: this.nuevoUsuario.nombre, 
      email: this.nuevoUsuario.correo,
      role: this.obtenerRolId(this.nuevoUsuario.perfil),
      isActive: this.nuevoUsuario.estado === 'Activo',
      password: 'Password123!' 
    };

    if (this.esSuperAdmin) {
      payload.tenantId = this.nuevoUsuario.empresa; 
    }

    const servicio: any = this.usersService;
    const peticion = servicio.crearUsuario ? servicio.crearUsuario(payload) : servicio.guardarUsuario(payload);

    peticion.subscribe({
      next: () => {
        this.cargarUsuariosDesdeBackend(); 
        this.cerrarModal();
        this.mostrarToast('Usuario creado exitosamente');
      },
      error: (err: any) => {
        console.error('Error al crear el usuario:', err);
        let motivo = "Datos inválidos";
        if (err.error?.message) motivo = err.error.message;
        else if (err.error?.errors) {
          const errores = Object.values(err.error.errors).flat();
          motivo = errores.length > 0 ? String(errores[0]) : JSON.stringify(err.error.errors);
        }
        this.mostrarToast(`No se pudo crear: ${motivo}`, true);
      }
    });
  }

  guardarEdicion() {
    if (!this.usuarioEditando || !this.usuarioEditando.id) return; 

    const payload = {
      id: this.usuarioEditando.id, 
      fullName: this.usuarioEditando.nombre, 
      email: this.usuarioEditando.correo, 
      role: this.obtenerRolId(this.usuarioEditando.perfil), 
      isActive: this.usuarioEditando.estado === 'Activo'
    };

    const servicio: any = this.usersService;
    if (!servicio.actualizarUsuario) {
      this.mostrarToast('La actualización no está disponible.', true);
      return;
    }

    servicio.actualizarUsuario(this.usuarioEditando.id, payload).subscribe({
      next: () => {
        this.cargarUsuariosDesdeBackend(); 
        this.cerrarModalEditar();
        this.mostrarToast('Cambios guardados correctamente.');
      },
      error: (err: any) => {
         let motivo = err.error?.message || "Error al actualizar";
         this.mostrarToast(`Error: ${motivo}`, true);
      }
    });
  }

  eliminarUsuario(usuario: any) {
    if(!usuario.id) return;
    if(confirm(`¿Estás seguro de que deseas inhabilitar a ${usuario.nombre}?`)) {
      const servicio: any = this.usersService;
      const peticion = servicio.bloquearUsuario ? servicio.bloquearUsuario(usuario.id) : servicio.eliminarUsuario(usuario.id);
      peticion.subscribe({
        next: () => {
          this.cargarUsuariosDesdeBackend(); 
          this.mostrarToast('Usuario inhabilitado correctamente.');
        },
        error: () => this.mostrarToast('No se pudo modificar el usuario.', true)
      });
    }
  }

  get totalUsuariosCount() { return this.usuarios.length; }
  get usuariosActivosCount() { return this.usuarios.filter(u => u.estado === 'Activo').length; }
  
  private countByRole(rol: string) {
    const rolNormal = this.normalizarTexto(rol);
    return this.usuarios.filter(u => this.normalizarTexto(u.perfil) === rolNormal).length;
  }

  get totalSuperAdminsCount() { return this.countByRole('Super Admin'); }
  get totalAdministradoresCount() { return this.countByRole('Administrador'); }
  get totalSupervisoresCount() { return this.countByRole('Supervisor'); }
  get totalVendedoresCount() { return this.countByRole('Vendedor'); }
  get totalClientesCount() { return this.countByRole('Cliente'); }
  get totalTecnicosCount() { return this.countByRole('Técnico'); }
  get totalTransportistasCount() { return this.countByRole('Transportista'); }

  get usuariosFiltrados() {
    return this.usuarios.filter(u => {
      const coincideNombre = this.normalizarTexto(u.nombre).includes(this.normalizarTexto(this.busqueda));
      const filtroPerfilNormalizado = this.filtroPerfil ? this.normalizarTexto(this.filtroPerfil) : '';
      const usuarioPerfilNormalizado = this.normalizarTexto(u.perfil);
      const coincidePerfil = this.filtroPerfil ? usuarioPerfilNormalizado === filtroPerfilNormalizado : true;
      const coincideEstado = this.filtroEstado ? u.estado === this.filtroEstado : true;
      
      return coincideNombre && coincidePerfil && coincideEstado;
    });
  }

  get totalPaginas() { return Math.max(1, Math.ceil(this.usuariosFiltrados.length / this.usuariosPorPagina)); }
  get usuariosPagina() {
    const inicio = (this.paginaActual - 1) * this.usuariosPorPagina;
    return this.usuariosFiltrados.slice(inicio, inicio + this.usuariosPorPagina);
  }

  paginaAnterior() { if (this.paginaActual > 1) this.paginaActual--; }
  paginaSiguiente() { if (this.paginaActual < this.totalPaginas) this.paginaActual++; }

  abrirModal() { 
    this.mostrarModal = true; 
    this.nuevoUsuario = { nombre: '', perfil: '', correo: '', estado: 'Activo', empresa: '' }; 
  }
  
  cerrarModal() {
    this.mostrarModal = false;
    this.nuevoUsuario = { nombre: '', perfil: '', correo: '', estado: 'Activo', empresa: '' };
  }

  abrirModalEditar(usuario: any) {
    this.usuarioEditando = { ...usuario };
    this.mostrarModalEditar = true;
  }
  cerrarModalEditar() {
    this.mostrarModalEditar = false;
    this.usuarioEditando = null;
  }

  perfilClass(perfil: string): string {
    switch(perfil) {
      case 'Super Admin': return 'superadmin';
      case 'Administrador': return 'admin';
      case 'Supervisor': return 'supervisor';
      case 'Técnico': return 'tecnico';
      case 'Transportista': return 'transport';
      case 'Cliente': return 'client';
      case 'Vendedor': return 'vendor';
      default: return '';
    }
  }
}