import { Component, input, OnInit, effect, ChangeDetectorRef, output } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CaenItem } from '../../models/caen-item';
import { UpperCasePipe } from '@angular/common';
import { UserSession } from '../login/login';
import { ApiService } from '../../services/api.service';
import { EditStateService } from '../../services/edit-state.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-certificat-form',
  imports: [ReactiveFormsModule, UpperCasePipe],
  templateUrl: './certificat-form.html',
  styleUrl: './certificat-form.css',
})
export class CertificatForm implements OnInit {
  nrCertificat = input<number>(0);
  nrSerie = input<number>(0);
  caenList = input<CaenItem[]>([]);
  userSesiune = input<UserSession | null>(null);
  eroareSalvare: string = '';
  certificatSalvat = output<void>();
  modEdit = false;
  editId: number | null = null;

  get esteAdmin(): boolean {
    return this.userSesiune()?.rol === 'admin';
  }

  get eticheta(): string {
    return this.modEdit ? '💾 Actualizează' : '✅ Validează';
  }

  ngOnInit() {
    const editData = this.editState.editData;
    if (editData) {
      this.modEdit = true;
      this.editId = editData.id;
      this.editState.editData = null;

      this.formular.patchValue({
        nrCertificat:      editData.nr_certificat,
        nrSerie:           parseInt(editData.serie ?? '0') || 0,
        data:              editData.data_eliberare ?? '',
        cif:               editData.cif,
        denumireAngajator: editData.denumire_firma ?? '',
        reprezentantLegal: editData.reprezentant_legal ?? '',
        telefon:           editData.telefon ?? '',
        tipDocument:       editData.tip_document ?? 'Certificat Constatator',
        textInceput:       editData.continut ?? '',
        inspectorIntocmit: editData.inspector_nume ?? '',
      });

      this.activitati.clear();
      this.sugestiiRand = [];
      for (const act of editData.activitati ?? []) {
        const row = this.newActivitate();
        row.patchValue({ denumireActivitate: act.denumire, codCaen: act.cod_caen, adresa: act.adresa ?? '' });
        this.activitati.push(row);
        this.sugestiiRand.push({ denumire: [], cod: [], adresa: [] });
      }
      if (this.activitati.length === 0) this.adaugaActivitate();

      if (!this.esteAdmin) {
        this.formular.get('nrCertificat')?.disable();
        this.formular.get('nrSerie')?.disable();
        this.formular.get('data')?.disable();
      }
    } else {
      this.adaugaActivitate();
      this.formular.patchValue({ nrCertificat: this.nrCertificat() });
    }
  }

  cifSuggestii: { cui: string; angajator: string }[] = [];
  warningCertificate: { nrInregistrare: any; denumire: string; stare: string }[] = [];
  adreseTimeout: ReturnType<typeof setTimeout> | null = null;

  // Starea sugestiilor de autocomplete trăiește per rând al FormArray-ului,
  // indexată identic cu `activitati`. Structural imposibil ca un dropdown
  // să apară pe alt rând decât cel în care s-a tastat.
  sugestiiRand: {
    denumire: CaenItem[];
    cod: CaenItem[];
    adresa: { nume: string; tip: string }[];
  }[] = [];

  tipuriDocumente = ['Certificat Constatator', 'Autorizație de Funcționare'];

