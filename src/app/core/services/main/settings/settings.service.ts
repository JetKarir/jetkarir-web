import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, effect, inject, signal, untracked } from '@angular/core';
import { environment } from '../../../../../env/environment';
import { ApiResponse } from '../../../models/interface/api-response.interface';
import { AppSettings, SettingsResponse, TextSize } from '../../../models/interface/settings.interface';
import { I18nService } from '../../../i18n/i18n.service';
import { AuthService } from '../../auth/login/login-service';

const API = `${environment.API_URL}api/v1/me/settings`;
const CACHE_KEY = 'jk_settings';
const TEXT_SCALE: Record<TextSize, string> = { small: '14px', medium: '16px', large: '18px' };

const browserZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';
  } catch {
    return 'Asia/Jakarta';
  }
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  textSize: 'medium',
  reduceMotion: false,
  language: 'id',
  region: 'ID',
  timeZone: 'Asia/Jakarta',
  timeFormat: '24h',
  highContrast: false,
  screenReader: false,
  keyboardNav: false,
  pushEnabled: true,
  pushApplications: true,
  pushInterviews: true,
  emailEnabled: true,
  emailDigest: true,
  emailProduct: false,
  messageAlerts: true,
  messageSound: true,
  jobAlerts: true,
  jobAlertFrequency: 'daily',
  showOnlineStatus: true,
  showInSearch: true,
  personalizedJobs: true,
  analytics: true,
};

/**
 * The user's app preferences. The server (GET/PATCH /api/v1/me/settings) is the source of
 * truth once signed in; a copy in localStorage lets the appearance apply before the request
 * finishes and on the pages shown before signing in.
 */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private i18n = inject(I18nService);
  private document = inject(DOCUMENT);
  private browser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly settings = signal<AppSettings>(this.readCache());
  readonly loaded = signal(false);
  /** Set when the last save was rejected or failed; cleared by the next successful one. */
  readonly saveFailed = signal(false);

  constructor() {
    effect(() => {
      const s = this.settings();
      this.apply(s);
      if (this.browser) localStorage.setItem(CACHE_KEY, JSON.stringify(s));
    });

    // Fetch the saved settings whenever somebody is signed in.
    effect(() => {
      if (this.auth.currentUser()) untracked(() => this.load());
      else this.loaded.set(false);
    });

    // The language switcher (navbar, login page) changes the language outside of Settings.
    effect(() => {
      const lang = this.i18n.lang();
      if (this.loaded() && untracked(this.settings).language !== lang) {
        untracked(() => this.patch({ language: lang }));
      }
    });

    if (this.browser && typeof matchMedia === 'function') {
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.apply(this.settings()));
    }
  }

  update<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    this.patch({ [key]: value } as Partial<AppSettings>);
  }

  /** Applies the change right away, then saves it; a failed save puts the old values back. */
  patch(partial: Partial<AppSettings>) {
    const before = this.settings();
    this.settings.set({ ...before, ...partial });
    if (partial.language && partial.language !== this.i18n.lang()) this.i18n.setLang(partial.language);
    if (!this.auth.currentUser()) return;

    this.http.patch<ApiResponse<SettingsResponse>>(API, partial).subscribe({
      next: () => this.saveFailed.set(false),
      error: () => {
        const restored: Partial<AppSettings> = {};
        for (const key of Object.keys(partial) as (keyof AppSettings)[]) {
          (restored as Record<string, unknown>)[key] = before[key];
        }
        this.settings.update((s) => ({ ...s, ...restored }));
        if (restored.language) this.i18n.setLang(restored.language);
        this.saveFailed.set(true);
      },
    });
  }

  /** Puts every preference back to its default (and saves that). */
  reset() {
    this.patch({ ...DEFAULT_SETTINGS, language: this.i18n.lang(), timeZone: browserZone() });
  }

  private load() {
    this.http.get<ApiResponse<SettingsResponse>>(API).subscribe({
      next: (res) => {
        const { saved, ...server } = res.data;
        if (saved) {
          this.settings.set(server);
          if (server.language !== this.i18n.lang()) this.i18n.setLang(server.language);
          this.loaded.set(true);
        } else {
          // Nothing saved yet: keep this device's language, time zone and look, and save them.
          this.loaded.set(true);
          this.patch({ ...this.settings(), language: this.i18n.lang(), timeZone: browserZone() });
        }
      },
      error: () => this.loaded.set(false),
    });
  }

  private readCache(): AppSettings {
    if (!this.browser) return { ...DEFAULT_SETTINGS };
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      return { ...DEFAULT_SETTINGS, timeZone: browserZone(), ...(raw ? JSON.parse(raw) : {}) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private apply(s: AppSettings) {
    if (!this.browser) return;
    const root = this.document.documentElement;
    const dark =
      s.theme === 'dark' || (s.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    root.classList.toggle('jk-dark', dark);
    root.classList.toggle('jk-high-contrast', s.highContrast);
    root.classList.toggle('jk-reduce-motion', s.reduceMotion);
    root.classList.toggle('jk-keyboard-nav', s.keyboardNav);
    root.classList.toggle('jk-screen-reader', s.screenReader);
    root.style.fontSize = TEXT_SCALE[s.textSize];
  }
}
