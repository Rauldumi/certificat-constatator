import { Component, input, OnInit, ChangeDetectorRef } from '@angular/core';
import { NgClass, UpperCasePipe } from '@angular/common';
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
  imports: [NgClass, FormsModule, UpperCasePipe],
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

  certificatVizualizat: any = null;
  incarcareVizualizareId: number | null = null;

  showFiltreModal: boolean = false;
  filtruStatus: string = '';
  filtruPreluat: string = '';
  filtruInspector: string = '';

  inspectori: string[] = [
    'Marin Cristian', 'Stoica Elena', 'Dumitru Florin', 'Constantin Maria',
    'Diaconu Radu', 'Tudor Ioana', 'Stan Carmen', 'Neagu Adrian',
    'Matei Laura', 'Voicu Bogdan', 'Sava Mihai', 'Barbu Cosmin',
    'Popescu Ion', 'Ionescu Vasile', 'Georgescu Andrei', 'Raul'
  ];

  filtruStatusTemp: string = '';
  filtruPreluatTemp: string = '';
  filtruInspectorTemp: string = '';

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

  get certificateFiltrate(): CertificatIstoric[] {
    return this.certificate.filter(cert => {
      if (this.filtruStatus && cert.status !== this.filtruStatus) return false;
      if (this.filtruPreluat === 'preluat' && !cert.data_preluare) return false;
      if (this.filtruPreluat === 'nepreluat' && cert.data_preluare) return false;
      if (this.filtruInspector && cert.inspector_nume !== this.filtruInspector) return false;
      return true;
    });
  }

  get areFiltrePuse(): boolean {
    return !!(this.filtruStatus || this.filtruPreluat || this.filtruInspector);
  }

  incarcaIstoric() {
    const user = this.userSesiune();
    if (!user) return;

    this.incarcare = true;
    this.eroare = '';

    this.api
      .getIstoric(user.user, user.rol === 'admin')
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

  vizualizeazaCertificat(cert: CertificatIstoric) {
    this.incarcareVizualizareId = cert.id;
    this.cdr.detectChanges();
    this.api.getCertificatById(cert.id)
      .then((dateFull) => {
        this.certificatVizualizat = dateFull;
        this.incarcareVizualizareId = null;
        this.cdr.detectChanges();
      })
      .catch((err: Error) => {
        this.eroare = err.message;
        this.incarcareVizualizareId = null;
        this.cdr.detectChanges();
      });
  }

  inchideVizualizare() {
    this.certificatVizualizat = null;
    this.cdr.detectChanges();
  }

  getDataEliberariiText(): string {
    const dataVal = this.certificatVizualizat?.data_eliberare;
    if (!dataVal || typeof dataVal !== 'string') return '';

    const parts = dataVal.split('.');
    if (parts.length !== 3) return dataVal;

    const luni = [
      'ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie',
      'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie',
    ];
    const zi = parseInt(parts[0]);
    const lunaIndex = parseInt(parts[1].toUpperCase()) - 1;
    const an = parts[2];
    return `Ziua ${zi} luna ${luni[lunaIndex]} anul ${an}`;
  }

  initiazaPreluare(cert: CertificatIstoric) {
    this.preluareInputId = cert.id;
    this.preluareDataInput = cert.data_preluare ?? '';
    this.cdr.detectChanges();
  }

  confirmaPreluare(cert: CertificatIstoric) {
    const user = this.userSesiune();
    this.api.marcheazaPreluat(cert.id, this.preluareDataInput, user?.nume ?? '').then(result => {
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
    this.api.anuleazaCertificat(cert.id, user.user, user.nume).then(result => {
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

  deschideFiltreModal() {
    this.filtruStatusTemp = this.filtruStatus;
    this.filtruPreluatTemp = this.filtruPreluat;
    this.filtruInspectorTemp = this.filtruInspector;
    this.showFiltreModal = true;
    this.cdr.detectChanges();
  }

  salveazaFiltre() {
    this.filtruStatus = this.filtruStatusTemp;
    this.filtruPreluat = this.filtruPreluatTemp;
    this.filtruInspector = this.filtruInspectorTemp;
    this.showFiltreModal = false;
    this.cdr.detectChanges();
  }

  reseteazaFiltre() {
    this.filtruStatusTemp = '';
    this.filtruPreluatTemp = '';
    this.filtruInspectorTemp = '';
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
