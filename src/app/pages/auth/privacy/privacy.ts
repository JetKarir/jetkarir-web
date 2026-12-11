import { Component, inject } from '@angular/core';
import { SeoService } from '../../../core/services/seo/seo.service';
import { Location } from '@angular/common';

@Component({
  selector: 'app-privacy',
  imports: [],
  templateUrl: './privacy.html',
  styleUrl: './privacy.scss',
})
export class PrivacyPage {
  constructor() {
    inject(SeoService).setPage({
      title: 'Kebijakan Privasi | JetKarir',
      description: 'Cara JetKarir mengumpulkan, memakai, dan melindungi datamu.',
      canonical: 'https://jetkarir.com/auth/privacy',
    });
  }

  location = inject(Location);
}
