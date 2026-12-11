import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, NavigationEnd } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matAddCircleOutline, matWorkOutline } from '@ng-icons/material-symbols/outline';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs';
import { createMenuOpen } from '../../reusables/create-menu/create-menu';
import { TPipe } from '../../../core/i18n/t.pipe';
import { AuthService } from '../../../core/services/auth/login/login-service';

@Component({
  selector: 'app-main-topbar',
  imports: [RouterLink, RouterLinkActive, NgIcon, TPipe],
  providers: [provideIcons({ matAddCircleOutline, matWorkOutline })],
  templateUrl: './main-topbar.html',
  styleUrl: './main-topbar.scss',
})
export class MainTopbar {
  createPost() {
    createMenuOpen.set(true);
  }

  private router = inject(Router);
  private user = inject(AuthService).currentUser;

  username = computed(() => this.user()?.username ?? '');

  initials = computed(() =>
    (this.user()?.fullName ?? '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join(''),
  );

  isChat = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => (e as NavigationEnd).urlAfterRedirects.startsWith('/chat')),
      startWith(this.router.url.startsWith('/chat')),
    ),
    { initialValue: this.router.url.startsWith('/chat') },
  );
}
