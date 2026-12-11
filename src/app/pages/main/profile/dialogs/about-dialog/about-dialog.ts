import { TPipe } from '../../../../../core/i18n/t.pipe';
import { tr } from '../../../../../core/i18n/i18n.service';
import { MyProfile } from '../../../../../core/models/interface/profile.interface';
import { Replaced, aiError, replaced } from '../../ai-suggest';
import { Component, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matCheckOutline, matStarsOutline } from '@ng-icons/material-symbols/outline';
import { Modal } from '../../../../../shared/reusables/modal/modal';
import { ProfileService } from '../../../../../core/services/main/profile/profile.service';

const MAX = 2000;

@Component({
  selector: 'app-about-dialog',
  imports: [TPipe, Modal, NgIcon],
  providers: [provideIcons({ matCheckOutline, matStarsOutline })],
  templateUrl: './about-dialog.html',
})
export class AboutDialog {
  private profileService = inject(ProfileService);

  summary = input<string | null>(null);
  /** Saved profile, to tell whether the AI has anything to write about. */
  aiProfile = input<Partial<MyProfile>>({});

  saved = output<void>();
  closed = output<void>();

  readonly max = MAX;
  text = signal('');
  saving = signal(false);
  aiBusy = signal(false);
  error = signal('');
  aiNote = signal('');
  undo = signal<Replaced | undefined>(undefined);

  ngOnInit() {
    this.text.set(this.summary() ?? '');
  }

  generate() {
    this.error.set('');
    this.aiNote.set('');
    const text = this.text().trim();
    const profile = this.aiProfile();
    if (!text && !profile.experiences?.length && !profile.skills?.length) {
      this.aiNote.set(tr('Tulis sedikit tentang dirimu, atau isi pengalaman atau skill dulu.'));
      return;
    }
    this.aiBusy.set(true);
    this.profileService.suggest('about', { summary: text }).subscribe({
      next: (res) => {
        this.aiBusy.set(false);
        if (!res.description) return;
        const ai = res.description.slice(0, MAX);
        this.undo.set(replaced(this.undo(), this.text(), ai));
        this.text.set(ai);
      },
      error: (err: HttpErrorResponse) => {
        this.aiBusy.set(false);
        this.aiNote.set(aiError(err));
      },
    });
  }

  restore() {
    this.text.set(this.undo()?.mine ?? '');
    this.undo.set(undefined);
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
