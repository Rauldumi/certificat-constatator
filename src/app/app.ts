import { Component, OnInit, NgZone,  ChangeDetectorRef } from '@angular/core';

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
  template: `
    <div style="padding: 40px; font-family: Arial, sans-serif;">
      <h1>Certificat Constatator</h1>
      <hr>

      <h3>Test conexiune Electron:</h3>
      <p>Ping: <strong>{{ pingResult }}</strong></p>

      <h3>Test citire Excel:</h3>
      <p>Ultimul nr. certificat: <strong>{{ lastNumber }}</strong></p>
      <p>Următorul nr. certificat: <strong>{{ nextNumber }}</strong></p>

      @if (error) {
        <p style="color: red;">Eroare: {{ error }}</p>
      }
    </div>
  `
})
export class App implements OnInit {
  pingResult = 'se încarcă...';
  lastNumber = '—';
  nextNumber = '—';
  error = '';

  constructor(private zone: NgZone, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    // console.log('[angular] window.electron:', !!window.electron)
  if (!window.electron) {
    this.error = 'window.electron nu există — preload.js nu s-a încărcat';
    this.pingResult = 'EROARE';
    return;
  }

  window.electron.invoke('ping')
    .then(result => {
      // console.log('[angular] ping .then() apelat, result:', result);
      this.pingResult = result;
      this.cdr.detectChanges();
    })
    .catch(err => {
      // console.log('[angular] ping .catch() apelat, err:', err);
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
}
}