import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { TPipe } from '../../../core/i18n/t.pipe';
import { tr } from '../../../core/i18n/i18n.service';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { debounceTime, distinctUntilChanged, filter, of, switchMap, tap } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matArrowBackOutline, matUploadOutline, matDeleteOutline, matUploadFileOutline } from '@ng-icons/material-symbols/outline';
import { ProfileService } from '../../../core/services/main/profile/profile.service';
import { CatalogService } from '../../../core/services/main/catalog/catalog.service';
import { AuthService } from '../../../core/services/auth/login/login-service';
import { Country, MyProfile, SectionPreference } from '../../../core/models/interface/profile.interface';
import { CvUploadDialog } from '../profile/dialogs/cv-upload-dialog/cv-upload-dialog';
import { AboutDialog } from '../profile/dialogs/about-dialog/about-dialog';
import { SectionListDialog } from '../profile/dialogs/section-list-dialog/section-list-dialog';
import { SkillsDialog } from '../profile/dialogs/skills-dialog/skills-dialog';
import {
  CERTIFICATION_CONFIG,
  EDUCATION_CONFIG,
  EXPERIENCE_CONFIG,
  LANGUAGE_CONFIG,
  PROJECT_CONFIG,
  SectionConfig,
} from '../profile/section-configs';
import { SectionsOrder } from '../profile/dialogs/sections-order/sections-order';
import { AddSectionDialog } from '../profile/dialogs/add-section-dialog/add-section-dialog';
import { Select } from '../../../shared/reusables/select/select';
import { ContactsEditor } from '../../../shared/reusables/contacts-editor/contacts-editor';
import { contactGroup, contactValues, padContacts } from '../../../shared/utils/contacts';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { Back } from '../../../shared/directives/back';

const USERNAME = /^[a-z0-9._]{3,30}$/;
const MAX_IMAGE = 2 * 1024 * 1024;

/** The sections that are a list of entries, each edited in its own dialog. */
const LIST_CONFIGS: Record<string, SectionConfig> = {
  experiences: EXPERIENCE_CONFIG,
  educations: EDUCATION_CONFIG,
  certifications: CERTIFICATION_CONFIG,
  projects: PROJECT_CONFIG,
  languages: LANGUAGE_CONFIG,
};

@Component({
  selector: 'app-edit-profile',
  imports: [Back, Skeleton, TPipe, ReactiveFormsModule, ToastModule, NgIcon, SectionsOrder, AddSectionDialog, MainWidget, Select, ContactsEditor, CvUploadDialog, AboutDialog, SectionListDialog, SkillsDialog],
  providers: [
    MessageService,
    provideIcons({ matUploadFileOutline, matArrowBackOutline, matUploadOutline, matDeleteOutline }),
  ],
  templateUrl: './edit-profile.html',
  styleUrl: './edit-profile.scss',
})
export class EditProfilePage {
  readonly today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private profileService = inject(ProfileService);
  private catalog = inject(CatalogService);
  private authService = inject(AuthService);
  private toast = inject(MessageService);

  profile = signal<MyProfile | null>(null);

  cvUploadOpen = signal(false);

