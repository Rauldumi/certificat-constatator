import { Component, output, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService } from '../../services/api.service';

export interface UserSession {
  user: string;
  nume: string;
  rol: 'admin' | 'inspector';
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  loginSuccess = output<UserSession>();
  eroare: string = '';

  formular: FormGroup;

  constructor(
    private fb: FormBuilder,
    private cdr: ChangeDetectorRef,
    private api: ApiService,
  ) {
    this.formular = this.fb.group({
      user: ['', Validators.required],
      parola: ['', Validators.required],
    });
  }

  submit() {
    if (!this.formular.valid) return;
    const { user, parola } = this.formular.value;

    this.api.login(user, parola).then((result) => {
      if (result.success) {
        this.loginSuccess.emit(result.data);
      } else {
        this.eroare = result.error ?? 'Eroare la autentificare';
      }
      this.cdr.detectChanges();
    });
  }
}
