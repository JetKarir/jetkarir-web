import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, of, switchMap } from 'rxjs';
import { TPipe } from '../../../core/i18n/t.pipe';
import { Region } from '../../../core/models/interface/job.interface';
import { JobService } from '../../../core/services/main/job/job.service';
import { Modal } from '../modal/modal';
import { Select } from '../select/select';

export interface OpportunityChoice {
  place: Region | null;
  /** A work mode id as text; empty for every type. */
  mode: string;
}

const label = (r: Region) => (r.province ? `${r.name}, ${r.province}` : r.name);

/** Where and how the jobs of a list should be: the filter of Home and Explore. */
@Component({
  selector: 'app-opportunity-filter',
  imports: [TPipe, Modal, Select],
  template: `
    <app-modal title="Filter opportunities" [width]="width()" [plain]="true" (closed)="closed.emit()">
      <div class="of">
        <label for="filter-place">{{ 'Location' | t }}</label>
        <app-select inputId="filter-place" [searchable]="true" [external]="true" [clearable]="true" (searched)="search($event)" [options]="regionOptions()" [selectedText]="placeText()" [value]="draftPlace()?.code ?? ''" (changed)="pick($event)" [placeholder]="'All locations' | t" />
        <label for="filter-mode">{{ 'Workplace Type' | t }}</label>
        <app-select inputId="filter-mode" [options]="modes()" [value]="draftMode()" (changed)="draftMode.set($event)" [placeholder]="'All types' | t" />
        <button type="button" class="of__apply" (click)="apply()">{{ 'Apply filter' | t }}</button>
      </div>
    </app-modal>
  `,
  styles: `
    .of {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;

      label {
        font-size: 0.8125rem;
        font-weight: 600;
      }
    }

    .of__apply {
      align-self: flex-start;
      margin-top: 0.75rem;
      padding: 0.625rem 0.875rem;
      border: 0;
      border-radius: 12px;
      background: #fdc003;
      color: #261a00;
      font: inherit;
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
    }
  `,
})
export class OpportunityFilter {
  private jobs = inject(JobService);

  place = input<Region | null>(null);
  mode = input('');
  /** Home's dialog is wider than Explore's. */
  width = input('448px');
  applied = output<OpportunityChoice>();
  closed = output<void>();

  draftPlace = linkedSignal(() => this.place());
  draftMode = linkedSignal(() => this.mode());
  regions = signal<Region[]>([]);
  modes = signal<{ value: string; label: string }[]>([]);
  regionOptions = computed(() => this.regions().map((r) => ({ value: r.code, label: label(r) })));
  placeText = computed(() => (this.draftPlace() ? label(this.draftPlace()!) : ''));
  private query = new Subject<string>();

  constructor() {
    this.query
      .pipe(
        debounceTime(200),
        switchMap((q) => this.jobs.regions(q).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(),
      )
      .subscribe((res) => this.regions.set(res?.data ?? []));
    this.jobs
      .getMasterData('work-modes')
      .pipe(catchError(() => of(null)), takeUntilDestroyed())
      .subscribe((res) => this.modes.set([{ value: '', label: 'All types' }, ...(res?.data ?? []).map((m) => ({ value: String(m.id), label: m.name }))]));
  }

  search(q: string) {
    this.query.next(q.trim());
  }

  pick(code: string) {
    this.draftPlace.set(this.regions().find((r) => r.code === code) ?? null);
  }

  apply() {
    this.applied.emit({ place: this.draftPlace(), mode: this.draftMode() });
  }
}

/** The query parameters a choice stands for. */
export function choiceParams({ place, mode }: OpportunityChoice) {
  return {
    // a province has no province above it
    city: place?.province ? place.name : undefined,
    province: place && !place.province ? place.name : undefined,
    workModeIds: mode ? [Number(mode)] : undefined,
  };
}
