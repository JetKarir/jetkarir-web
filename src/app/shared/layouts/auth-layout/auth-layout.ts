import { LanguageSwitcher } from '../../reusables/language-switcher/language-switcher';
import { TPipe } from '../../../core/i18n/t.pipe';
import { Component, inject } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs';
import { AuthFooterComponent } from '../../reusables/auth-footer/auth-footer';

@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, RouterLink, AuthFooterComponent, LanguageSwitcher, TPipe],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
})
export class AuthLayout {
  private router = inject(Router);

  /** The login page uses the newer full-page design; other auth pages keep the classic card. */
  readonly isLogin = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      startWith(null),
      map(() => /^\/(login|register|auth\/(forgot|reset)-password)(\/|\?|#|$)/.test(this.router.url)),
    ),
    { initialValue: false },
  );
}
