import { Component, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({
  selector: 'app-certificat-form',
  imports: [ReactiveFormsModule],
  templateUrl: './certificat-form.html',
  styleUrl: './certificat-form.css',
})
export class CertificatForm implements OnInit{

  ngOnInit() {
    this.adaugaActivitate();
  }

  formular: FormGroup;

  constructor(private fb: FormBuilder) {
    this.formular = this.fb.group({
      nrSerie: [{value: 0, disabled: true}],
      nrCertificat: [{value: 0, disabled: true}],
      data: [{value: new Date(), disabled: true}],
      cif: ['', Validators.required],
      denumireAngajator: ['', Validators.required],

      activitati: this.fb.array([])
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

  adaugaActivitate() {
    this.activitati.push(this.newActivitate());
  }

  stergeActivitate(index: number) {
    this.activitati.removeAt(index);
  }
}
