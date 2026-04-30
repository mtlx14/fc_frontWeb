import { Component, AfterViewInit, ElementRef, ViewChild, OnDestroy, OnInit, ChangeDetectorRef } from '@angular/core';
import { Router, NavigationEnd, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { filter } from 'rxjs/operators';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, CommonModule],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css'
})
export class Sidebar implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('navBox') navBox!: ElementRef;
  
  indicatorTop: number = -100; 
  indicatorHeight: number = 0;
  private routerSub: any;

  temaActual: string = 'light';

  constructor(private router: Router, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    // Cargar el tema oscuro/claro guardado
    const temaGuardado = localStorage.getItem('tema_friochek');
    if (temaGuardado) {
      this.setTheme(temaGuardado);
    }
  }

  ngAfterViewInit() {
    // Iniciamos la búsqueda del indicador al cargar la página
    this.recalcularIndicador();
    
    // Escucha cada vez que Angular cambia de página para mover la barrita naranja
    this.routerSub = this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe(() => {
      this.recalcularIndicador();
    });
  }

  recalcularIndicador(intentos: number = 0) {
    setTimeout(() => {
      if (!this.navBox) return;
      
      const activeElement = this.navBox.nativeElement.querySelector('.nav-item.active');
      
      if (activeElement) {
        this.indicatorTop = activeElement.offsetTop;
        this.indicatorHeight = activeElement.offsetHeight;
        this.cdr.detectChanges(); 
      } else if (intentos < 15) {
        this.recalcularIndicador(intentos + 1);
      }
    }, 100); 
  }

  moverIndicadorClick(event: Event) {
    const elemento = (event.currentTarget as HTMLElement);
    if (elemento) {
      this.indicatorTop = elemento.offsetTop;
      this.indicatorHeight = elemento.offsetHeight;
      
      this.cdr.detectChanges(); 
    }
  }

  toggleTheme() {
    const nuevoTema = this.temaActual === 'light' ? 'dark' : 'light';
    this.setTheme(nuevoTema);
  }

  setTheme(tema: string) {
    this.temaActual = tema;
    document.body.setAttribute('data-theme', tema);
    localStorage.setItem('tema_friochek', tema);
  }

  ngOnDestroy() {
    if (this.routerSub) {
      this.routerSub.unsubscribe();
    }
  }
}