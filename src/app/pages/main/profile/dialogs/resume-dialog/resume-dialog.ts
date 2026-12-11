import { Component, computed, inject, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matDownloadOutline } from '@ng-icons/material-symbols/outline';
import { tr } from '../../../../../core/i18n/i18n.service';
import { TPipe } from '../../../../../core/i18n/t.pipe';
import { PublicProfile } from '../../../../../core/models/interface/profile.interface';
import { AuthService } from '../../../../../core/services/auth/login/login-service';
import { Modal } from '../../../../../shared/reusables/modal/modal';
import { buildResume, downloadResume } from '../../../../../shared/utils/resume';

/** The owner's CV, made from the profile: a paper preview and a PDF download. */
@Component({
  selector: 'app-resume-dialog',
  imports: [Modal, NgIcon, TPipe],
  providers: [provideIcons({ matDownloadOutline })],
  templateUrl: './resume-dialog.html',
  styleUrl: './resume-dialog.scss',
})
export class ResumeDialog {
  profile = input.required<PublicProfile>();
  closed = output<void>();

  private auth = inject(AuthService);

  resume = computed(() => buildResume(this.profile(), this.auth.currentUser()?.email ?? ''));
  busy = signal(false);
  error = signal('');

  async download() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await downloadResume(this.resume());
    } catch {
      this.error.set(tr('PDF gagal dibuat, coba lagi.'));
    }
    this.busy.set(false);
  }
}
