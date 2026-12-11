import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matArrowBackOutline, matSearchOutline } from '@ng-icons/material-symbols/outline';
import { SkeletonModule } from 'primeng/skeleton';
import { forkJoin } from 'rxjs';
import { TPipe } from '../../../core/i18n/t.pipe';
import { Applicant, JobDetail, JobStats } from '../../../core/models/interface/job.interface';
import { JobService } from '../../../core/services/main/job/job.service';
import { jobState } from '../../../shared/reusables/hiring-grid/hiring-grid';
import { initials, tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';

/** How one of my job postings is doing, and who applied (/jobs/:id/manage). */
@Component({
  selector: 'app-job-manage',
  imports: [RouterLink, NgIcon, TPipe, SkeletonModule, MainWidget],
  providers: [provideIcons({ matArrowBackOutline, matSearchOutline })],
  templateUrl: './job-manage.html',
  styleUrls: ['../../../shared/styles/edit-page.scss', '../post-manage/post-manage.scss'],
})
export class JobManagePage {
  private jobs = inject(JobService);

  job = signal<JobDetail | null>(null);
  stats = signal<JobStats | null>(null);
  applicants = signal<Applicant[]>([]);
  loading = signal(true);
  failed = signal(false);
  tab = signal<'dashboard' | 'applied'>('dashboard');
  query = signal('');
  initials = initials;
  tint = tint;

  state = computed(() => (this.job() ? jobState(this.job()!) : 'Draft'));

  /** Bars of the last 7 days, as a share of the busiest one. */
  chart = computed(() => {
    const days = this.stats()?.days ?? [];
    const top = Math.max(1, ...days.map((d) => d.applications));
    return days.map((d) => ({
      ...d,
      height: Math.round((d.applications / top) * 100),
      label: new Date(`${d.date}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short' }),
    }));
  });

  people = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.applicants().filter((p) => `${p.fullName} ${p.username ?? ''} ${p.headline ?? ''}`.toLowerCase().includes(q));
  });

  private id = '';

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((params) => {
        this.id = params.get('id') ?? '';
        this.load();
      });
  }

  load() {
    this.loading.set(true);
    this.failed.set(false);
    forkJoin({
      job: this.jobs.getJobDetail(this.id),
      stats: this.jobs.jobStats(this.id),
      applicants: this.jobs.jobApplicants(this.id),
    }).subscribe({
      next: (r) => {
        this.job.set(r.job.data);
        this.stats.set(r.stats.data);
        this.applicants.set(r.applicants.data ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.failed.set(true);
      },
    });
  }
}
