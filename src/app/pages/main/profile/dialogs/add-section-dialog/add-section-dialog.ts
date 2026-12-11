import { TPipe } from '../../../../../core/i18n/t.pipe';
import { tr } from '../../../../../core/i18n/i18n.service';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matApartmentOutline, matStorefrontOutline, matCheckOutline, matWorkspacePremiumOutline } from '@ng-icons/material-symbols/outline';
import { HttpErrorResponse } from '@angular/common/http';
import { Modal } from '../../../../../shared/reusables/modal/modal';
import { ProfileService } from '../../../../../core/services/main/profile/profile.service';
import { SectionPreference } from '../../../../../core/models/interface/profile.interface';
import { OrderedSection, SECTION_LABELS, SECTION_META } from '../../../../../shared/utils/profile-format';

@Component({
  selector: 'app-add-section-dialog',
  imports: [TPipe, Modal, NgIcon],
  // the icons named by SECTION_META and by other pages' section metadata
  providers: [provideIcons({ matApartmentOutline, matStorefrontOutline, matCheckOutline, matWorkspacePremiumOutline })],
  templateUrl: './add-section-dialog.html',
  styleUrl: './add-section-dialog.scss',
})
export class AddSectionDialog<T extends OrderedSection = SectionPreference> {
  private profileService = inject(ProfileService);

  sections = input.required<T[]>();
  /** false: hand the chosen sections back (Edit Profile saves them with the form) instead of calling the API. */
  persist = input(true);
  chosen = output<T[]>();

  saved = output<void>();
  closed = output<void>();

  draft = signal<T[]>([]);
  saving = signal(false);
  error = signal('');

  /** Name, icon and description per section key; the profile's by default. */
  labels = input<Record<string, string>>(SECTION_LABELS);
  meta = input<Record<string, { icon: string; description: string }>>(SECTION_META);
  subtitle = input('Sesuaikan dan lengkapi profilmu dengan section yang sesuai.');
  activeCount = computed(() => this.draft().filter((s) => s.visible).length);

  /** Shown sections first, each group keeping its order. */
  private ordered() {
    const list = this.draft();
    return [...list.filter((s) => s.visible), ...list.filter((s) => !s.visible)];
  }

  toggle(section: T) {
    // Flip in place so the list does not jump; save() puts the shown sections first.
    this.draft.update((list) => list.map((s) => (s === section ? { ...s, visible: !s.visible } : s)));
  }

  ngOnInit() {
    this.draft.set(this.sections().map((s) => ({ ...s })));
  }

  save() {
    if (!this.persist()) {
      this.chosen.emit(this.ordered());
      return;
    }
    this.saving.set(true);
    this.error.set('');
    // persist is only used with profile sections
    this.profileService.saveSections(this.ordered() as unknown as SectionPreference[]).subscribe({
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
