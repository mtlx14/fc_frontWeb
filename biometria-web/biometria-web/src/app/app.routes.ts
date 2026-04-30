import { Routes } from '@angular/router';
import { Login } from './pages/login/login';
import { Dashboard } from './pages/dashboard/dashboard';
import { GestionUsuarios } from './pages/gestion-usuarios/gestion-usuarios';
import { MapaActivos } from './pages/mapa-activos/mapa-activos';
import { Tickets } from './pages/tickets/tickets';
import { GestionActivos } from './pages/gestion-activos/gestion-activos';
import { AuthGuard } from './guards/auth-guard';

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: Login },
  { path: 'dashboard', component: Dashboard, canActivate: [AuthGuard] },
  { path: 'gestion-usuarios', component: GestionUsuarios, canActivate: [AuthGuard] },
  { path: 'mapa-activos', component: MapaActivos, canActivate: [AuthGuard] },
  { path: 'tickets', component: Tickets, canActivate: [AuthGuard] },
  { path: 'gestion-activos', component: GestionActivos, canActivate: [AuthGuard] }
];