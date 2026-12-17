import { TPipe } from '../../../core/i18n/t.pipe';
import { tr } from '../../../core/i18n/i18n.service';
import { Component, inject, signal, AfterViewInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators, AbstractControl } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { fluentErrorCircle, fluentArrowRight, fluentEye, fluentEyeOff } from '@ng-icons/fluent-ui';
import { RegisterService } from '../../../core/services/auth/register/register-service';
import { LoginService } from '../../../core/services/auth/login/login-service';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { environment } from '../../../../env/environment';
import { OtherLoginService } from '../../../core/services/auth/login/login-service';

function passwordMatchValidator(control: AbstractControl) {
  const password = control.get('password');
  const confirmPassword = control.get('confirmPassword');
  if (!password || !confirmPassword) return null;
  return password.value === confirmPassword.value ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-register',
  imports: [TPipe, ReactiveFormsModule, RouterLink, ToastModule, NgIcon],
  providers: [
    MessageService,
    provideIcons({ fluentErrorCircle, fluentArrowRight, fluentEye, fluentEyeOff }),
  ],
  templateUrl: './register.html',
  styleUrl: './register.scss',
})
export class RegisterPage implements AfterViewInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private registerService = inject(RegisterService);
  private loginService = inject(LoginService);
  private messageService = inject(MessageService);
  private gsi = inject(OtherLoginService);

  loading = signal(false);
  googleLoading = signal(false);
  googleBlocked = signal(false);
  errorMessage = signal<string | null>(null);
  showPassword = signal(false);
  showConfirmPassword = signal(false);

  form = this.fb.group(
    {
      fullName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(150)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
      acceptTerms: [false, Validators.requiredTrue],
    },
    { validators: passwordMatchValidator },
  );

  get fullNameCtrl() {
    return this.form.controls.fullName;
  }
  get emailCtrl() {
    return this.form.controls.email;
  }
  get passwordCtrl() {
    return this.form.controls.password;
  }
  get confirmPasswordCtrl() {
    return this.form.controls.confirmPassword;
  }
  get acceptTermsCtrl() {
    return this.form.controls.acceptTerms;
  }

  ngAfterViewInit() {
    this.gsi.init((idToken) => this.handleGoogleCredential(idToken));
  }

  private handleGoogleCredential(idToken: string) {
    this.googleLoading.set(false);
    this.loading.set(true);
    this.errorMessage.set(null);
    this.loginService.loginWithGoogle({ idToken }).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/']);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.message ?? tr('Google sign-in failed. Please try again.'));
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

    const { fullName, email, password, acceptTerms } = this.form.value;

    this.registerService
      .register({
        fullName: fullName!,
        email: email!,
        password: password!,
        acceptTerms: acceptTerms!,
      })
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          this.messageService.add({
            severity: 'success',
            summary: tr('Registration Successful'),
            detail: res.message,
            life: 3000,
          });
          setTimeout(() => this.router.navigate(['/login']), 3000);
        },
        error: (err) => {
          this.loading.set(false);
          this.errorMessage.set(err?.error?.message ?? tr('Registration failed. Please try again.'));
        },
      });
  }

  registerWithGoogle() {
    if (!environment.OAUTH_GOOGLE_CLIENT_ID) {
      this.errorMessage.set(
        tr('Google Sign-In belum dikonfigurasi. Isi GOOGLE_CLIENT_ID di environment.'),
      );
      return;
    }
    this.googleLoading.set(true);
    this.googleBlocked.set(false);
    // Safety net: never leave the spinner on if Google stays silent.
    const timer = setTimeout(() => this.googleLoading.set(false), 8000);
    this.gsi.prompt(() => {
      clearTimeout(timer);
      this.googleLoading.set(false);
      this.googleBlocked.set(true);
      setTimeout(() => this.gsi.renderButton('google-btn'));
    }, () => {
      clearTimeout(timer);
      this.googleLoading.set(false);
    });
  }
}
