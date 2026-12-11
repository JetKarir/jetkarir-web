import { Component, inject } from '@angular/core';
import { SeoService } from '../../../core/services/seo/seo.service';
import { Location } from '@angular/common';

@Component({
  selector: 'app-terms',
  imports: [],
  templateUrl: './terms.html',
  styleUrl: './terms.scss',
})
export class TermsPage {
  constructor() {
    inject(SeoService).setPage({
      title: 'Syarat & Ketentuan | JetKarir',
      description: 'Syarat dan ketentuan memakai JetKarir.',
      canonical: 'https://jetkarir.com/auth/terms',
    });
  }

  location = inject(Location);
}
