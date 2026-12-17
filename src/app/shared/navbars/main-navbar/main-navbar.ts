import { NAV_ITEMS } from '../nav-items';
import { tourOpen } from '../../reusables/product-tour/product-tour';
import { createMenuOpen } from '../../reusables/create-menu/create-menu';
import { TPipe } from '../../../core/i18n/t.pipe';
import { LanguageSwitcher } from '../../reusables/language-switcher/language-switcher';
import { Component, inject, computed, ViewChild, ElementRef, OnInit, OnDestroy } from '@angular/core';
import { ChatService } from '../../../core/services/main/chat/chat.service';
import { NotificationService } from '../../../core/services/main/notification/notification.service';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matHomeOutline, matWorkOutline, matNotificationsOutline, matBookmarkOutline, matChatOutline, matSettingsOutline, matAddCircleOutline, matMoreHorizOutline, matExploreOutline, matCorporateFareOutline, matStarOutline, matLogoutOutline, matPublicOutline, matPersonOutline, matHelpOutline } from '@ng-icons/material-symbols/outline';
import { ProfileService } from '../../../core/services/main/profile/profile.service';
import { AuthService } from '../../../core/services/auth/login/login-service';
import { AvatarModule } from 'primeng/avatar';
import { Popover, PopoverModule } from 'primeng/popover';
import { SkeletonModule } from 'primeng/skeleton';

@Component({
  selector: 'app-main-navbar',
  imports: [TPipe, LanguageSwitcher, RouterLink, RouterLinkActive, NgIcon, AvatarModule, PopoverModule, SkeletonModule],
  providers: [
    provideIcons({ matHomeOutline, matWorkOutline, matNotificationsOutline, matBookmarkOutline, matChatOutline, matSettingsOutline, matAddCircleOutline, matMoreHorizOutline, matExploreOutline, matCorporateFareOutline, matStarOutline, matLogoutOutline, matPublicOutline, matPersonOutline, matHelpOutline }),
  ],
  templateUrl: './main-navbar.html',
  styleUrl: './main-navbar.scss',
})
export class MainNavbar implements OnInit, OnDestroy {
  private chat = inject(ChatService);
  unreadChats = this.chat.unread;
  private notifications = inject(NotificationService);
  unread = this.notifications.unread;

  ngOnInit() {
    this.notifications.start();
    this.chat.start();
  }

  // the sidebar goes away on sign-out: close the live stream and forget the chats
  ngOnDestroy() {
    this.chat.stop();
  }

  authService = inject(AuthService);
  private router = inject(Router);
  private profileService = inject(ProfileService);
  avatarUrl = this.profileService.myAvatarUrl;

  constructor() {
    if (this.authService.currentUser()) this.profileService.getMine().subscribe({ error: () => undefined });
  }

  startTour(popover: { hide: () => void }) {
    popover.hide();
    tourOpen.set(true);
  }

  goToProfile(popover: { hide: () => void }) {
    popover.hide();
    this.router.navigate(['/@' + this.user()?.username]);
  }

  @ViewChild('op') op!: Popover;
  @ViewChild('moreBtn') moreBtn!: ElementRef<HTMLButtonElement>;

  user = this.authService.currentUser;
  loadingUser = this.authService.loadingUser;

  userInitials = computed(() => {
    const name = this.user()?.fullName ?? '';
    return name
      .split(' ')
      .map((w) => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  });

  userHandle = computed(() => {
    const username = this.user()?.username ?? '';
    return '@' + username;
  });

  navItems = NAV_ITEMS;

  createPost() {
    createMenuOpen.set(true);
  }

  onPopoverShow() {
    requestAnimationFrame(() => {
      const container = (this.op as any).container as HTMLElement | undefined;
      if (!container || !this.moreBtn?.nativeElement) return;
      const btnRect = this.moreBtn.nativeElement.getBoundingClientRect();
      const popoverWidth = container.offsetWidth;
      // arrow right: 1.2rem from popover right → center at (popoverWidth - 19.2px)
      const arrowRightPx = 1.2 * 16;
      const newLeft = btnRect.left + btnRect.width / 2 - popoverWidth + arrowRightPx;
      // PrimeNG uses insetInlineStart, not left — must override same property
      container.style.insetInlineStart = `${Math.max(0, newLeft)}px`;
    });
  }

  logout() {
    this.authService.logout('/');
  }
}
