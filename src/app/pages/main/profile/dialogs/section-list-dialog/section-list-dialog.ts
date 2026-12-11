import { TPipe } from '../../../../../core/i18n/t.pipe';
import { tr } from '../../../../../core/i18n/i18n.service';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CdkDragDrop, CdkDrag, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matAddOutline, matCheckOutline, matKeyboardArrowDownOutline, matKeyboardArrowUpOutline, matDeleteOutline, matDragIndicatorOutline, matStarsOutline } from '@ng-icons/material-symbols/outline';
import { monthOptions, yearOptions } from '../../../../../shared/utils/profile-format';
import { Select } from '../../../../../shared/reusables/select/select';
import { Modal } from '../../../../../shared/reusables/modal/modal';
import { ProfileService } from '../../../../../core/services/main/profile/profile.service';
import { FieldDef, Item, SectionConfig } from '../../section-configs';
import { Replaced, aiError, replaced } from '../../ai-suggest';

interface Row {
  key: number;
  data: Item;
  /** Month/year picks of a date that is not complete yet (the stored date needs both). */
  parts: Record<string, { m: string; y: string }>;
}

const MIN_TEXT = 2; // the API rejects shorter required texts

/**
 * One dialog for every list section (experience, education, certification, project, language):
 * add, edit, delete and drag to reorder; the array order is saved as the display order.
 */
@Component({
  selector: 'app-section-list-dialog',
  imports: [TPipe, Modal, Select, NgIcon, CdkDropList, CdkDrag, CdkDragHandle],
  providers: [
    provideIcons({ matAddOutline, matCheckOutline, matKeyboardArrowDownOutline, matKeyboardArrowUpOutline, matDeleteOutline, matDragIndicatorOutline, matStarsOutline }),
  ],
  templateUrl: './section-list-dialog.html',
  styleUrl: './section-list-dialog.scss',
})
export class SectionListDialog {
  private profileService = inject(ProfileService);
  private nextKey = 0;

  config = input.required<SectionConfig>();
  items = input.required<object[]>();

  saved = output<void>();
  closed = output<void>();

  rows = signal<Row[]>([]);
  openKey = signal<number | null>(null);
  saving = signal(false);
  error = signal('');
  aiBusyKey = signal<number | null>(null);
  /** Why a suggestion could not be made, per row. */
  aiNotes = signal<Record<number, string>>({});
  /** Text a suggestion replaced, per row. */
  undo: Record<number, Replaced> = {};
  submitted = signal(false);

  title = computed(() => `Edit ${this.config().title}`);

  ngOnInit() {
    const rows = this.items().map((data) => this.row({ ...(data as Item) }));
    this.rows.set(rows);
    // A section without items opens straight into its first blank form.
    if (!rows.length) this.add();
  }

  private row(data: Item): Row {
    return { key: this.nextKey++, data, parts: {} };
  }

  add() {
    const row = this.row(this.config().blank());
    this.rows.update((rows) => [...rows, row]);
    this.openKey.set(row.key);
  }

  remove(row: Row) {
    this.rows.update((rows) => rows.filter((r) => r !== row));
  }

  toggle(row: Row) {
    this.openKey.set(this.openKey() === row.key ? null : row.key);
  }

  drop(event: CdkDragDrop<Row[]>) {
    const rows = [...this.rows()];
    moveItemInArray(rows, event.previousIndex, event.currentIndex);
    this.rows.set(rows);
  }

  set(row: Row, key: string, value: string | boolean | null) {
    const period = this.config().period;
    row.data[key] = value === '' ? null : value;
    // the reason a suggestion was refused no longer holds once the box changes
    if (this.aiNotes()[row.key]) this.setNote(row, '');
    // Ongoing items have no end date.
    if (period && key === period.current && value) {
      row.data[period.end] = null;
      delete row.parts[period.end];
    }
    this.rows.update((rows) => [...rows]);
  }

  /** Month ('01'..'12') or year of a date field; a half-picked date is kept in `parts`. */
  datePart(row: Row, key: string, part: 'm' | 'y'): string {
    const picked = row.parts[key];
    if (picked) return picked[part];
    const value = (row.data[key] as string) ?? '';
    return part === 'm' ? value.slice(5, 7) : value.slice(0, 4);
  }

