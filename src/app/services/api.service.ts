import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private async get<T>(path: string): Promise<T> {
    const res = await fetch(`/api${path}`);
    return res.json();
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`/api${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return res.json();
  }

  private async patch<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`/api${path}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return res.json();
  }

  private async put<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`/api${path}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return res.json();
  }

  ping() {
    return this.get<{ status: string; message: string }>('/health');
  }

  getCaenList() {
    return this.get<{ success: boolean; data: any[] }>('/caen');
  }

  getNextCertNumber() {
    return this.get<{ success: boolean; lastNumber: number; nextNumber: number; error?: string }>('/certificate/next-number');
  }

  login(user: string, parola: string) {
    return this.post<{ success: boolean; data?: any; error?: string }>('/auth/login', { user, parola });
  }

  cautaAngajatoriByCIF(termen: string) {
    return this.get<{ cui: string; angajator: string }[]>(
      `/angajatori/search-cif?q=${encodeURIComponent(termen)}`
    );
  }

  getAngajatorByCif(cif: string) {
    return this.get<{ success: boolean; data?: any; error?: string }>(`/angajatori/cui/${encodeURIComponent(cif)}`);
  }

  getCertificateByCif(cif: string) {
    return this.get<{ success: boolean; data?: any[] }>(`/certificate/excel/${encodeURIComponent(cif)}`);
  }

  saveCertificateExcel(data: any) {
    return this.post<{ success: boolean; nrCertificat?: number; error?: string }>('/certificate/excel-save', data);
  }

  valideazaSiAnuleaza(data: any) {
    return this.post<{ success: boolean; nrCertificat?: number; error?: string }>('/certificate/valideaza', data);
  }

  saveCertificatDb(data: any) {
    return this.post<{ success: boolean; nrCertificat?: number; error?: string }>('/certificate', data);
  }

  printContent(htmlContent: string) {
    return this.post<{ success: boolean; html: string }>('/print-content', { htmlContent });
  }

  getIstoric(username: string, isAdmin: boolean) {
    return this.post<any[]>('/istoric', { username, isAdmin });
  }

  cautaCertificate(termen: string) {
    return this.get<any[]>(`/certificate/search?q=${encodeURIComponent(termen)}`);
  }

  getJurnal() {
    return this.get<any[]>('/jurnal');
  }

  cautaJurnal(termen: string) {
    return this.get<any[]>(`/jurnal/search?q=${encodeURIComponent(termen)}`);
  }

  getCertificatById(id: number) {
    return this.get<any>(`/certificate/${id}`);
  }

  actualizeazaCertificat(id: number, data: any) {
    return this.put<{ success: boolean; error?: string }>(`/certificate/${id}`, data);
  }

  anuleazaCertificat(id: number, username: string, userNume: string, nrCertificatAnulat?: string) {
    return this.patch<{ success: boolean; error?: string }>(
      `/certificate/${id}/anuleaza`,
      { username, user_nume: userNume, nrCertificatAnulat }
    );
  }

  marcheazaPreluat(id: number, dataPreluare: string, userNume: string) {
    return this.patch<{ success: boolean; data_preluare?: string; error?: string }>(
      `/certificate/${id}/preluat`,
      { dataPreluare, user_nume: userNume }
    );
  }

  cautaAdrese(termen: string) {
    return this.get<{ nume: string; tip: string }[]>(
      `/adrese/search?q=${encodeURIComponent(termen)}`
    );
  }

  salveazaAdresaCustom(adresa: string) {
    return this.post<{ success: boolean }>('/adrese/custom', { adresa });
  }

  acquireSession(username: string, nume: string) {
    return this.post<{ success: boolean; ocupatDe?: string }>('/session/acquire', { username, nume });
  }

  pingSession(username: string) {
    return this.post<{ success: boolean }>('/session/ping', { username });
  }

  releaseSession(username: string) {
    return this.post<{ success: boolean }>('/session/release', { username });
  }
}
