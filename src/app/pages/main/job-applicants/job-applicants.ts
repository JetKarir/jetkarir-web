import { ChatService } from '../../../core/services/main/chat/chat.service';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { forkJoin } from 'rxjs';
import { MessageService } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matArrowBackOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../core/i18n/t.pipe';
import { tr } from '../../../core/i18n/i18n.service';
import { JobService } from '../../../core/services/main/job/job.service';
import { Applicant, ApplicantStatus, JobDetail } from '../../../core/models/interface/job.interface';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { Select, SelectOption } from '../../../shared/reusables/select/select';

const STAGES: { value: ApplicantStatus; label: string }[] = [
  { value: 'APPLIED', label: 'Applied' },
  { value: 'PROCESSING', label: 'In review' },
  { value: 'SCREENING', label: 'Screening' },
  { value: 'ASSESSMENT', label: 'Assessment' },
  { value: 'INTERVIEW', label: 'Interview' },
  { value: 'OFFERED', label: 'Offer' },
  { value: 'HIRED', label: 'Hired' },
  { value: 'REJECTED', label: 'Not selected' },
];

/** The people who applied to one job, with a stage picker for the team's admins and recruiters. */
@Component({
  selector: 'app-job-applicants',
  imports: [TPipe, RouterLink, DatePipe, ToastModule, SkeletonModule, NgIcon, MainWidget, Select],
  providers: [MessageService, provideIcons({ matArrowBackOutline })],
  templateUrl: './job-applicants.html',
  styleUrl: './job-applicants.scss',
})
export class JobApplicantsPage {
  private jobService = inject(JobService);
  private toast = inject(MessageService);
  private chat = inject(ChatService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  readonly jobId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  job = signal<JobDetail | null>(null);
  applicants = signal<Applicant[]>([]);
  loading = signal(true);
  failed = signal(false);
  updating = signal<string | null>(null);

  readonly stageOptions: SelectOption[] = STAGES.map((s) => ({ value: s.value, label: tr(s.label) }));
  total = computed(() => this.applicants().length);

  constructor() {
    forkJoin({ job: this.jobService.getJobDetail(this.jobId), applicants: this.jobService.jobApplicants(this.jobId) })
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (r) => {
          this.job.set(r.job.data);
          this.applicants.set(r.applicants.data ?? []);
          this.loading.set(false);
        },
        error: () => {
          this.failed.set(true);
          this.loading.set(false);
        },
      });
  }

  initials(name: string) {
    return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  }

  message(applicationId: string) {
    this.chat.open(applicationId).subscribe({
      next: (c) => this.router.navigate(['/chat'], { queryParams: { c: c.id } }),
      error: (err: HttpErrorResponse) =>
        this.toast.add({ severity: 'error', summary: tr('Something went wrong'), detail: err.error?.message ?? tr('Try again later.') }),
    });
  }

  setStatus(applicant: Applicant, status: string) {
    if (status === applicant.status || this.updating()) return;
    this.updating.set(applicant.id);
    this.jobService.setApplicantStatus(this.jobId, applicant.id, status as ApplicantStatus).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.applicants.update((list) => list.map((a) => (a.id === applicant.id ? res.data : a)));
        this.updating.set(null);
        this.toast.add({ severity: 'success', summary: tr('Stage updated'), detail: applicant.fullName });
      },
      error: (err: HttpErrorResponse) => {
        this.updating.set(null);
        this.toast.add({ severity: 'error', summary: tr('Something went wrong'), detail: err.error?.message ?? tr('Try again later.') });
      },
    });
  }
}
