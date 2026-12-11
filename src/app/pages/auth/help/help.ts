import { Component, inject } from '@angular/core';
import { SeoService } from '../../../core/services/seo/seo.service';
import { Location } from '@angular/common';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  fluentQuestionCircle,
  fluentPersonSupport,
  fluentBookOpen,
  fluentChevronDown,
  fluentMail,
  fluentChat,
  fluentPlayCircle,
  fluentArrowRight,
} from '@ng-icons/fluent-ui';

@Component({
  selector: 'app-help',
  imports: [NgIcon],
  providers: [
    provideIcons({
      fluentQuestionCircle,
      fluentPersonSupport,
      fluentBookOpen,
      fluentChevronDown,
      fluentMail,
      fluentChat,
      fluentPlayCircle,
      fluentArrowRight,
    }),
  ],
  templateUrl: './help.html',
  styleUrl: './help.scss',
})
export class HelpPage {
  constructor() {
    inject(SeoService).setPage({
      title: 'Pusat Bantuan | JetKarir',
      description: 'Pertanyaan umum, panduan, dan cara menghubungi tim JetKarir.',
      canonical: 'https://jetkarir.com/auth/help',
    });
  }

  location = inject(Location);
}
