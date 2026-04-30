import { Component } from '@angular/core';
import { RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { CommonModule, Location } from '@angular/common'; 
import { filter } from 'rxjs/operators';
import { Sidebar } from './shared/sidebar/sidebar'; 

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, Sidebar, CommonModule], 
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App { 
  title = 'biometrics-web';
  
  mostrarSidebar: boolean = false;

  constructor(private router: Router, private location: Location) {

    this.mostrarSidebar = !this.location.path().includes('/login');

    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: any) => {

      if (event.urlAfterRedirects.includes('/login')) {
        this.mostrarSidebar = false;
      } else {
        this.mostrarSidebar = true;
      }
    });
  }
}