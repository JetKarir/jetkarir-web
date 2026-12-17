import { Component, DestroyRef, computed, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, concat, last, switchMap } from 'rxjs';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  matBuildOutline,
  matCallOutline,
  matCheckOutline,
  matCloseOutline,
  matCloudUploadOutline,
  matDescriptionOutline,
  matFolderOpenOutline,
  matPersonOutline,
  matSchoolOutline,
  matStarsOutline,
  matTranslateOutline,
  matWorkOutline,
  matWorkspacePremiumOutline,
} from '@ng-icons/material-symbols/outline';
import { tr } from '../../../../../core/i18n/i18n.service';
import { TPipe } from '../../../../../core/i18n/t.pipe';
import { MyProfile } from '../../../../../core/models/interface/profile.interface';
import { ProfileService } from '../../../../../core/services/main/profile/profile.service';
import { Modal } from '../../../../../shared/reusables/modal/modal';
import { CvPart, planCv } from '../../../../../shared/utils/cv-merge';

const MAX_SIZE = 5 * 1024 * 1024;

const LABELS: Record<CvPart, string> = {
  basic: 'Basic info',
  contacts: 'Contacts',
  skills: 'Skills',
  experiences: 'Experience',
  educations: 'Education',
  certifications: 'Certifications',
  projects: 'Projects',
  languages: 'Languages',
};

const ICONS: Record<CvPart, string> = {
  basic: 'matPersonOutline',
  contacts: 'matCallOutline',
  skills: 'matBuildOutline',
  experiences: 'matWorkOutline',
  educations: 'matSchoolOutline',
  certifications: 'matWorkspacePremiumOutline',
  projects: 'matFolderOpenOutline',
  languages: 'matTranslateOutline',
};

/** Upload a CV, review what the AI read from it, then add it to the profile. */
@Component({
  selector: 'app-cv-upload-dialog',
  imports: [Modal, NgIcon, TPipe],
  providers: [
    provideIcons({
      matBuildOutline,
      matCallOutline,
      matCheckOutline,
      matCloseOutline,
      matCloudUploadOutline,
      matDescriptionOutline,
      matFolderOpenOutline,
      matPersonOutline,
      matSchoolOutline,
      matStarsOutline,
      matTranslateOutline,
      matWorkOutline,
      matWorkspacePremiumOutline,
    }),
  ],
  templateUrl: './cv-upload-dialog.html',
  styleUrl: './cv-upload-dialog.scss',
})
export class CvUploadDialog {
  private profileService = inject(ProfileService);
  private destroyRef = inject(DestroyRef);

  /** Emitted after the profile changed. */
  applied = output<void>();
  closed = output<void>();

  readonly labels = LABELS;
  readonly icons = ICONS;
  file = signal<File | null>(null);
  busy = signal(false);
  error = signal('');
  /** The saved profile and the one read from the CV, once parsed. */
  result = signal<{ current: MyProfile; parsed: MyProfile } | null>(null);
  skipped = signal<ReadonlySet<CvPart>>(new Set());

  groups = computed(() => {
    const r = this.result();
    return r ? planCv(r.current, r.parsed).groups : [];
  });
  chosen = computed(() => new Set(this.groups().filter((g) => g.lines.length && !this.skipped().has(g.part)).map((g) => g.part)));
  /** Sections that have something new to add. */
  addable = computed(() => this.groups().filter((g) => g.lines.length));
  allChosen = computed(() => this.addable().length > 0 && this.chosen().size === this.addable().length);

  pick(files: FileList | null | undefined) {
    const file = files?.[0];
    if (!file || this.busy()) return;
    this.error.set('');
    if (!/\.(pdf|docx)$/i.test(file.name)) return this.error.set(tr('Use a PDF or DOCX file.'));
    if (file.size > MAX_SIZE) return this.error.set(tr('The CV must be 5 MB or smaller.'));
    this.file.set(file);
  }

  /** '2.7 KB' / '1.2 MB' */
  sizeLabel(file: File): string {
    return file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`;
  }

  drop(event: DragEvent) {
    event.preventDefault();
    this.pick(event.dataTransfer?.files);
  }

  parse() {
    const file = this.file();
    if (!file) return;
    this.busy.set(true);
    this.error.set('');
    this.profileService
      .parseCv(file)
      .pipe(
        switchMap((parsed) => this.profileService.getMine().pipe(switchMap((current) => [{ current, parsed }]))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (result) => {
          this.busy.set(false);
          this.result.set(result);
        },
        error: (err: HttpErrorResponse) => this.fail(err),
      });
  }

  toggle(part: CvPart) {
    this.skipped.update((set) => {
      const next = new Set(set);
      if (!next.delete(part)) next.add(part);
      return next;
    });
  }

  /** Ticks every section, or clears them all when every one is already ticked. */
  toggleAll() {
    this.skipped.set(this.allChosen() ? new Set(this.addable().map((g) => g.part)) : new Set());
  }

  apply() {
    const { parsed } = this.result()!;
    const parts = this.chosen();
    this.busy.set(true);
    this.error.set('');
    // The profile is read again, so a retry after a half-saved attempt adds nothing twice.
    this.profileService
      .getMine()
      .pipe(
        switchMap((current) => {
          const { patch, lists } = planCv(current, parsed, parts);
          const s = this.profileService;
          const saves: Observable<unknown>[] = [];
          if (Object.keys(patch).length) saves.push(s.patch(patch));
          if (lists.skills) saves.push(s.saveSkills(lists.skills));
          if (lists.experiences) saves.push(s.saveExperiences(lists.experiences));
          if (lists.educations) saves.push(s.saveEducations(lists.educations));
          if (lists.certifications) saves.push(s.saveCertifications(lists.certifications));
          if (lists.projects) saves.push(s.saveProjects(lists.projects));
          if (lists.languages) saves.push(s.saveLanguages(lists.languages));
          return saves.length ? concat(...saves).pipe(last()) : [null];
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.applied.emit(),
        error: (err: HttpErrorResponse) => this.fail(err),
      });
  }

  private fail(err: HttpErrorResponse) {
    this.busy.set(false);
    this.error.set(err.error?.message ? tr(err.error.message) : tr('Try again later.'));
  }
}
