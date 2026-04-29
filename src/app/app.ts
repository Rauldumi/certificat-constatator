import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { CertificatForm } from './components/certificat-form/certificat-form';
import { CaenItem } from './models/caen-item';
import { Login } from './components/login/login';
import { UserSession } from './components/login/login';
import { Istoric } from './components/istoric/istoric';

declare global {
  interface Window {
    electron: {
      invoke: (channel: string, ...args: any[]) => Promise<any>;
    };
  }
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CertificatForm, Login, Istoric],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  pingResult = 'se încarcă...';
  lastNumber = 0;
  nextNumber = 0;
  error = '';
  caenList: CaenItem[] = [];
  sesiune: UserSession | null = null;
  vistaActuala: 'form' | 'istoric' = 'form';

  constructor(private cdr: ChangeDetectorRef, private router: Router) {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.vistaActuala =
          event.urlAfterRedirects === '/istoric' ? 'istoric' : 'form';
        this.cdr.detectChanges();
      }
    });
  }

  onLoginSuccess(user: UserSession) {
    this.sesiune = user;
    this.router.navigate(['/']);
    this.cdr.detectChanges();
  }

  logout() {
    this.sesiune = null;
    this.vistaActuala = 'form';
    this.router.navigate(['/']);
    this.cdr.detectChanges();
  }

  navigheazaLaIstoric() {
    this.router.navigate(['/istoric']);
  }

  navigheazaLaForm() {
    this.router.navigate(['/']);
  }

  reincarcaNumere() {
    window.electron.invoke('get-next-cert-number').then((result) => {
      if (result.success) {
        this.lastNumber = result.lastNumber;
        this.nextNumber = result.nextNumber;
        this.cdr.detectChanges();
      }
    });
  }

  ngOnInit() {
    if (!window.electron) {
      this.error = 'window.electron nu există — preload.js nu s-a încărcat';
      this.pingResult = 'EROARE';
      return;
    }

    window.electron
      .invoke('ping')
      .then((result) => {
        this.pingResult = result;
        this.cdr.detectChanges();
      })
      .catch((err: Error) => {
        this.pingResult = 'EROARE: ' + err.message;
        this.cdr.detectChanges();
      });

    window.electron
      .invoke('get-next-cert-number')
      .then((result) => {
        if (result.success) {
          this.lastNumber = result.lastNumber;
          this.nextNumber = result.nextNumber;
        } else {
          this.error = result.error;
        }
        this.cdr.detectChanges();
      })
      .catch((err: Error) => {
        this.error = err.message;
        this.cdr.detectChanges();
      });

    window.electron.invoke('get-caen-list').then((result) => {
      if (result.success) {
        this.caenList = result.data;
      }
      this.cdr.detectChanges();
    });
  }
}
