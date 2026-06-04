import { Injectable } from '@angular/core';

export interface CertificatComplet {
  id: number;
  nr_certificat: number;
  serie: string | null;
  data_eliberare: string | null;
  cif: string;
  denumire_firma: string | null;
  reprezentant_legal?: string | null;
  telefon?: string | null;
  tip_document: string | null;
  continut: string | null;
  inspector_username: string | null;
  inspector_nume: string | null;
  status: string;
  editat_de: string | null;
  editat_la: string | null;
  activitati: { id: number; nr_crt: number; denumire: string; cod_caen: string; adresa: string | null }[];
}

@Injectable({ providedIn: 'root' })
export class EditStateService {
  editData: CertificatComplet | null = null;
}
