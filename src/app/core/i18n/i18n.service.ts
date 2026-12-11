import { DOCUMENT } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { EN } from './en';
import { ID } from './id';

export type Lang = 'id' | 'en';

export const LANGUAGES: { code: Lang; label: string; name: string }[] = [
  { code: 'id', label: 'ID', name: 'Bahasa Indonesia' },
  { code: 'en', label: 'EN', name: 'English' },
];

const STORAGE_KEY = 'jk_lang';

/** Translate without injection (pure helpers); the language is read from <html lang>. */
export function tr(text: string, params?: Record<string, string | number>): string {
  const en = typeof document !== 'undefined' && document.documentElement.lang === 'en';
  let out = (en ? EN : ID)[text] ?? text;
  if (params) for (const [key, value] of Object.entries(params)) out = out.replaceAll(`{${key}}`, String(value));
  return out;
}

/**
 * Two languages (Indonesian, English). Texts in the code are their own keys: Indonesian
 * source texts are translated through EN, English source texts through ID; a text that has
 * no entry is shown as written. The first visit follows the device language, after that the
 * user's choice (kept in localStorage) wins.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private document = inject(DOCUMENT);
  private browser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly lang = signal<Lang>(this.initialLang());

  constructor() {
    this.document.documentElement.lang = this.lang();
  }

  setLang(lang: Lang) {
    this.lang.set(lang);
    this.document.documentElement.lang = lang;
    if (this.browser) localStorage.setItem(STORAGE_KEY, lang);
  }

  /** Translate `text` into the current language; {name} placeholders are filled from params. */
  t(text: string, params?: Record<string, string | number>): string {
    const dict = this.lang() === 'en' ? EN : ID;
    let out = dict[text] ?? text;
    if (params) {
      for (const [key, value] of Object.entries(params)) out = out.replaceAll(`{${key}}`, String(value));
    }
    return out;
  }

  private initialLang(): Lang {
    if (!this.browser) return 'id';
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'id' || stored === 'en') return stored;
    // First visit: the device's main language; anything but Indonesian gets English.
    const device = (navigator.languages?.[0] ?? navigator.language ?? 'en').toLowerCase();
    return device.startsWith('id') || device.startsWith('in') ? 'id' : 'en';
  }
}