  setDatePart(row: Row, key: string, part: 'm' | 'y', value: string) {
    const picked = { m: this.datePart(row, key, 'm'), y: this.datePart(row, key, 'y'), [part]: value };
    row.parts[key] = picked;
    this.set(row, key, picked.m && picked.y ? `${picked.y}-${picked.m}-01` : null);
  }

  readonly dateParts = [
    { key: 'm' as const, label: '{label} (Bulan)' },
    { key: 'y' as const, label: '{label} (Tahun)' },
  ];

  readonly monthOptions = monthOptions();
  readonly yearOptions = yearOptions(1960, new Date().getFullYear() + 10);

  isVisible(row: Row, field: FieldDef): boolean {
    const period = this.config().period;
    return !(period && field.key === period.end && row.data[period.current]);
  }

  /** Validation message for a field of a row, '' when valid. */
  errorFor(row: Row, field: FieldDef): string {
    const value = (row.data[field.key] as string) ?? '';
    const period = this.config().period;
    if (field.required && field.type === 'month' && !value) return tr('Wajib diisi');
    if (field.required && field.type === 'text' && value.trim().length < MIN_TEXT) return tr('Minimal {n} karakter', { n: MIN_TEXT });
    if (period && field.key === period.end && !row.data[period.current]) {
      const start = row.data[period.start] as string;
      if (period.endRequired && !value) return tr('Wajib diisi, atau centang masih berjalan');
      if (value && start && value < start) return tr('Tidak boleh sebelum tanggal mulai');
    }
    if (field.key === 'expiryDate' && value && (row.data['issueDate'] as string) > value) {
      return tr('Tidak boleh sebelum tanggal terbit');
    }
    return '';
  }

  rowHasError(row: Row): boolean {
    return this.config().fields.some((f) => this.isVisible(row, f) && this.errorFor(row, f));
  }

  hasError = computed(() => this.rows().some((r) => this.rowHasError(r)));

  save() {
    this.submitted.set(true);
    this.error.set('');
    const invalid = this.rows().find((r) => this.rowHasError(r));
    if (invalid) {
      this.openKey.set(invalid.key);
      return;
    }

    this.saving.set(true);
    this.config()
      .save(this.profileService, this.rows().map((r) => this.clean(r.data)))
      .subscribe({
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

  /** Drops empty strings so the API gets null, and trims text. */
  private clean(data: Item): Item {
    const out: Item = {};
    for (const [key, value] of Object.entries(data)) {
      out[key] = typeof value === 'string' ? value.trim() || null : value;
    }
    return out;
  }

  generate(row: Row) {
    const cfg = this.config();
    if (!cfg.aiTarget) return;
    this.setNote(row, '');
    const item = this.clean(row.data);
    const missing = (cfg.aiNeeds ?? []).filter((key) => String(item[key] ?? '').length < MIN_TEXT);
    if (missing.length) {
      const labels = missing.map((key) => tr(cfg.fields.find((f) => f.key === key)!.label));
      this.setNote(row, tr('Isi dulu: {fields}.', { fields: labels.join(', ') }));
      return;
    }
    this.aiBusyKey.set(row.key);
    this.profileService.suggest(cfg.aiTarget, item).subscribe({
      next: (res) => {
        this.aiBusyKey.set(null);
        if (!res.description) return;
        this.undo[row.key] = replaced(this.undo[row.key], String(row.data['description'] ?? ''), res.description);
        this.set(row, 'description', res.description);
      },
      error: (err: HttpErrorResponse) => {
        this.aiBusyKey.set(null);
        this.setNote(row, aiError(err));
      },
    });
  }

  restore(row: Row) {
    const mine = this.undo[row.key]?.mine ?? '';
    delete this.undo[row.key];
    this.set(row, 'description', mine);
  }

  private setNote(row: Row, text: string) {
    this.aiNotes.update((notes) => ({ ...notes, [row.key]: text }));
  }
}
