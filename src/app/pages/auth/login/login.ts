import { TPipe } from '../../../core/i18n/t.pipe';
import { tr } from '../../../core/i18n/i18n.service';
import { Component, inject, signal, AfterViewInit } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  fluentErrorCircle,
  fluentArrowRight,
  fluentEye,
  fluentEyeOff,
} from '@ng-icons/fluent-ui';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LoginService } from '../../../core/services/auth/login/login-service';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { environment } from '../../../../env/environment';
import { OtherLoginService } from '../../../core/services/auth/login/login-service';

@Component({
  selector: 'app-login',
  imports: [TPipe, ReactiveFormsModule, RouterLink, ToastModule, NgIcon],
  providers: [
    MessageService,
    provideIcons({
      fluentErrorCircle,
      fluentArrowRight,
      fluentEye,
      fluentEyeOff,
    }),
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class LoginPage implements AfterViewInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private loginService = inject(LoginService);
  private gsi = inject(OtherLoginService);

  loading = signal(false);
  errorMessage = signal<string | null>(null);
  alterErrorMessage = signal<string | null>(null);
  showPassword = signal(false);
  /** Set after a right password on an account with two-step verification. */
  twoFactorToken = signal<string | null>(null);
  code = signal('');

  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  get emailCtrl() {
    return this.form.controls.email;
  }
  get passwordCtrl() {
    return this.form.controls.password;
  }

  ngAfterViewInit() {
    this.gsi.init((idToken) => this.handleGoogleCredential(idToken));
  }

  private handleGoogleCredential(idToken: string) {
    this.loading.set(true);
    this.alterErrorMessage.set(null);
    this.loginService.loginWithGoogle({ idToken }).subscribe({
      next: () => {
        this.router.navigate(['/home']);
      },
      error: (err) => {
        this.loading.set(false);
        this.alterErrorMessage.set(err?.error?.message ?? tr('Google sign-in failed. Please try again.'));
      },
    });
  }

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    const { email, password } = this.form.value;

    this.loginService.login({ email: email!, password: password! }).subscribe({
      next: (res) => {
        if (res.data.twoFactorRequired) {
          this.loading.set(false);
          this.twoFactorToken.set(res.data.twoFactorToken ?? null);
          return;
        }
        this.router.navigate(['/home']);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(
          err?.error?.message ?? tr('Login failed. Please check your email and password.'),
        );
      },
    });
  }

  submitCode() {
    const token = this.twoFactorToken();
    if (!token || !this.code().trim()) return;
    this.loading.set(true);
    this.errorMessage.set(null);
    this.loginService.loginTwoFactor({ twoFactorToken: token, code: this.code().trim() }).subscribe({
      next: () => this.router.navigate(['/home']),
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.message ?? tr('That code is not valid.'));
        // An expired challenge cannot be retried: back to the password step.
        if (err?.status === 401) this.cancelCode();
      },
    });
  }

  cancelCode() {
    this.twoFactorToken.set(null);
    this.code.set('');
  }

  loginWithGoogle() {
    if (!environment.OAUTH_GOOGLE_CLIENT_ID) {
      this.alterErrorMessage.set(tr('Google Sign-In belum dikonfigurasi. Isi GOOGLE_CLIENT_ID di environment.'));
      return;
    }
    this.gsi.prompt();
  }
}
