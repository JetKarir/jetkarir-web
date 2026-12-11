import { Component, computed, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matAddOutline, matCampaignOutline, matRemoveOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../core/i18n/t.pipe';
import { Select } from '../select/select';
import { AdConfig, AdInput } from '../../../core/models/interface/post.interface';

export function newAd(): AdInput {
  return { days: 3, location: 'All Indonesia', ageMin: 18, ageMax: 45, gender: 'ALL', industry: 'All industries', jobLevel: 'All levels', interests: '', method: 'QRIS' };
}

/** The "Activation Ads" box of the post and hiring editors. It writes the choices into `ad`. */
@Component({
  selector: 'app-ad-box',
  imports: [FormsModule, NgIcon, TPipe, Select],
  providers: [provideIcons({ matAddOutline, matCampaignOutline, matRemoveOutline })],
  templateUrl: './ad-box.html',
  styleUrl: '../../../pages/main/post-editor/post-editor.scss',
})
export class AdBox {
  ad = input.required<AdInput>();
  config = input.required<AdConfig>();
  promote = model(false);

  industries = input(['All industries', 'Technology', 'Finance', 'Creative & Design', 'Education', 'Retail & FMCG', 'Healthcare']);
  jobLevels = input(['All levels', 'Student', 'Entry level', 'Mid level', 'Senior / Lead', 'Executive']);

  readonly genders = [{ value: 'ALL', label: 'All genders' }, { value: 'MEN', label: 'Men' }, { value: 'WOMEN', label: 'Women' }];
  levelOptions = computed(() => this.jobLevels().map((v) => ({ value: v, label: v })));
  industryOptions = computed(() => this.industries().map((v) => ({ value: v, label: v })));

  money(amount: number) {
    return `Rp${amount.toLocaleString('id-ID')}`;
  }

  days(delta: number) {
    const ad = this.ad();
    ad.days = Math.min(this.config().maxDays, Math.max(1, ad.days + delta));
  }

  /** Keep the ages within 18–65 and the lower one below the higher. */
  setAge(key: 'ageMin' | 'ageMax', event: Event) {
    const ad = this.ad();
    const box = event.target as HTMLInputElement;
    const typed = Number(box.value) || (key === 'ageMin' ? 18 : 65);
    const [low, high] = key === 'ageMin' ? [18, ad.ageMax] : [ad.ageMin, 65];
    ad[key] = Math.min(high, Math.max(low, typed));
    // the box must show the corrected number even when the value did not change
    box.value = String(ad[key]);
  }
}
