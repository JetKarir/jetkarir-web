import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../../core/i18n/t.pipe';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { LanguageSwitcher } from '../../reusables/language-switcher/language-switcher';
import { matMenuOutline, matCloseOutline } from '@ng-icons/material-symbols/outline';

@Component({
  selector: 'app-landing-navbar',
  imports: [RouterLink, NgIcon, TPipe, LanguageSwitcher],
  providers: [provideIcons({ matMenuOutline, matCloseOutline })],
  templateUrl: './landing-navbar.html',
  styleUrl: './landing-navbar.scss',
})
export class LandingNavbarComponent {
  sidebarOpen = signal(false);
  /** The sections of the landing page. */
  readonly links = [
    { anchor: 'peluang', label: 'Cari Lowongan' },
    { anchor: 'fitur', label: 'Fitur' },
    { anchor: 'cara', label: 'Cara Kerja' },
    { anchor: 'harga', label: 'Harga' },
    { anchor: 'faq', label: 'FAQ' },
  ];
  openSidebar() { this.sidebarOpen.set(true); }
  closeSidebar() { this.sidebarOpen.set(false); }
}
