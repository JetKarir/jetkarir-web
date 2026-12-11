import { Component, inject } from '@angular/core';
import { I18nService, LANGUAGES, Lang } from '../../../core/i18n/i18n.service';

@Component({
  selector: 'app-language-switcher',
  templateUrl: './language-switcher.html',
  styleUrl: './language-switcher.scss',
})
export class LanguageSwitcher {
  i18n = inject(I18nService);
  readonly languages = LANGUAGES;

  select(lang: Lang) {
    this.i18n.setLang(lang);
  }
}
