import { Component, input, OnInit, ChangeDetectorRef } from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { UserSession } from '../login/login';
import { ApiService } from '../../services/api.service';

interface CertificatIstoric {
  nr_certificat: number;
  data_eliberare: string;
  cif: string;
  denumire_firma: string;
  status: string;
  inspector_nume: string;
}

@Component({
  selector: 'app-istoric',
  standalone: true,
  imports: [NgClass, FormsModule],
  templateUrl: './istoric.html',
  styleUrl: './istoric.css',
})
export class Istoric implements OnInit {
  userSesiune = input<UserSession | null>(null);

  certificate: CertificatIstoric[] = [];
  cautareText = '';
  incarcare = true;
  eroare = '';

  private cautareTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private cdr: ChangeDetectorRef,
    private router: Router,
    private api: ApiService,
  ) {}

  ngOnInit() {
    this.incarcaIstoric();
  }

  private incarcaIstoric() {
    const user = this.userSesiune();
    if (!user) return;

    this.incarcare = true;
    this.eroare = '';

    this.api
      .getIstoric(user.email, user.rol === 'admin')
      .then((rezultat: CertificatIstoric[]) => {
        this.certificate = Array.isArray(rezultat) ? rezultat : [];
        this.incarcare = false;
        this.cdr.detectChanges();
      })
      .catch((err: Error) => {
        this.eroare = err.message;
        this.incarcare = false;
        this.cdr.detectChanges();
      });
  }

  onCautare() {
    if (this.cautareTimeout) clearTimeout(this.cautareTimeout);

    const termen = this.cautareText.trim();
    if (!termen) {
      this.incarcaIstoric();
      return;
    }

    this.cautareTimeout = setTimeout(() => {
      this.incarcare = true;
      this.api
        .cautaCertificate(termen)
        .then((rezultat: CertificatIstoric[]) => {
          this.certificate = Array.isArray(rezultat) ? rezultat : [];
          this.incarcare = false;
          this.cdr.detectChanges();
        })
        .catch((err: Error) => {
          this.eroare = err.message;
          this.incarcare = false;
          this.cdr.detectChanges();
        });
    }, 350);
  }

  inapoi() {
    this.router.navigate(['/']);
  }

  clasaStatus(status: string): string {
    const s = (status || '').toLowerCase();
    if (s === 'activ') return 'status-activ';
    if (s === 'anulat') return 'status-anulat';
    if (s === 'finalizat') return 'status-finalizat';
    return 'status-necunoscut';
  }
}
