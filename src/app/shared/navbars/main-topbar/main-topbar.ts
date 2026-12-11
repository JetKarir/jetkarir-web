import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matAddCircleOutline, matWorkOutline } from '@ng-icons/material-symbols/outline';
import { ProfileService } from '../../../core/services/main/profile/profile.service';
import { createMenuOpen } from '../../reusables/create-menu/create-menu';
import { TPipe } from '../../../core/i18n/t.pipe';
import { AuthService } from '../../../core/services/auth/login/login-service';

@Component({
  selector: 'app-main-topbar',
  imports: [RouterLink, NgIcon, TPipe],
  providers: [provideIcons({ matAddCircleOutline, matWorkOutline })],
  templateUrl: './main-topbar.html',
  styleUrl: './main-topbar.scss',
})
export class MainTopbar {
  createPost() {
    createMenuOpen.set(true);
  }

  private user = inject(AuthService).currentUser;

  private profiles = inject(ProfileService);
  avatarUrl = this.profiles.myAvatarUrl;

  username = computed(() => this.user()?.username ?? '');

  initials = computed(() =>
    (this.user()?.fullName ?? '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join(''),
  );

}
