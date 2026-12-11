import { TPipe } from '../../../../../core/i18n/t.pipe';
import { tr } from '../../../../../core/i18n/i18n.service';
import { Component, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matCheckOutline, matStarsOutline } from '@ng-icons/material-symbols/outline';
import { Modal } from '../../../../../shared/reusables/modal/modal';
import { ProfileService } from '../../../../../core/services/main/profile/profile.service';

const MAX = 5000;

@Component({
  selector: 'app-about-dialog',
  imports: [TPipe, Modal, NgIcon],
  providers: [provideIcons({ matCheckOutline, matStarsOutline })],
  templateUrl: './about-dialog.html',
})
export class AboutDialog {
  private profileService = inject(ProfileService);

  summary = input<string | null>(null);
  /** Current profile form, sent to the AI. */
  aiProfile = input<object>({});

  saved = output<void>();
  closed = output<void>();

  readonly max = MAX;
  text = signal('');
  saving = signal(false);
  aiBusy = signal(false);
  error = signal('');

  ngOnInit() {
    this.text.set(this.summary() ?? '');
  }

  generate() {
    this.aiBusy.set(true);
    this.error.set('');
    const profile = { ...this.aiProfile(), summary: this.text() };
    this.profileService.suggest('about', profile, undefined, this.text() || undefined).subscribe({
      next: (res) => {
        this.aiBusy.set(false);
        if (res.description) this.text.set(res.description);
      },
      error: (err: HttpErrorResponse) => {
        this.aiBusy.set(false);
        this.error.set(err.error?.message ?? tr('Saran AI belum tersedia, coba lagi nanti.'));
      },
    });
  }

  save() {
    this.saving.set(true);
    this.error.set('');
    this.profileService.patch({ summary: this.text().trim() }).subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.emit();
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(err.error?.message ?? tr('Gagal menyimpan, coba lagi.'));
      },
    });
  }
}
