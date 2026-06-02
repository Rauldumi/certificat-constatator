import { Routes } from '@angular/router';
import { CertificatForm } from './components/certificat-form/certificat-form';
import { Istoric } from './components/istoric/istoric';
import { Jurnal } from './components/jurnal/jurnal';

export const routes: Routes = [
  { path: '', component: CertificatForm },
  { path: 'istoric', component: Istoric },
  { path: 'jurnal', component: Jurnal },
  { path: '**', redirectTo: '' },
];
