import { ChatService } from '../../../core/services/main/chat/chat.service';
import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { tr } from '../../../core/i18n/i18n.service';
import { Modal } from '../../../shared/reusables/modal/modal';
import { DatePipe } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SkeletonModule } from 'primeng/skeleton';
import { TPipe } from '../../../core/i18n/t.pipe';
import { JobService } from '../../../core/services/main/job/job.service';
import { Application, ApplicationStatus } from '../../../core/models/interface/application.interface';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  APPLIED: 'Applied',
  PROCESSING: 'In review',
  SCREENING: 'Screening',
  ASSESSMENT: 'Assessment',
  INTERVIEW: 'Interview',
  OFFERED: 'Offer',
  HIRED: 'Hired',
  REJECTED: 'Not selected',
  WITHDRAWN: 'Withdrawn',
};

/** My applications: every job applied to with where it stands. */
@Component({
  selector: 'app-applications',
  imports: [TPipe, RouterLink, DatePipe, SkeletonModule, MainWidget, ToastModule, Modal],
  providers: [MessageService],
  templateUrl: './applications.html',
  styleUrl: './applications.scss',
})
export class ApplicationsPage {
  private jobService = inject(JobService);
  private toast = inject(MessageService);
  private chat = inject(ChatService);
  private router = inject(Router);

  applications = signal<Application[]>([]);
  loading = signal(true);
  failed = signal(false);
  withdrawing = signal<Application | null>(null);
  busy = signal(false);

  constructor() {
    this.jobService.myApplications().pipe(takeUntilDestroyed()).subscribe({
      next: (res) => {
        this.applications.set(res.data ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  canWithdraw(status: ApplicationStatus) {
    return status !== 'HIRED' && status !== 'REJECTED' && status !== 'WITHDRAWN';
  }

  message(applicationId: string) {
    this.chat.open(applicationId).subscribe({
      next: (c) => this.router.navigate(['/chat'], { queryParams: { c: c.id } }),
      error: (err: HttpErrorResponse) =>
        this.toast.add({ severity: 'error', summary: tr('Something went wrong'), detail: err.error?.message ?? tr('Try again later.') }),
    });
  }

  withdraw() {
    const app = this.withdrawing();
    if (!app || this.busy()) return;
    this.busy.set(true);
    this.jobService.withdrawApplication(app.id).subscribe({
      next: () => {
        this.applications.update((list) => list.map((a) => (a.id === app.id ? { ...a, status: 'WITHDRAWN' as ApplicationStatus } : a)));
        this.busy.set(false);
        this.withdrawing.set(null);
        this.toast.add({ severity: 'success', summary: tr('Application withdrawn'), detail: app.jobTitle });
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.withdrawing.set(null);
        this.toast.add({ severity: 'error', summary: tr('Something went wrong'), detail: err.error?.message ?? tr('Try again later.') });
      },
    });
  }

  label(status: ApplicationStatus) {
    return STATUS_LABEL[status] ?? status;
  }

  /** Colour family of a status badge. */
  tone(status: ApplicationStatus) {
    if (status === 'HIRED' || status === 'OFFERED') return 'good';
    if (status === 'REJECTED' || status === 'WITHDRAWN') return 'bad';
    return 'neutral';
  }
}
