import { Component, input, OnInit, ChangeDetectorRef } from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { UserSession } from '../login/login';
import { ApiService } from '../../services/api.service';

interface JurnalItem {
  id: number;
  actiune: string;
  nr_certificat: number | null;
  cif: string | null;
  denumire_firma: string | null;
  user_nume: string | null;
  detalii: string | null;
  created_at: string;
}

interface DiffLinie {
  camp: string;
  vechi: string | null;
  nou: string | null;
  eSchimbare: boolean; // true dacă are format vechi → nou, false dacă e text simplu
}

@Component({
  selector: 'app-jurnal',
  standalone: true,
  imports: [NgClass, FormsModule],
  templateUrl: './jurnal.html',
  styleUrl: './jurnal.css',
})
export class Jurnal implements OnInit {
  userSesiune = input<UserSession | null>(null);

  inregistrari: JurnalItem[] = [];
  cautareText = '';
  incarcare = true;
  eroare = '';

  showFiltreModal: boolean = false;
  filtruActiune: string = '';
  filtruUser: string = '';

  modificareSelectata: JurnalItem | null = null;
  diffLinii: DiffLinie[] = [];

  filtruActiuneTemp: string = '';
  filtruUserTemp: string = '';

  inspectori: string[] = [
    'Marin Cristian', 'Stoica Elena', 'Dumitru Florin', 'Constantin Maria',
    'Diaconu Radu', 'Tudor Ioana', 'Stan Carmen', 'Neagu Adrian',
    'Matei Laura', 'Voicu Bogdan', 'Sava Mihai', 'Barbu Cosmin',
    'Popescu Ion', 'Ionescu Vasile', 'Georgescu Andrei', 'Raul'
  ];

  private cautareTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private cdr: ChangeDetectorRef,
    private router: Router,
    private api: ApiService,
  ) {}

  ngOnInit() {
    this.incarcaJurnal();
  }

  get jurnalFiltrat(): JurnalItem[] {
    return this.inregistrari.filter(item => {
      if (this.filtruActiune) {
        // „Anulat" acoperă și „Anulat automat"
        if (!(item.actiune || '').startsWith(this.filtruActiune)) return false;
      }
      if (this.filtruUser && item.user_nume !== this.filtruUser) return false;
      return true;
    });
  }

  get areFiltrePuse(): boolean {
    return !!(this.filtruActiune || this.filtruUser);
  }

  incarcaJurnal() {
    this.incarcare = true;
    this.eroare = '';

    this.api
      .getJurnal()
      .then((rezultat: JurnalItem[]) => {
        this.inregistrari = Array.isArray(rezultat) ? rezultat : [];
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
      this.incarcaJurnal();
      return;
    }

    this.cautareTimeout = setTimeout(() => {
      this.incarcare = true;
      this.api
        .cautaJurnal(termen)
        .then((rezultat: JurnalItem[]) => {
          this.inregistrari = Array.isArray(rezultat) ? rezultat : [];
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

  deschideFiltreModal() {
    this.filtruActiuneTemp = this.filtruActiune;
    this.filtruUserTemp = this.filtruUser;
    this.showFiltreModal = true;
    this.cdr.detectChanges();
  }

  salveazaFiltre() {
    this.filtruActiune = this.filtruActiuneTemp;
    this.filtruUser = this.filtruUserTemp;
    this.showFiltreModal = false;
    this.cdr.detectChanges();
  }

  reseteazaFiltre() {
    this.filtruActiuneTemp = '';
    this.filtruUserTemp = '';
    this.cdr.detectChanges();
  }

  inapoi() {
    this.router.navigate(['/']);
  }

  parseDetalii(detalii: string | null): DiffLinie[] {
    if (!detalii || !detalii.trim()) return [];

    const linii: DiffLinie[] = [];
    for (const bucataRaw of detalii.split('; ')) {
      const bucata = bucataRaw.trim();
      if (!bucata) continue;

      const idxColon = bucata.indexOf(': ');
      if (idxColon !== -1) {
        const camp = bucata.slice(0, idxColon);
        const rest = bucata.slice(idxColon + 2);
        const idxSageata = rest.indexOf(' → ');
        if (idxSageata !== -1) {
          linii.push({
            camp,
            vechi: rest.slice(0, idxSageata),
            nou: rest.slice(idxSageata + 3),
            eSchimbare: true,
          });
          continue;
        }
      }

      // Text simplu, fără format vechi → nou (ex: „Conținut modificat", „Data preluării: …")
      linii.push({ camp: bucata, vechi: null, nou: null, eSchimbare: false });
    }
    return linii;
  }

  veziModificari(item: JurnalItem) {
    this.modificareSelectata = item;
    this.diffLinii = this.parseDetalii(item.detalii);
    this.cdr.detectChanges();
  }

  inchideModificari() {
    this.modificareSelectata = null;
    this.diffLinii = [];
    this.cdr.detectChanges();
  }

  clasaActiune(actiune: string): string {
    const a = (actiune || '').toLowerCase();
    if (a.startsWith('creat')) return 'actiune-creat';
    if (a.startsWith('editat')) return 'actiune-editat';
    if (a.startsWith('anulat')) return 'actiune-anulat';
    if (a.startsWith('preluat')) return 'actiune-preluat';
    return 'actiune-necunoscut';
  }

  afiseazaActiune(actiune: string): string {
    if ((actiune || '').startsWith('Preluat')) return actiune.replace('Preluat', 'Predat');
    return actiune;
  }

  formateazaData(ts: string): string {
    if (!ts) return '';
    // SQLite stochează CURRENT_TIMESTAMP în UTC, format 'YYYY-MM-DD HH:MM:SS'
    const isoUtc = ts.replace(' ', 'T') + 'Z';
    const d = new Date(isoUtc);
    if (isNaN(d.getTime())) return ts;
    const data = d.toLocaleDateString('ro-RO');
    const ora = d.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
    return `${data} ${ora}`;
  }
}