  /** Shows what a CV added. Fields the user is still editing are left alone. */
  cvApplied() {
    this.cvUploadOpen.set(false);
    this.toast.add({ severity: 'success', summary: tr('Profil tersimpan'), detail: tr('Perubahanmu sudah disimpan.') });
    this.profileService.getMine().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => {
      this.profile.set(p);
      for (const name of ['headline', 'dateOfBirth', 'countryCode', 'city', 'website'] as const) {
        const control = this.form.controls[name];
        if (!control.dirty) control.setValue(p[name] ?? '', { emitEvent: false });
      }
      if (!this.contacts.dirty) {
        this.contacts.clear();
        p.contacts.forEach((c) => this.contacts.push(contactGroup(c.type, c.value)));
        padContacts(this.contacts);
      }
    });
  }

  countries = signal<Country[]>([]);
  sections = signal<SectionPreference[]>([]);
  loading = signal(true);
  saving = signal(false);
  imageBusy = signal<'avatar' | 'cover' | null>(null);
  addSectionOpen = signal(false);
  countryOptions = computed(() => this.countries().map((c) => ({ value: c.code, label: c.name })));


  usernameStatus = signal<'idle' | 'checking' | 'taken' | 'free'>('idle');
  submitted = signal(false);

  form = new FormGroup({
    username: new FormControl('', { nonNullable: true }),
    fullName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3), Validators.maxLength(150)] }),
    headline: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(200)] }),
    dateOfBirth: new FormControl('', { nonNullable: true }),
    countryCode: new FormControl('', { nonNullable: true }),
    city: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(120)] }),
    website: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] }),
    contacts: new FormArray<FormGroup>([]),
  });

  initials = computed(() =>
    (this.profile()?.fullName ?? '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join(''),
  );

  constructor() {
    this.catalog.countries().pipe(takeUntilDestroyed()).subscribe((c) => this.countries.set(c));
    this.profileService.getMine().pipe(takeUntilDestroyed()).subscribe({
      next: (profile) => {
        this.setProfile(profile);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });

    this.form.controls.username.valueChanges
      .pipe(
        tap(() => this.usernameStatus.set('idle')),
        debounceTime(350),
        distinctUntilChanged(),
        filter((value) => this.usernameChanged(value) && USERNAME.test(value)),
        tap(() => this.usernameStatus.set('checking')),
        switchMap((value) => this.profileService.usernameAvailable(value)),
        takeUntilDestroyed(),
      )
      .subscribe((available) => this.usernameStatus.set(available ? 'free' : 'taken'));
  }

  private setProfile(p: MyProfile) {
    this.profile.set(p);
    this.sections.set(p.sections.map((s) => ({ ...s })));
    this.form.patchValue(
      {
        username: p.username ?? '',
        fullName: p.fullName,
        headline: p.headline ?? '',
        dateOfBirth: p.dateOfBirth ?? '',
        countryCode: p.countryCode ?? '',
        city: p.city ?? '',
        website: p.website ?? '',
      },
      { emitEvent: false },
    );
    this.form.controls.contacts.clear();
    p.contacts.forEach((c) => this.contacts.push(contactGroup(c.type, c.value)));
    padContacts(this.contacts);
  }

  aboutOpen = signal(false);

  /** The About dialog saves on its own; the form keeps what is being typed. */
  aboutSaved() {
    this.aboutOpen.set(false);
    this.profileService.getMine().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => this.profile.set(p));
  }

  /** The section whose list or skills dialog is open; the page stays where it is. */
  dialog = signal<string | null>(null);
  listConfig = computed(() => LIST_CONFIGS[this.dialog() ?? '']);
  listItems = computed<object[]>(() => {
    const p = this.profile() as unknown as Record<string, object[]> | null;
    return p?.[this.dialog() ?? ''] ?? [];
  });

  /** A section dialog saved: keep the form as it is and only refresh the profile behind it. */
  sectionSaved() {
    this.dialog.set(null);
    this.profileService.getMine().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => this.profile.set(p));
  }

  /** The pencil of a section: open its dialog here, without leaving the page. */
  editSection(key: string) {
    if (key === 'about') return this.aboutOpen.set(true);
    if (key === 'skills' || key in LIST_CONFIGS) return this.dialog.set(key);
    this.router.navigate(['/@' + this.profile()?.username], { queryParams: { edit: key } });
  }

  /** A username is only checked when the user changed it (generated ones are not editable-format). */
  usernameChanged(value: string): boolean {
    return value !== (this.profile()?.username ?? '');
  }

  usernameError(): string {
    const value = this.form.controls.username.value;
    if (!this.usernameChanged(value)) return '';
    if (!USERNAME.test(value)) return tr('Gunakan 3–30 karakter: huruf kecil, angka, titik, atau underscore.');
    return this.usernameStatus() === 'taken' ? tr('Username sudah dipakai.') : '';
  }

  get contacts() {
    return this.form.controls.contacts;
  }

  uploadImage(kind: 'avatar' | 'cover', event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > MAX_IMAGE) {
      this.toast.add({ severity: 'error', summary: tr('Gambar tidak valid'), detail: tr('Gunakan JPEG, PNG, atau WebP, maksimal 2 MB.') });
      return;
    }
    this.imageBusy.set(kind);
    this.profileService.uploadImage(kind, file).subscribe({
      next: (url) => this.imageChanged(kind, url),
      error: (err: HttpErrorResponse) => this.imageFailed(err),
    });
  }

  removeImage(kind: 'avatar' | 'cover') {
    this.imageBusy.set(kind);
    this.profileService.deleteImage(kind).subscribe({
      next: () => this.imageChanged(kind, null),
      error: (err: HttpErrorResponse) => this.imageFailed(err),
    });
  }

  private imageChanged(kind: 'avatar' | 'cover', url: string | null) {
    this.imageBusy.set(null);
    if (kind === 'avatar') this.profileService.myAvatarUrl.set(url);
    this.profile.update((p) => (p ? { ...p, [kind === 'avatar' ? 'avatarUrl' : 'coverUrl']: url } : p));
  }

  private imageFailed(err: HttpErrorResponse) {
    this.imageBusy.set(null);
    this.toast.add({ severity: 'error', summary: tr('Gagal mengunggah'), detail: err.error?.message ?? tr('Coba lagi nanti.') });
  }

  save() {
    this.submitted.set(true);
    if (this.form.invalid || this.usernameError() || this.usernameStatus() === 'checking') {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    this.saving.set(true);
    this.profileService
      .patch({
        // Only a changed username is sent: generated ones may not match the editable format.
        ...(this.usernameChanged(v.username) ? { username: v.username } : {}),
        fullName: v.fullName.trim(),
        headline: v.headline.trim(),
        dateOfBirth: v.dateOfBirth,
        countryCode: v.countryCode,
        city: v.city.trim(),
        website: v.website.trim(),
        contacts: contactValues(this.contacts),
      })
      .pipe(switchMap((profile) => this.profileService.saveSections(this.sections()).pipe(switchMap(() => of(profile)))))
      .subscribe({
        next: (profile) => {
          this.saving.set(false);
          this.toast.add({ severity: 'success', summary: tr('Profil tersimpan'), detail: tr('Perubahanmu sudah disimpan.') });
          // Refresh the name/handle shown in the navbar, then show the profile.
          this.authService.getMe().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ complete: () => this.openProfile(profile.username) });
        },
        error: (err: HttpErrorResponse) => {
          this.saving.set(false);
          this.toast.add({ severity: 'error', summary: tr('Gagal menyimpan'), detail: err.error?.message ?? tr('Coba lagi nanti.') });
        },
      });
  }

  private openProfile(username: string | null) {
    setTimeout(() => this.router.navigate(['/@' + (username ?? this.profile()?.username)]), 700);
  }
}
