import { Component, OnInit, NgZone,  ChangeDetectorRef } from '@angular/core';
import { CertificatForm } from './components/certificat-form/certificat-form';
import { CaenItem } from './models/caen-item';

declare global {
  interface Window {
    electron: {
      invoke: (channel: string, ...args: any[]) => Promise<any>;
    };
  }
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CertificatForm],
  templateUrl: "./app.html"
})
export class App implements OnInit {
  pingResult = 'se încarcă...';
  lastNumber = '—';
  nextNumber = '—';
  error = '';
  caenList: CaenItem[] = [];

  constructor(private zone: NgZone, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
  if (!window.electron) {
    this.error = 'window.electron nu există — preload.js nu s-a încărcat';
    this.pingResult = 'EROARE';
    return;
  }

  window.electron.invoke('ping')
    .then(result => {
      this.pingResult = result;
      this.cdr.detectChanges();
    })
    .catch(err => {
      this.pingResult = 'EROARE: ' + err.message;
      this.cdr.detectChanges();
    });

  window.electron.invoke('get-next-cert-number')
    .then(result => {
        if (result.success) {
          this.lastNumber = result.lastNumber.toString();
          this.nextNumber = result.nextNumber.toString();
        } else {
          this.error = result.error;
        }
        this.cdr.detectChanges();
    })
    .catch(err => {
      this.error = err.message;
      this.cdr.detectChanges();
    });

    window.electron.invoke('get-caen-list')
    .then(result => {
      if(result.success) {
        this.caenList = result.data;
      }
      this.cdr.detectChanges();
    })
}
}