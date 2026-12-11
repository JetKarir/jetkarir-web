import { Skeleton } from '../../../../shared/reusables/skeleton/skeleton';
import { Component, DestroyRef, OnDestroy, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, catchError, debounceTime, distinctUntilChanged, filter, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matArrowBackOutline, matUploadOutline, matCheckOutline, matDeleteOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../../core/i18n/t.pipe';
import { tr } from '../../../../core/i18n/i18n.service';
import { TeamService } from '../../../../core/services/main/team/team.service';
import { JobService } from '../../../../core/services/main/job/job.service';
import { CatalogService } from '../../../../core/services/main/catalog/catalog.service';
import { Country } from '../../../../core/models/interface/profile.interface';
import { JoinPolicy, Team, TeamSection, TeamSectionKey } from '../../../../core/models/interface/team.interface';
import { SectionsOrder } from '../../profile/dialogs/sections-order/sections-order';
import { AddSectionDialog } from '../../profile/dialogs/add-section-dialog/add-section-dialog';
import { ContactsEditor } from '../../../../shared/reusables/contacts-editor/contacts-editor';
import { MainWidget } from '../../../../shared/reusables/main-widget/main-widget';
import { Select } from '../../../../shared/reusables/select/select';
import { TeamAvatar } from '../../../../shared/reusables/team-avatar/team-avatar';
import { contactGroup, contactValues, padContacts } from '../../../../shared/utils/contacts';
import { DEFAULT_TEAM_SECTIONS, TEAM_SECTION_DIALOGS, TEAM_SECTION_LABELS, TEAM_SECTION_META } from '../team-sections';
import { TextDialog } from './text-dialog/text-dialog';
import { Back } from '../../../../shared/directives/back';

const USERNAME = /^[a-z0-9._]{3,30}$/;
const MAX_IMAGE = 2 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

type ImageKind = 'avatar' | 'cover';

/** An image picked in the form: uploaded with the team on Save, and shown from a local preview meanwhile. */
interface PendingImage {
  file: File | null; // null = remove the current image
  preview: string | null;
}

/** The entries of a comma-separated box. */
const words = (text: string) => text.split(',').map((w) => w.trim()).filter(Boolean);

/** Create Team (/teams/new) and Edit Team (/teams/:username/edit): the same form. */
@Component({
  selector: 'app-team-form',
  imports: [Back, Skeleton, 
    TPipe, ReactiveFormsModule, ToastModule, NgIcon, MainWidget, Select, TeamAvatar,
    ContactsEditor, SectionsOrder, AddSectionDialog, TextDialog,
  ],
  providers: [MessageService, provideIcons({ matArrowBackOutline, matUploadOutline, matCheckOutline, matDeleteOutline })],
  templateUrl: './team-form.html',
  styleUrl: './team-form.scss',
})
export class TeamFormPage implements OnDestroy {
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private teamService = inject(TeamService);
  private catalog = inject(CatalogService);
  private toast = inject(MessageService);
  private jobs = inject(JobService);

  sizeOptions = signal<{ value: string; label: string }[]>([]);

  /** Set when editing: the team's current username. */
  readonly editing = inject(ActivatedRoute).snapshot.paramMap.get('username');

  team = signal<Team | null>(null);
  countries = signal<Country[]>([]);
  loading = signal(!!this.editing);
  saving = signal(false);
  submitted = signal(false);
  usernameStatus = signal<'idle' | 'checking' | 'taken' | 'free'>('idle');

  sections = signal<TeamSection[]>(DEFAULT_TEAM_SECTIONS.map((s) => ({ ...s })));
  about = signal('');
  awards = signal('');
  facilities = signal('');
  addSectionOpen = signal(false);
  textDialog = signal<TeamSectionKey | null>(null);

  avatar = signal<PendingImage | null>(null);
  cover = signal<PendingImage | null>(null);

  form = new FormGroup({
    username: new FormControl('', { nonNullable: true }),
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(150)] }),
    tagline: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(200)] }),
    countryCode: new FormControl('', { nonNullable: true }),
    city: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(120)] }),
    website: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] }),
    joinPolicy: new FormControl<JoinPolicy>('OPEN', { nonNullable: true }),
    contacts: new FormArray<FormGroup>([]),
    foundedYear: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^(1[89]\d\d|2\d\d\d)?$/)] }),
    companySizeId: new FormControl('', { nonNullable: true }),
    culture: new FormControl('', { nonNullable: true }),
    tags: new FormControl('', { nonNullable: true }),
  });

  readonly labels = TEAM_SECTION_LABELS;
  readonly meta = TEAM_SECTION_META;
  readonly dialogs = TEAM_SECTION_DIALOGS;
  readonly policies: { key: JoinPolicy; title: string; description: string }[] = [
    { key: 'OPEN', title: 'Anyone can join', description: 'New members can join the team immediately.' },
    { key: 'APPROVAL', title: 'Require admin approval', description: 'An admin must accept each membership request.' },
  ];

  countryOptions = computed(() => this.countries().map((c) => ({ value: c.code, label: c.name })));
  coverUrl = computed(() => (this.cover() ? this.cover()!.preview : this.team()?.coverUrl ?? null));
  avatarUrl = computed(() => (this.avatar() ? this.avatar()!.preview : this.team()?.avatarUrl ?? null));

  constructor() {
    padContacts(this.contacts);
    this.catalog.countries().pipe(takeUntilDestroyed()).subscribe((c) => this.countries.set(c));
    this.jobs.getMasterData('company-sizes').pipe(takeUntilDestroyed()).subscribe({
      next: (r) => this.sizeOptions.set((r.data ?? []).map((s) => ({ value: String(s.id), label: tr('{n} employees', { n: s.name }) }))),
      error: () => {},
    });

    if (this.editing) {
      this.teamService.get(this.editing).pipe(takeUntilDestroyed()).subscribe({
        next: (team) => {
          // only an admin edits; everyone else is sent back to the profile
          if (team.myRole !== 'ADMIN') {
            this.router.navigate(['/teams', team.username], { replaceUrl: true });
            return;
          }
          this.setTeam(team);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
    }

    this.form.controls.username.valueChanges
      .pipe(
        tap(() => this.usernameStatus.set('idle')),
        debounceTime(350),
        distinctUntilChanged(),
        filter((value) => this.usernameChanged(value) && USERNAME.test(value)),
        tap(() => this.usernameStatus.set('checking')),
        switchMap((value) => this.teamService.usernameAvailable(value)),
        takeUntilDestroyed(),
      )
      .subscribe((available) => this.usernameStatus.set(available ? 'free' : 'taken'));
  }

  ngOnDestroy() {
    this.revoke(this.avatar());
    this.revoke(this.cover());
  }

  get contacts() {
    return this.form.controls.contacts;
  }

  private setTeam(team: Team) {
    this.team.set(team);
    this.form.patchValue(
      {
        username: team.username,
        name: team.name,
        tagline: team.tagline ?? '',
        countryCode: team.countryCode ?? '',
        city: team.city ?? '',
        website: team.website ?? '',
        joinPolicy: team.joinPolicy,
        foundedYear: team.foundedYear ? String(team.foundedYear) : '',
        companySizeId: team.companySizeId ? String(team.companySizeId) : '',
        culture: (team.culture ?? []).join(', '),
        tags: (team.tags ?? []).join(', '),
      },
      { emitEvent: false },
    );
    this.contacts.clear();
    team.contacts.forEach((c) => this.contacts.push(contactGroup(c.type, c.value)));
    padContacts(this.contacts);
    this.about.set(team.about ?? '');
    this.awards.set(team.awards.join('\n'));
    this.facilities.set(team.facilities.join('\n'));
    this.sections.set(team.sections.map((s) => ({ ...s })));
  }

  usernameChanged(value: string) {
    return value !== (this.team()?.username ?? '');
  }

  usernameError(): string {
    const value = this.form.controls.username.value;
    if (!this.usernameChanged(value) && this.editing) return '';
    if (!USERNAME.test(value)) return tr('Use 3–30 characters: lowercase letters, numbers, dots or underscores.');
    return this.usernameStatus() === 'taken' ? tr('Username is already taken.') : '';
  }

  /* ── images ── */

  pickImage(kind: ImageKind, event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE) {
      this.toast.add({ severity: 'error', summary: tr('Invalid image'), detail: tr('Use JPEG, PNG or WebP, 2 MB at most.') });
      return;
    }
    this.setImage(kind, { file, preview: URL.createObjectURL(file) });
  }

  removeImage(kind: ImageKind) {
    this.setImage(kind, { file: null, preview: null });
  }

  private setImage(kind: ImageKind, image: PendingImage) {
    const slot = kind === 'avatar' ? this.avatar : this.cover;
    this.revoke(slot());
    slot.set(image);
  }

  private revoke(image: PendingImage | null) {
    if (image?.preview) URL.revokeObjectURL(image.preview);
  }

  /* ── sections ── */

  textOf(key: TeamSectionKey) {
    return key === 'about' ? this.about() : key === 'award' ? this.awards() : this.facilities();
  }

  setText(key: TeamSectionKey, value: string) {
    (key === 'about' ? this.about : key === 'award' ? this.awards : this.facilities).set(value);
    this.textDialog.set(null);
  }

  openSection(key: string) {
    this.textDialog.set(key as TeamSectionKey);
  }

  /* ── save ── */

  save() {
    this.submitted.set(true);
    const nameInvalid = this.form.controls.name.invalid;
    const username = this.form.controls.username.value;
    const usernameBad = this.editing ? !!this.usernameError() : !USERNAME.test(username) || !!this.usernameError();
    if (nameInvalid || this.form.invalid || usernameBad || this.usernameStatus() === 'checking') {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);
    const body = {
      name: v.name.trim(),
      tagline: v.tagline.trim(),
      countryCode: v.countryCode,
      city: v.city.trim(),
      website: v.website.trim(),
      joinPolicy: v.joinPolicy,
      contacts: contactValues(this.contacts),
      about: this.about().trim(),
      awards: lines(this.awards()),
      facilities: lines(this.facilities()),
      sections: this.sections().map(({ key, visible }) => ({ key, visible })),
      foundedYear: Number(v.foundedYear) || 0,
      companySizeId: Number(v.companySizeId) || 0,
      culture: words(v.culture),
      tags: words(v.tags),
    };

    this.saving.set(true);
    const saved$ = this.editing
      ? this.teamService.patch(this.editing, { ...body, ...(this.usernameChanged(username) ? { username } : {}) })
      : this.teamService.create({ ...body, username });

    saved$
      .pipe(
        switchMap((team) => this.applyImages(team.username).pipe(switchMap((failed) => of({ team, failed })))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ team, failed }) => {
          this.saving.set(false);
          if (failed) {
            this.toast.add({ severity: 'warn', summary: tr('Team saved'), detail: tr('An image could not be uploaded, you can add it again from Edit profile.') });
          }
          this.router.navigate(['/teams', team.username]);
        },
        error: (err: HttpErrorResponse) => {
          this.saving.set(false);
          this.toast.add({ severity: 'error', summary: tr('Could not save the team'), detail: err.error?.message ?? tr('Try again later.') });
        },
      });
  }

  /** Uploads (or removes) the picked images; emits true when one of them failed. */
  private applyImages(username: string) {
    const jobs = (['avatar', 'cover'] as const).flatMap((kind) => {
      const image = (kind === 'avatar' ? this.avatar : this.cover)();
      if (!image) return [];
      const request = image.file ? this.teamService.uploadImage(username, kind, image.file) : this.teamService.deleteImage(username, kind);
      return [(request as Observable<unknown>).pipe(map(() => false), catchError(() => of(true)))];
    });
    return jobs.length ? forkJoin(jobs).pipe(map((results) => results.some(Boolean))) : of(false);
  }
}
