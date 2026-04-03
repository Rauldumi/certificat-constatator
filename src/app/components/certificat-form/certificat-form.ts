import { Component, input, OnInit, effect, ChangeDetectorRef } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CaenItem } from '../../models/caen-item';
import { UpperCasePipe } from '@angular/common';

@Component({
  selector: 'app-certificat-form',
  imports: [ReactiveFormsModule, UpperCasePipe],
  templateUrl: './certificat-form.html',
  styleUrl: './certificat-form.css',
})
export class CertificatForm implements OnInit{

  nrCertificat = input<number>(0);
  nrSerie = input<number>(0);
  caenList = input<CaenItem[]>([]);
  window = window;

  ngOnInit() {
    this.adaugaActivitate();
    this.formular.patchValue({
      nrCertificat: this.nrCertificat()
    });
  }

  caenFiltratcod: CaenItem[] =[];
  caenFiltratDenumire: CaenItem[] =[];
  warningCertificate: {
    nrInregistrare: any, 
    denumire: string, 
    stare: string}[] = [];

  tipuriDocumente = [
    'Certificat Constatator',
    'Autorizație de Funcționare',
  ]

  semnatari = [
    {rol: 'Inspector Șef', nume: 'Popescu Ion'},
    {rol: 'Inspector Adjunct Șef' , nume: 'Ionescu Vasile'}
  ]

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
  ]

  salvareStatus: 'idle' | 'success' | 'error' = 'idle';

  stareCif: string = '';
  showPrintPreview = false;

  formular: FormGroup;

  constructor(private fb: FormBuilder, private cdr: ChangeDetectorRef) {
    this.formular = this.fb.group({
      tipDocument: ['Certificat Constatator', Validators.required],
      nrSerie: [{value: 0, disabled: true}],
      nrCertificat: [{value: 0, disabled: true}],
      data: [this.formateazaData(new Date())],
      textInceput: ['emis în temeiul art. 13 lit. c) din lege și art. 6 alin. (2) lit. B) pct. d din Legea pentru înființarea și organizarea Inspecției Muncii nr. 108/1999, republicată, eliberat în baza declarațiilor pe propria răspundere, înregistrate sub nr.'],
      cif: ['', Validators.required],
      denumireAngajator: ['', Validators.required],
      semnatar:['Popescu Ion', Validators.required],
      inspectorIntocmit: ['', Validators.required],
      activitati: this.fb.array([]),
    });
        effect(() => {
          this.caenList();
          this.caenFiltratcod = [];
    });

        effect(() => {
          const nr = this.nrCertificat();
          if(nr > 0) {
            this.formular.patchValue({ nrCertificat: nr});
          }
        });

        effect(() => {
          const nr = this.nrSerie();
          if(nr > 0) {
            this.formular.patchValue({ nrSerie: nr});
          }
        });
  }

  newActivitate(): FormGroup {
    return this.fb.group({
      denumireActivitate: ['', Validators.required],
      codCaen: ['', Validators.required],
      adresa: ['']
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
  }

  stergeActivitate(index: number) {
    this.activitati.removeAt(index);
  }
  
  get poateValida(): boolean {
    return this.formular.valid && this.warningCertificate.length === 0;
  }
  
  valideaza() {
    if(!this.poateValida) return;

    const date = this.formular.getRawValue();

    window.electron.invoke('save-certificate', {
      nrCertificat: date.nrCertificat,
      data: date.data,
      cif: date.cif,
      denumireAngajator: date.denumireAngajator
    }).then(result => {
      if (result.success) {
        this.salvareStatus = 'success';
      } else {
        this.salvareStatus = 'error';
      }
      this.cdr.detectChanges();
    })
  }

  filtreazaCaen(cod: string) {
    if(!cod) {this.caenFiltratcod = []; return; }
    this.caenFiltratcod = this.caenList().filter(
      item => item.cod.startsWith(cod)
    );
}

  filtreazaDenumire(denumire: string) {
    if(!denumire) {this.caenFiltratDenumire = []; return;}
    this.caenFiltratDenumire = this.caenList().filter(
      item => item.denumire.toLowerCase().includes(denumire.toLocaleLowerCase())
    );
  }

  selecteazaCaen(item: CaenItem, index: number) {
    const row = this.activitati.at(index) as FormGroup;
    row.patchValue({
      codCaen: item.cod,
      denumireActivitate: item.denumire
    });
    this.caenFiltratcod = [];
    this.caenFiltratDenumire = [];
  }

  cautaAngajator() {
    const cif = this.formular.get('cif')?.value;
    if(!cif) return;

    this.stareCif = '';
    this.warningCertificate = [];

    window.electron.invoke('get-angajator-by-cif', cif)
      .then(result => {
        if(result.success) {
          this.formular.patchValue({
            denumireAngajator: result.data.denumire
          });
          this.stareCif = result.data.stare;
        } else {
          this.stareCif = '';
        }
        this.cdr.detectChanges();
      });

      window.electron.invoke('get-certificate-by-cif', cif)
      .then(result => {
        if(result.success && result.data.length > 0) {
          this.warningCertificate = result.data;
        } else {
          this.warningCertificate = [];
        }
        this.cdr.detectChanges();
      })
  }

  getDataEliberarii(): string {
  const dataVal = this.formular.getRawValue().data;
  if (!dataVal || typeof dataVal !== 'string') return '';
  
  const parts = dataVal.split('.');
  if (parts.length !== 3) return dataVal;
  
  const luni = ['ianuarie','februarie','martie','aprilie','mai','iunie',
                 'iulie','august','septembrie','octombrie','noiembrie','decembrie'];
  const zi = parseInt(parts[0]);
  const lunaIndex = parseInt(parts[1].toUpperCase()) - 1;
  const an = parts[2];
  return `Ziua ${zi} luna ${luni[lunaIndex]} anul ${an}`;
}

  getSemnatarRol(): string {
    const s = this.semnatari.find(x => x.nume === this.formular.get('semnatar')?.value);
    return s ? s.rol : '';
  }
}
