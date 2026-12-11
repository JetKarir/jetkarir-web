import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { ChatService } from '../../../core/services/main/chat/chat.service';
import { NotificationService } from '../../../core/services/main/notification/notification.service';
import { NAV_ICONS, NAV_ITEMS } from '../nav-items';

@Component({
  selector: 'app-main-botbar',
  imports: [RouterLink, RouterLinkActive, NgIcon, TPipe],
  providers: [provideIcons(NAV_ICONS)],
  templateUrl: './main-botbar.html',
  styleUrl: './main-botbar.scss',
})
export class MainBotbar {
  private unreadChats = inject(ChatService).unread;
  private unreadNotifications = inject(NotificationService).unread;

  navItems = NAV_ITEMS;

  badge(route: string) {
    const n = route === '/chat' ? this.unreadChats() : route === '/notif' ? this.unreadNotifications() : 0;
    return n > 9 ? '9+' : n || null;
  }
}
