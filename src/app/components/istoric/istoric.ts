import { Component, input, OnInit, ChangeDetectorRef } from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { UserSession } from '../login/login';
import { ApiService } from '../../services/api.service';
import { EditStateService } from '../../services/edit-state.service';

interface CertificatIstoric {
  id: number;
  nr_certificat: number;
  data_eliberare: string;
  cif: string;
  denumire_firma: string;
  status: string;
  inspector_nume: string;
  editat_de: string | null;
  data_anulare: string | null;
  data_preluare: string | null;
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
  incarcareEditId: number | null = null;
  confirmareAnulareId: number | null = null;
  preluareInputId: number | null = null;
  preluareDataInput: string = '';
  eroarePreluareId: number | null = null;
  eroarePreluareText: string = '';

  private cautareTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private cdr: ChangeDetectorRef,
    private router: Router,
    private api: ApiService,
    private editState: EditStateService,
  ) {}

  ngOnInit() {
    this.incarcaIstoric();
  }

  get areCertificateEditate(): boolean {
    return this.certificate.some((c) => c.editat_de);
  }

  incarcaIstoric() {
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

  editCertificat(cert: CertificatIstoric) {
    this.incarcareEditId = cert.id;
    this.cdr.detectChanges();

    this.api
      .getCertificatById(cert.id)
      .then((dateFull) => {
        this.editState.editData = dateFull;
        this.router.navigate(['/']);
      })
      .catch((err: Error) => {
        this.eroare = err.message;
        this.incarcareEditId = null;
        this.cdr.detectChanges();
      });
  }

  initiazaPreluare(cert: CertificatIstoric) {
    this.preluareInputId = cert.id;
    this.preluareDataInput = cert.data_preluare ?? '';
    this.cdr.detectChanges();
  }

  confirmaPreluare(cert: CertificatIstoric) {
    this.api.marcheazaPreluat(cert.id, this.preluareDataInput).then(result => {
      if (result.success) {
        cert.data_preluare = this.preluareDataInput;
        this.preluareInputId = null;
        this.eroarePreluareId = null;
        this.eroarePreluareText = '';
        this.cdr.detectChanges();
      } else {
        this.eroarePreluareId = cert.id;
        this.eroarePreluareText = result.error || 'Eroare la salvare.';
        this.cdr.detectChanges();
        setTimeout(() => {
          this.preluareInputId = null;
          this.eroarePreluareId = null;
          this.eroarePreluareText = '';
          this.cdr.detectChanges();
        }, 5000);
      }
    });
  }

  anuleazaPreluare() {
    this.preluareInputId = null;
    this.cdr.detectChanges();
  }

  initiazaAnulare(cert: CertificatIstoric) {
    if (this.userSesiune()?.rol !== 'admin') return;
    this.confirmareAnulareId = cert.id;
    this.cdr.detectChanges();
  }

  confirmaAnulare(cert: CertificatIstoric) {
    const user = this.userSesiune();
    if (!user) return;
    this.api.anuleazaCertificat(cert.id, user.email).then(result => {
      if (result.success) {
        this.confirmareAnulareId = null;
        this.incarcaIstoric();
      }
      this.cdr.detectChanges();
    });
  }

  anuleazaConfirmare() {
    this.confirmareAnulareId = null;
    this.cdr.detectChanges();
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
