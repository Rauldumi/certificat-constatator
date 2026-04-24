import { Component, output, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

export interface UserSession {
  email: string;
  nume: string;
  rol: 'admin' | 'inspector';
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login {
  loginSuccess = output<UserSession>();
  eroare: string = '';

  formular: FormGroup;

  constructor(private fb: FormBuilder, private cdr: ChangeDetectorRef) {
    this.formular = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      parola: ['', Validators.required]
    });
  }

  submit() {
    if (!this.formular.valid) return;
    const { email, parola } = this.formular.value;

    window.electron.invoke('login', { email, parola })
      .then(result => {
        if (result.success) {
          this.loginSuccess.emit(result.data);
        } else {
          this.eroare = result.error;
        }
        this.cdr.detectChanges();
      });
  }
}