  semnatari = [
    { nume: 'Ion Popescu', rolReal: 'Inspector Șef', estePrincipal: true },
    { nume: 'Vasile Ionescu', rolReal: 'Inspector Șef Adjunct', estePrincipal: false },
    { nume: 'Georgescu Andrei', rolReal: 'Inspector Șef Adjunct', estePrincipal: false },
    { nume: 'Moș Ioana Maria', rolReal: 'Șef Serviciu', estePrincipal: false },
    { nume: 'Marin Cristian', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Stoica Elena', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Dumitru Florin', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Constantin Maria', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Diaconu Radu', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Tudor Ioana', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Stan Carmen', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Barbu Cosmin', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Neagu Adrian', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Matei Laura', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Voicu Bogdan', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Sava Mihai', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Bokor Ildiko', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Butuc Raul Dorin', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Călugar Florin Alexandru', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Ceanea Amalia', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Cosman Eliana', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Farcaș Ioan Florian', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Gross Nina', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Horj Mariana', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Lazăr Aurora', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Mitra Maria Florinela', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Iordache Paul', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Rădulescu Luminița', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Roșia Florina Tincuța', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Spunei Lidia', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Ursădan Cosmina', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Mocan Diana', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Marin Cristina Elena', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Brejea Dorina', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Găinescu Georgeta', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Pop Eniko Gyongyi', rolReal: 'Inspector de Muncă', estePrincipal: false },
    { nume: 'Tiponuț Adriana', rolReal: 'Inspector de Muncă', estePrincipal: false }
  ];

  inspectoriSSM = [
    'Marin Cristian',
    'Stoica Elena',
    'Dumitru Florin',
    'Constantin Maria',
    'Diaconu Radu',
    'Tudor Ioana',
    'Stan Carmen',
    'Neagu Adrian',
    'Matei Laura',
    'Voicu Bogdan',
    'Sava Mihai',
    'Barbu Cosmin',
  ];

  salvareStatus: 'idle' | 'success' | 'error' = 'idle';

  stareCif: string = '';
  showPrintPreview = false;
  showModalConfirmare = false;
  activeExemplar: 1 | 2 = 1;

  formular: FormGroup;

  constructor(
    private fb: FormBuilder,
    private cdr: ChangeDetectorRef,
    private api: ApiService,
    private editState: EditStateService,
    private router: Router,
  ) {
    this.formular = this.fb.group({
      tipDocument: ['Certificat Constatator', Validators.required],
      nrSerie: [0],
      nrCertificat: [0],
      data: [this.formateazaData(new Date())],
      textInceput: [''],
      cif: ['', Validators.required],
      denumireAngajator: ['', Validators.required],
      reprezentantLegal: [''],
      telefon: [''],
      semnatar: ['Ion Popescu', Validators.required],
      inspectorIntocmit: ['', Validators.required],
      activitati: this.fb.array([]),
    });

    effect(() => {
      const nr = this.nrCertificat();
      if (!this.modEdit) {
        this.formular.patchValue({ nrCertificat: nr });
        this.cdr.detectChanges();
      }
    });

    effect(() => {
      const nr = this.nrSerie();
      if (nr > 0 && !this.modEdit) {
        this.formular.patchValue({ nrSerie: nr });
      }
    });

    effect(() => {
      const nume = this.userSesiune()?.nume;
      if (nume && !this.modEdit) {
        this.formular.patchValue({ inspectorIntocmit: nume });
      }
    });

    effect(() => {
      const admin = this.userSesiune()?.rol === 'admin';
      if (admin && !this.modEdit) {
        this.formular.get('nrSerie')?.enable();
        this.formular.get('nrCertificat')?.enable();
        this.formular.get('data')?.enable();
      } else if (!this.modEdit || !admin) {
        this.formular.get('nrSerie')?.disable();
        this.formular.get('nrCertificat')?.disable();
        this.formular.get('data')?.disable();
      }
    });
  }

  newActivitate(): FormGroup {
    return this.fb.group({
      denumireActivitate: ['', Validators.required],
      codCaen: ['', Validators.required],
      adresa: [''],
    });
  }

  get activitati() {
    return this.formular.get('activitati') as FormArray;
  }

  formateazaData(date: Date): string {
    const zi = date.getDate().toString().padStart(2, '0');
    const luna = (date.getMonth() + 1).toString().padStart(2, '0');
    const an = date.getFullYear();
    return `${zi}.${luna}.${an}`;
  }

  adaugaActivitate() {
    this.activitati.push(this.newActivitate());
    this.sugestiiRand.push({ denumire: [], cod: [], adresa: [] });
  }

  stergeActivitate(index: number) {
    this.activitati.removeAt(index);
    this.sugestiiRand.splice(index, 1);
  }

  get mesajSucces(): string {
    return this.modEdit ? 'Certificat actualizat cu succes!' : 'Certificat salvat cu succes!';
  }

  get poateValida(): boolean {
    return this.formular.valid;
  }

  valideaza() {
    if (!this.poateValida) return;

    if (this.modEdit) {
      const date = this.formular.getRawValue();
      this.api
        .actualizeazaCertificat(this.editId!, {
          cif:            date.cif,
          denumire_firma: date.denumireAngajator,
          tip_document:   date.tipDocument,
          continut:       date.textInceput,
          inspector_nume: date.inspectorIntocmit,
          reprezentant_legal: date.reprezentantLegal || '',
          telefon:            date.telefon || '',
          editat_de:      this.userSesiune()?.user || '',
          editat_de_nume: this.userSesiune()?.nume || '',
          activitati: this.activitati.controls.map((row, i) => ({
            nrCrt:    i + 1,
            denumire: row.get('denumireActivitate')?.value || '',
            codCaen:  row.get('codCaen')?.value || '',
            adresa:   row.get('adresa')?.value || '',
          })),
        })
        .then((result) => {
          if (!result.success) throw new Error(result.error || 'Eroare la actualizare');
          this.salvareStatus = 'success';
          this.eroareSalvare = '';
          this.certificatSalvat.emit();
          this.cdr.detectChanges();
          setTimeout(() => {
            this.modEdit = false;
            this.editId = null;
            this.router.navigate(['/istoric']);
            this.cdr.detectChanges();
          }, 2000);
        })
        .catch((err) => {
          this.salvareStatus = 'error';
          this.eroareSalvare = err.message || 'Eroare la actualizare';
          this.cdr.detectChanges();
          setTimeout(() => { this.salvareStatus = 'idle'; this.eroareSalvare = ''; this.cdr.detectChanges(); }, 4000);
        });
      return;
    }

    if (this.warningCertificate.length > 0) {
      this.showModalConfirmare = true;
      this.cdr.detectChanges();
      return;
    }

    const date = this.formular.getRawValue();

    this.api
      .saveCertificateExcel({
        nrCertificat: date.nrCertificat,
        data: date.data,
        cif: date.cif,
        denumireAngajator: date.denumireAngajator,
        numeInspector: this.userSesiune()?.nume || '',
        reprezentant_legal: date.reprezentantLegal || '',
        telefon: date.telefon || '',
      })
      .then((excelResult) => {
        if (!excelResult.success) throw new Error(excelResult.error || 'Eroare salvare Excel');
        return this.api.saveCertificatDb({
          serie: (date.nrSerie ?? '').toString(),
          data_eliberare: date.data,
          cif: date.cif,
          denumire_firma: date.denumireAngajator,
          tip_document: date.tipDocument,
          continut: date.textInceput,
          inspector_username: this.userSesiune()?.user || '',
          inspector_nume: this.userSesiune()?.nume || '',
          reprezentant_legal: date.reprezentantLegal || '',
          telefon: date.telefon || '',
          activitati: this.activitati.controls.map((row, i) => ({
            nrCrt: i + 1,
            denumire: row.get('denumireActivitate')?.value || '',
            codCaen: row.get('codCaen')?.value || '',
            adresa: row.get('adresa')?.value || '',
          })),
        });
      })
      .then(() => {
        this.salvareStatus = 'success';
        this.eroareSalvare = '';
        this.activitati.controls.forEach(row => {
          const adr = row.get('adresa')?.value;
          if (adr && adr.trim().length >= 5) {
            this.api.salveazaAdresaCustom(adr.trim());
          }
        });
        this.formular.patchValue({ cif: '', denumireAngajator: '', reprezentantLegal: '', telefon: '' });
        this.activitati.clear();
        this.sugestiiRand = [];
        this.adaugaActivitate();
        this.stareCif = '';
        this.warningCertificate = [];
        this.certificatSalvat.emit();
        this.cdr.detectChanges();
        setTimeout(() => {
          this.salvareStatus = 'idle';
          this.cdr.detectChanges();
        }, 4000);
      })
      .catch((err) => {
        this.salvareStatus = 'error';
        this.eroareSalvare = err.message || 'Eroare la salvare';
        this.cdr.detectChanges();
        setTimeout(() => {
          this.salvareStatus = 'idle';
          this.eroareSalvare = '';
          this.cdr.detectChanges();
        }, 4000);
      });
  }

  confirmaValidareModal() {
    this.showModalConfirmare = false;
    this.salveazaCuAnulare();
  }

  anuleazaModalConfirmare() {
    this.showModalConfirmare = false;
    this.cdr.detectChanges();
  }

  salveazaCuAnulare() {
    const date = this.formular.getRawValue();
    this.api
      .valideazaSiAnuleaza({
        cif:               date.cif,
        denumireAngajator: date.denumireAngajator,
        nrCertificat:      date.nrCertificat,
        data:              date.data,
        tipDocument:       date.tipDocument,
        continut:          date.textInceput,
        serie:             (date.nrSerie ?? '').toString(),
        inspector_username: this.userSesiune()?.user || '',
        inspector_nome:    this.userSesiune()?.nume || '',
        reprezentant_legal: date.reprezentantLegal || '',
        telefon:            date.telefon || '',
        activitati: this.activitati.controls.map((row, i) => ({
          nrCrt:    i + 1,
          denumire: row.get('denumireActivitate')?.value || '',
          codCaen:  row.get('codCaen')?.value || '',
          adresa:   row.get('adresa')?.value || '',
        })),
        numeInspector: this.userSesiune()?.nume || '',
        semnatar:      date.semnatar,
      })
      .then((result) => {
        if (!result.success) throw new Error(result.error || 'Eroare la salvare');
        this.salvareStatus = 'success';
        this.eroareSalvare = '';
        this.activitati.controls.forEach(row => {
          const adr = row.get('adresa')?.value;
          if (adr && adr.trim().length >= 5) {
            this.api.salveazaAdresaCustom(adr.trim());
          }
        });
        this.formular.patchValue({ cif: '', denumireAngajator: '', reprezentantLegal: '', telefon: '' });
        this.activitati.clear();
        this.sugestiiRand = [];
        this.adaugaActivitate();
        this.stareCif = '';
        this.warningCertificate = [];
        this.certificatSalvat.emit();
        this.cdr.detectChanges();
        setTimeout(() => {
          this.salvareStatus = 'idle';
          this.cdr.detectChanges();
        }, 4000);
      })
      .catch((err) => {
        this.salvareStatus = 'error';
        this.eroareSalvare = err.message || 'Eroare la salvare';
        this.cdr.detectChanges();
        setTimeout(() => {
          this.salvareStatus = 'idle';
          this.eroareSalvare = '';
          this.cdr.detectChanges();
        }, 4000);
      });
  }

  filtreazaCaen(cod: string, index: number) {
    if (!this.sugestiiRand[index]) return;
    if (!cod) {
      this.sugestiiRand[index].cod = [];
      return;
    }
    this.sugestiiRand[index].cod = this.caenList().filter((item) => item.cod.startsWith(cod));
  }

  filtreazaDenumire(denumire: string, index: number) {
    if (!this.sugestiiRand[index]) return;
    if (!denumire) {
      this.sugestiiRand[index].denumire = [];
      return;
    }
    this.sugestiiRand[index].denumire = this.caenList().filter((item) =>
      item.denumire.toLowerCase().includes(denumire.toLocaleLowerCase()),
    );
  }

  filtreazaAdrese(termen: string, index: number) {
    if (!this.sugestiiRand[index]) return;
    if (this.adreseTimeout) clearTimeout(this.adreseTimeout);
    if (!termen || termen.length < 2) {
      this.sugestiiRand[index].adresa = [];
      return;
    }
    this.adreseTimeout = setTimeout(() => {
      this.api.cautaAdrese(termen).then(rezultat => {
        if (!this.sugestiiRand[index]) return;
        this.sugestiiRand[index].adresa = Array.isArray(rezultat) ? rezultat : [];
        this.cdr.detectChanges();
      });
    }, 200);
  }

  selecteazaAdresa(adresa: string, index: number) {
    const row = this.activitati.at(index) as FormGroup;
    row.patchValue({ adresa });
    if (this.sugestiiRand[index]) this.sugestiiRand[index].adresa = [];
    this.cdr.detectChanges();
  }

  selecteazaCaen(item: CaenItem, index: number) {
    const row = this.activitati.at(index) as FormGroup;
    row.patchValue({
      codCaen: item.cod,
      denumireActivitate: item.denumire,
    });
    if (this.sugestiiRand[index]) {
      this.sugestiiRand[index].cod = [];
      this.sugestiiRand[index].denumire = [];
    }
  }

  filtreazaCif(event: Event) {
    const val = (event.target as HTMLInputElement).value.replace(/[^0-9]/g, '');
    this.formular.get('cif')?.setValue(val, { emitEvent: false });
    (event.target as HTMLInputElement).value = val;
    this.onCifInput(val);
  }

  filtreazaReprezentant(event: Event) {
    const val = (event.target as HTMLInputElement).value.replace(/[^A-Za-zĂÂÎȘȚăâîșțŞŢşţ \-]/g, '');
    this.formular.get('reprezentantLegal')?.setValue(val, { emitEvent: false });
    (event.target as HTMLInputElement).value = val;
  }

  filtreazaTelefon(event: Event) {
    const val = (event.target as HTMLInputElement).value.replace(/[^0-9]/g, '');
    this.formular.get('telefon')?.setValue(val, { emitEvent: false });
    (event.target as HTMLInputElement).value = val;
  }

  onCifInput(valoare: string) {
    if (valoare.length >= 3) {
      this.api.cautaAngajatoriByCIF(valoare).then(rezultat => {
        this.cifSuggestii = Array.isArray(rezultat) ? rezultat : [];
        this.cdr.detectChanges();
      });
    } else {
      this.cifSuggestii = [];
    }
  }

  selecteazaAngajatorDinLista(item: { cui: string; angajator: string }) {
    this.formular.get('cif')?.setValue(item.cui);
    this.formular.get('denumireAngajator')?.setValue(item.angajator);
    this.cifSuggestii = [];
    this.cautaAngajator();
    this.cdr.detectChanges();
  }

  cautaAngajator() {
    const cif = this.formular.get('cif')?.value;
    if (!cif) return;

    this.stareCif = '';
    this.warningCertificate = [];

    this.api.getAngajatorByCif(cif).then((result) => {
      if (result.success) {
        this.formular.patchValue({
          denumireAngajator: result.data.denumire,
          reprezentantLegal: result.data.reprezentant_legal || '',
          telefon: result.data.telefon || ''
        });
        this.stareCif = result.data.stare;
      } else {
        this.stareCif = '';
        this.formular.patchValue({ reprezentantLegal: '', telefon: '' });
      }
      this.cdr.detectChanges();
    });

    this.api.getCertificateByCif(cif).then((result) => {
      if (result.success && result.data && result.data.length > 0) {
        this.warningCertificate = result.data;
      } else {
        this.warningCertificate = [];
      }
      this.cdr.detectChanges();
    });
  }

  golesteAngajator() {
    this.formular.patchValue({
      cif: '', denumireAngajator: '', reprezentantLegal: '', telefon: ''
    });
    this.stareCif = '';
    this.warningCertificate = [];
    this.cifSuggestii = [];
    this.cdr.detectChanges();
  }

  getDataEliberarii(): string {
    const dataVal = this.formular.getRawValue().data;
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

  getSemnatarSelectat() {
    const nume = this.formular.getRawValue().semnatar;
    return this.semnatari.find(s => s.nume === nume) ?? this.semnatari[0];
  }

  esteSemnaturaPentru(): boolean {
    return !this.getSemnatarSelectat().estePrincipal;
  }

  getSemnatarRol(): string {
    return this.esteSemnaturaPentru() ? 'p. Inspector Șef' : 'Inspector Șef';
  }

  userLogatEsteSemnatar(): boolean {
    const semnatar = this.getSemnatarSelectat().nume;
    const userLogat = this.formular.getRawValue().inspectorIntocmit;
    const norm = (s: string) => (s || '').toLowerCase()
      .replace(/ă/g,'a').replace(/â/g,'a').replace(/î/g,'i')
      .replace(/ș/g,'s').replace(/ş/g,'s').replace(/ț/g,'t').replace(/ţ/g,'t').trim();
    return norm(semnatar) === norm(userLogat);
  }

  getPrintHtml(exemplar: 1 | 2): string {
    const date = this.formular.getRawValue();
    const activitatiRows = this.activitati.controls
      .map(
        (row, i) => `
      <tr>
        <td style="text-align:center;border:1px solid black;padding:6px">${i + 1}.</td>
        <td style="border:1px solid black;padding:6px">${row.get('denumireActivitate')?.value}</td>
        <td style="text-align:center;border:1px solid black;padding:6px">${row.get('codCaen')?.value}</td>
        <td style="border:1px solid black;padding:6px">${row.get('adresa')?.value}</td>
      </tr>
    `,
      )
      .join('');

    const semnatarSel = this.getSemnatarSelectat();
    const pentru = this.esteSemnaturaPentru();

    let semnaturaHtml: string;
    if (exemplar === 1) {
      semnaturaHtml = `
      <div style="margin-top:40px;text-align:center">
        <div style="margin-bottom:32px">
          <p style="margin:2px 0">${this.getSemnatarRol()}</p>
          <p style="margin:2px 0">${semnatarSel.nume}</p>
          ${pentru ? `<p style="margin:2px 0">${semnatarSel.rolReal}</p>` : ''}
        </div>
      </div>
    `;
    } else {
      const blocPrincipal = pentru
        ? `
        <div style="margin-bottom:32px">
          <p style="margin:2px 0">p. Inspector Șef</p>
          <p style="margin:2px 0">${semnatarSel.nume}</p>
          <p style="margin:2px 0">${semnatarSel.rolReal}</p>
        </div>
      `
        : `
        <div style="margin-bottom:32px">
          <p style="margin:2px 0">Inspector Șef</p>
          <p style="margin:2px 0">Ion Popescu</p>
        </div>
        <div style="margin-bottom:32px">
          <p style="margin:2px 0">Inspector Șef Adjunct</p>
          <p style="margin:2px 0">Vasile Ionescu</p>
        </div>
      `;
      const blocInspector = this.userLogatEsteSemnatar()
        ? ''
        : `
        <div style="margin-bottom:32px">
          <p style="margin:2px 0">Inspector de Muncă</p>
          <p style="margin:2px 0">${date.inspectorIntocmit}</p>
        </div>
      `;
      semnaturaHtml = `
      <div style="margin-top:40px;text-align:center">
        ${blocPrincipal}
        ${blocInspector}
      </div>
    `;
    }

    return `
      <div style="position:relative">
        <div style="position:absolute;top:0;right:0;font-size:9pt;text-align:center">
          Seria BH nr. ${date.nrCertificat}
        </div>
        <div style="text-align:center;margin-bottom:20px">
          <p style="margin:2px 0;font-weight:bold;text-transform:uppercase">ROMÂNIA</p>
          <p style="margin:2px 0;font-weight:bold;text-transform:uppercase">MINISTERUL MUNCII, FAMILIEI, TINERETULUI ȘI SOLIDARITĂȚII SOCIALE</p>
          <p style="margin:2px 0;font-size:9pt;text-transform:uppercase">INSPECȚIA MUNCII</p>
        </div>
        <h2 style="text-align:center;font-size:13pt;font-weight:bold;text-transform:uppercase;text-decoration:underline;margin:20px 0">
          ${date.tipDocument.toUpperCase()} NR. ${date.nrCertificat}/${date.data}
        </h2>
        <p style="text-align:justify;line-height:1.5;margin-bottom:12px">${date.textInceput}</p>
        <p style="text-align:justify;line-height:1.5;margin-bottom:8px">
          Persoana juridică: <strong>${date.denumireAngajator.toUpperCase()}</strong>
          cu sediul: ${this.activitati.at(0)?.get('adresa')?.value || ''}.
        </p>
        <p style="text-align:justify;line-height:1.5;margin-bottom:8px">
          Prezentul certificat constatator atestă că s-a înregistrat declarația pe propria răspundere
          conform căreia: <strong>${date.denumireAngajator.toUpperCase()}</strong>
          îndeplinește condițiile de funcționare specifice securității și sănătății în muncă
          pentru activitatea/activitățile declarate:
        </p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0 24px;font-size:10pt">
          <thead>
            <tr>
              <th style="border:1px solid black;padding:6px;background:#e8e8e8;text-align:center;width:45px">Nr.<br>crt.</th>
              <th style="border:1px solid black;padding:6px;background:#e8e8e8;text-align:center">Denumirea activității</th>
              <th style="border:1px solid black;padding:6px;background:#e8e8e8;text-align:center;width:55px">Cod<br>CAEN</th>
              <th style="border:1px solid black;padding:6px;background:#e8e8e8;text-align:center">Adresa la care se desfășoară activitatea</th>
            </tr>
          </thead>
          <tbody>${activitatiRows}</tbody>
        </table>
        ${semnaturaHtml}
        <div style="font-size:10pt;margin-top:20px">
          <p style="margin:2px 0">Data eliberării</p>
          <p style="margin:2px 0">${this.getDataEliberarii()}</p>
        </div>
      </div>
    `;
  }

  private buildPrintDocument(bodyContent: string): string {
    return `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8">
  <title>Certificat Constatator</title>
  <style>
    @page { margin: 15mm 20mm; size: A4; }
    body { margin: 0; padding: 0; font-family: 'Times New Roman', Times, serif; font-size: 12pt; color: black; }
  </style>
</head>
<body>${bodyContent}</body>
</html>`;
  }

  private execPrint(htmlContent: string): Promise<void> {
    const w = window.open('', '_blank');
    if (w) {
      w.document.write(this.buildPrintDocument(htmlContent));
      w.document.close();
      w.focus();
      w.print();
    }
    return Promise.resolve();
  }

  tiparesteCurent() {
    this.execPrint(this.getPrintHtml(this.activeExemplar));
  }

  tiparasteAmbele() {
    const combinat =
      this.getPrintHtml(1) +
      '<div style="page-break-after:always;"></div>' +
      this.getPrintHtml(2);
    this.execPrint(combinat);
  }
}
