import { Location } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matArrowBackOutline, matKeyboardArrowUpOutline, matKeyboardArrowDownOutline, matMailOutline } from '@ng-icons/material-symbols/outline';
import { SkeletonModule } from 'primeng/skeleton';
import { TPipe } from '../../../core/i18n/t.pipe';
import { HelpFaq } from '../../../core/models/interface/premium.interface';
import { PremiumService } from '../../../core/services/main/premium/premium.service';
import { Back } from '../../../shared/directives/back';

/** Contacts and questions, inside the app. */
@Component({
  selector: 'app-help-center',
  imports: [Back, NgIcon, RouterLink, SkeletonModule, TPipe],
  providers: [provideIcons({ matArrowBackOutline, matKeyboardArrowUpOutline, matKeyboardArrowDownOutline, matMailOutline })],
  templateUrl: './help-center.html',
  styleUrl: './help-center.scss',
})
export class HelpCenterPage {
  readonly location = inject(Location);
  readonly supportEmail = 'support@jetkarir.com';

  faqs = signal<HelpFaq[] | null>(null);
  failed = signal(false);
  open = signal<number | null>(null);

  constructor() {
    inject(PremiumService)
      .faqs()
      .pipe(takeUntilDestroyed())
      .subscribe({ next: (faqs) => this.faqs.set(faqs), error: () => this.failed.set(true) });
  }

  toggle(index: number) {
    this.open.update((at) => (at === index ? null : index));
  }
}
