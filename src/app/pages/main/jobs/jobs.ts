import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, startWith } from 'rxjs';
import { MessageService } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matSearchOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../core/i18n/t.pipe';
import { tr } from '../../../core/i18n/i18n.service';
import { JobService } from '../../../core/services/main/job/job.service';
import { JobListItem, JobSearchParams, MasterItem } from '../../../core/models/interface/job.interface';
import { JobCard } from '../../../shared/reusables/job-card/job-card';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';

const PAGE_SIZE = 10;

/** Explore: search the published jobs, narrow by work mode, sort, and save the ones you like. */
@Component({
  selector: 'app-jobs',
  imports: [TPipe, ReactiveFormsModule, ToastModule, SkeletonModule, NgIcon, JobCard, MainWidget],
  providers: [MessageService, provideIcons({ matSearchOutline })],
  templateUrl: './jobs.html',
  styleUrl: './jobs.scss',
})
export class JobsPage {
  private jobService = inject(JobService);
  private toast = inject(MessageService);
  private destroyRef = inject(DestroyRef);

  query = new FormControl('', { nonNullable: true });
  sort = signal<NonNullable<JobSearchParams['sort']>>('newest');
  workModes = signal<MasterItem[]>([]);
  selectedModes = signal<number[]>([]);

  jobs = signal<JobListItem[]>([]);
  total = signal(0);
  page = signal(1);
  loading = signal(true);
  loadingMore = signal(false);
  failed = signal(false);
  savingId = signal<string | null>(null);

  readonly sorts: { value: NonNullable<JobSearchParams['sort']>; label: string }[] = [
    { value: 'newest', label: 'Newest' },
    { value: 'match_score', label: 'Best match' },
    { value: 'salary', label: 'Highest salary' },
  ];

  constructor() {
    this.jobService.getMasterData('work-modes').pipe(takeUntilDestroyed()).subscribe({
      next: (res) => this.workModes.set(res.data ?? []),
    });
    this.query.valueChanges
      .pipe(startWith(this.query.value), debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.load());
  }

  setSort(value: NonNullable<JobSearchParams['sort']>) {
    this.sort.set(value);
    this.load();
  }

  toggleMode(id: number) {
    this.selectedModes.update((list) => (list.includes(id) ? list.filter((m) => m !== id) : [...list, id]));
    this.load();
  }

  private params(page: number): JobSearchParams {
    return {
      q: this.query.value.trim() || undefined,
      workModeIds: this.selectedModes(),
      sort: this.sort(),
      page,
      limit: PAGE_SIZE,
    };
  }

  /** Starts over from page 1 (new query, filter or sort). */
  load() {
    this.loading.set(true);
    this.failed.set(false);
    this.jobService.searchJobs(this.params(1)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.jobs.set(res.data ?? []);
        this.total.set(res.meta?.total ?? res.data?.length ?? 0);
        this.page.set(1);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  loadMore() {
    this.loadingMore.set(true);
    const next = this.page() + 1;
    this.jobService.searchJobs(this.params(next)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.jobs.update((list) => [...list, ...(res.data ?? [])]);
        this.page.set(next);
        this.loadingMore.set(false);
      },
      error: () => this.loadingMore.set(false),
    });
  }

  toggleSave(job: JobListItem) {
    this.savingId.set(job.id);
    const request = job.isSaved ? this.jobService.unsaveJob(job.id) : this.jobService.saveJob(job.id);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.jobs.update((list) => list.map((j) => (j.id === job.id ? { ...j, isSaved: !job.isSaved } : j)));
        this.savingId.set(null);
      },
      error: () => {
        this.savingId.set(null);
        this.toast.add({ severity: 'error', summary: tr('Could not update saved jobs'), detail: tr('Try again later.') });
      },
    });
  }
}
