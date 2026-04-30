import { Component, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../services/auth'; 

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login {
  correo: string = '';
  contrasena: string = '';
  error: string = ''; 
  cargando: boolean = false;
  mostrarContrasena: boolean = false;

  mostrarModalRecuperar: boolean = false;
  correoRecuperar: string = '';
  mensajeRecuperar: string = '';

  mostrarModalSoporte: boolean = false;
  nombreSoporte: string = '';
  correoSoporte: string = '';
  mensajeSoporte: string = '';
  mensajeEnviado: boolean = false;

  private timeoutId: any; 

  constructor(
    private auth: AuthService, 
    private router: Router,
    private cdr: ChangeDetectorRef 
  ) {}

  mostrarError(mensaje: string) {
    this.error = mensaje;
    this.cargando = false;
    this.cdr.detectChanges(); 

    if (this.timeoutId) clearTimeout(this.timeoutId);

    this.timeoutId = setTimeout(() => {
      this.error = '';
      this.cdr.detectChanges(); 
    }, 5000);
  }

  ingresar() {
    if (!this.correo || !this.contrasena) {
      return this.mostrarError('Por favor, ingresa tu correo y contraseña.'); 
    }

    this.cargando = true;
    this.error = '';
    this.cdr.detectChanges(); 

    this.auth.login(this.correo, this.contrasena).subscribe({
      next: (respuesta) => {
        if (respuesta?.success) {
          
          const rol = String(respuesta.data?.role || respuesta.data?.perfil || '').toLowerCase();

          if (['1', '5', '6'].includes(rol) || rol.includes('admin') || rol.includes('super') || rol.includes('platform')) {
            this.router.navigate(['/dashboard']);
          } else {
            this.auth.logout();
            this.mostrarError('Acceso denegado: Esta plataforma web es exclusiva para Administradores. Por favor, utiliza la Aplicación Móvil de FrioChek.');
          }

        } else {
          this.auth.logout();
          this.mostrarError(respuesta?.message || 'Correo o contraseña incorrectos.');
        }
      },
      error: (err) => {
        const mensaje = (err.status === 401 || err.status === 404 || err.status === 400) 
          ? (err.error?.message || 'Correo o contraseña incorrectos.') 
          : 'Error al conectar con el servidor.';
          
        this.mostrarError(mensaje);
      }
    });
  }

  // --- LÓGICA DE MODALES (Mantenida intacta) ---
  abrirModalRecuperar() {
    this.mostrarModalRecuperar = true;
    this.correoRecuperar = '';
    this.mensajeRecuperar = '';
  }

  cerrarModalRecuperar() { this.mostrarModalRecuperar = false; }

  enviarRecuperar() {
    if (!this.correoRecuperar) return;
    this.mensajeRecuperar = `Se han enviado las instrucciones a ${this.correoRecuperar}`;
  }

  abrirModalSoporte() {
    this.mostrarModalSoporte = true;
    this.nombreSoporte = '';
    this.correoSoporte = '';
    this.mensajeSoporte = '';
    this.mensajeEnviado = false;
  }

  cerrarModalSoporte() { this.mostrarModalSoporte = false; }

  enviarSoporte() {
    if (!this.nombreSoporte || !this.correoSoporte || !this.mensajeSoporte) return;
    this.mensajeEnviado = true;
  }
}