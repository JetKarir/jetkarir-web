import { TPipe } from '../../../../../core/i18n/t.pipe';
import { tr } from '../../../../../core/i18n/i18n.service';
import { Component, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, debounceTime, distinctUntilChanged, switchMap, of } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matCheckOutline, matCloseOutline, matStarsOutline } from '@ng-icons/material-symbols/outline';
import { Modal } from '../../../../../shared/reusables/modal/modal';
import { ProfileService } from '../../../../../core/services/main/profile/profile.service';
import { CatalogService } from '../../../../../core/services/main/catalog/catalog.service';
import { MyProfile, Skill, SkillSearchResult } from '../../../../../core/models/interface/profile.interface';
import { aiError } from '../../ai-suggest';

const MAX_SKILLS = 50;

@Component({
  selector: 'app-skills-dialog',
  imports: [TPipe, Modal, NgIcon],
  providers: [provideIcons({ matCheckOutline, matCloseOutline, matStarsOutline })],
  templateUrl: './skills-dialog.html',
  styleUrl: './skills-dialog.scss',
})
export class SkillsDialog {
  private profileService = inject(ProfileService);
  private catalog = inject(CatalogService);
  private query$ = new Subject<string>();

  skills = input.required<Skill[]>();
  /** Saved profile, to tell whether the AI has anything to go on. */
  aiProfile = input<Partial<MyProfile>>({});

  saved = output<void>();
  closed = output<void>();

  selected = signal<Skill[]>([]);
  results = signal<SkillSearchResult[]>([]);
  /** AI suggestions shown as dashed chips; clicking one adds it. */
  suggestions = signal<{ id: number; name: string }[]>([]);
  query = signal('');
  saving = signal(false);
  aiBusy = signal(false);
  creating = signal(false);
  error = signal('');

  constructor() {
    this.query$
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((q) => (q.trim().length >= 1 ? this.catalog.searchSkills(q.trim()) : of([]))),
        takeUntilDestroyed(),
      )
      .subscribe((results) => this.results.set(results.filter((r) => !this.has(r.id))));
  }

  ngOnInit() {
    this.selected.set([...this.skills()]);
  }

  private has(id: number) {
    return this.selected().some((s) => s.skillId === id);
  }

  search(value: string) {
    this.query.set(value);
    this.query$.next(value);
  }

  /** Exact spelling of the query among the results, so "Tambah" is only offered for what is new. */
  canCreate() {
    const q = this.query().trim().toLowerCase();
    return q.length > 0 && !this.results().some((r) => r.name.toLowerCase() === q) && !this.selected().some((s) => s.name.toLowerCase() === q);
  }

  /** A skill that is not in the list yet is added as a new one; it is checked by an admin later. */
  create() {
    const name = this.query().trim();
    if (!name || this.creating() || !this.canCreate()) return;
    this.creating.set(true);
    this.error.set('');
    this.catalog.addSkill(name).subscribe({
      next: (skill) => {
        this.creating.set(false);
        this.add(skill);
        this.search('');
      },
      error: (err: HttpErrorResponse) => {
        this.creating.set(false);
        this.error.set(err.error?.message ?? tr('Gagal menambah skill, coba lagi.'));
      },
    });
  }

  add(skill: { id: number; name: string }) {
    if (this.has(skill.id)) return;
    if (this.selected().length >= MAX_SKILLS) {
      this.error.set(tr('Maksimal {n} skill.', { n: MAX_SKILLS }));
      return;
    }
    this.selected.update((list) => [...list, { skillId: skill.id, name: skill.name }]);
    this.results.update((list) => list.filter((r) => r.id !== skill.id));
    this.suggestions.update((list) => list.filter((r) => r.id !== skill.id));
  }

  /** Enter adds the best match of the search. */
  addFirst(event: Event) {
    event.preventDefault();
    const first = this.results()[0];
    if (first) this.add(first);
    else this.create();
  }

  remove(skill: Skill) {
    this.selected.update((list) => list.filter((s) => s.skillId !== skill.skillId));
  }

  suggest() {
    this.error.set('');
    const profile = this.aiProfile();
    if (!profile.headline && !profile.experiences?.length && !profile.educations?.length) {
      this.error.set(tr('Isi title, pengalaman, atau pendidikan dulu.'));
      return;
    }
    this.aiBusy.set(true);
    this.profileService.suggest('skills').subscribe({
      next: (res) => {
        this.aiBusy.set(false);
        this.suggestions.set(
          (res.skills ?? []).filter((s) => !this.has(s.skillId)).map((s) => ({ id: s.skillId, name: s.name })),
        );
      },
      error: (err: HttpErrorResponse) => {
        this.aiBusy.set(false);
        this.error.set(aiError(err));
      },
    });
  }

  save() {
    this.saving.set(true);
    this.error.set('');
    this.profileService.saveSkills(this.selected()).subscribe({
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
