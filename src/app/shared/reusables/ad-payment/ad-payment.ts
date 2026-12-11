import { Component, input, model, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matAccountBalanceOutline, matArrowBackOutline, matCampaignOutline, matCreditCardOutline, matLockOutline, matQrCode2Outline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../core/i18n/t.pipe';
import { AdConfig, AdInput, AdMethod } from '../../../core/models/interface/post.interface';

/** The payment screen shown before a promoted post or hiring goes out. */
@Component({
  selector: 'app-ad-payment',
  imports: [NgIcon, TPipe],
  providers: [provideIcons({ matAccountBalanceOutline, matArrowBackOutline, matCampaignOutline, matCreditCardOutline, matLockOutline, matQrCode2Outline })],
  templateUrl: './ad-payment.html',
  styleUrl: '../../../pages/main/post-editor/post-editor.scss',
})
export class AdPayment {
  title = input.required<string>();
  heading = input('Ad Payment');
  subtitle = input('Complete payment to start your campaign');
  /** Who the ad is for; without it the summary names the place. */
  by = input('');
  ad = input.required<AdInput>();
  config = input.required<AdConfig>();
  saving = input(false);
  agreed = model(false);
  back = output<void>();
  pay = output<void>();

  readonly methods: { value: AdMethod; label: string; icon: string }[] = [
    { value: 'QRIS', label: 'QRIS', icon: 'matQrCode2Outline' },
    { value: 'VA', label: 'Virtual Account', icon: 'matAccountBalanceOutline' },
    { value: 'CARD', label: 'Card', icon: 'matCreditCardOutline' },
  ];

  get total() {
    return this.ad().days * this.config().pricePerDay;
  }

  money(amount: number) {
    return `Rp${amount.toLocaleString('id-ID')}`;
  }
}
