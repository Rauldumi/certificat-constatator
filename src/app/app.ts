import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { CertificatForm } from './components/certificat-form/certificat-form';
import { CaenItem } from './models/caen-item';
import { Login } from './components/login/login';
import { UserSession } from './components/login/login';
import { Istoric } from './components/istoric/istoric';
import { Jurnal } from './components/jurnal/jurnal';
import { ApiService } from './services/api.service';
import { SesiuneOcupata } from './components/sesiune-ocupata/sesiune-ocupata';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CertificatForm, Login, Istoric, Jurnal, SesiuneOcupata],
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
  sesiuneOcupataDE: string | null = null;
  vistaActuala: 'form' | 'istoric' | 'jurnal' = 'form';
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;

  constructor(
    private cdr: ChangeDetectorRef,
    private router: Router,
    private api: ApiService,
  ) {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        const url = event.urlAfterRedirects;
        if (url === '/istoric') {
          this.vistaActuala = 'istoric';
        } else if (url === '/jurnal') {
          this.vistaActuala = 'jurnal';
        } else {
          this.vistaActuala = 'form';
        }
        this.cdr.detectChanges();
      }
    });
  }

  onLoginSuccess(user: UserSession) {
    this.sesiune = user;
    this.api.acquireSession(user.user, user.nume).then(result => {
      if (!result.success) {
        this.sesiune = null;
        this.sesiuneOcupataDE = result.ocupatDe ?? null;
        this.cdr.detectChanges();
        return;
      }
      this.startHeartbeat();
      this.router.navigate(['/']);
      this.cdr.detectChanges();
    });
  }

  inchideModalSesiune() {
    this.sesiuneOcupataDE = null;
    this.cdr.detectChanges();
  }

  startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      if (this.sesiune) {
        this.api.pingSession(this.sesiune.user);
      }
    }, 30000);
  }

  logout() {
    if (this.sesiune) { this.api.releaseSession(this.sesiune.user); }
    if (this.heartbeatInterval) { clearInterval(this.heartbeatInterval); this.heartbeatInterval = null; }
    this.sesiune = null;
    this.vistaActuala = 'form';
    this.router.navigate(['/']);
    this.cdr.detectChanges();
  }

  navigheazaLaIstoric() {
    this.router.navigate(['/istoric']);
  }

  navigheazaLaJurnal() {
    this.router.navigate(['/jurnal']);
  }

  navigheazaLaForm() {
    this.router.navigate(['/']);
  }

  reincarcaNumere() {
    this.api.getNextCertNumber().then((result) => {
      if (result.success) {
        this.lastNumber = result.lastNumber;
        this.nextNumber = result.nextNumber;
        this.cdr.detectChanges();
      }
    });
  }

  ngOnInit() {
    this.api
      .ping()
      .then((result) => {
        this.pingResult = result.message;
        this.cdr.detectChanges();
      })
      .catch((err: Error) => {
        this.pingResult = 'EROARE: ' + err.message;
        this.cdr.detectChanges();
      });

    this.api
      .getNextCertNumber()
      .then((result) => {
        if (result.success) {
          this.lastNumber = result.lastNumber;
          this.nextNumber = result.nextNumber;
        } else {
          this.error = result.error ?? 'Eroare necunoscută';
        }
        this.cdr.detectChanges();
      })
      .catch((err: Error) => {
        this.error = err.message;
        this.cdr.detectChanges();
      });

    this.api.getCaenList().then((result) => {
      if (result.success) {
        this.caenList = result.data;
      }
      this.cdr.detectChanges();
    });
  }
}
