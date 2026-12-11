import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { Component, DestroyRef, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { DatePipe, isPlatformBrowser } from '@angular/common';
import { map, switchMap, tap, catchError, filter, of } from 'rxjs';
import { PublicJobService } from '../../../core/services/main/landing/public-job.service';
import { CatalogService } from '../../../core/services/main/catalog/catalog.service';
import { ProfileService } from '../../../core/services/main/profile/profile.service';
import { isJobId } from '../../../core/utils/job-ref';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matArrowBackOutline, matBookmarkOutline, matLocationOnOutline } from '@ng-icons/material-symbols/outline';
import { matBookmarkFillOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../core/i18n/t.pipe';
import { tr } from '../../../core/i18n/i18n.service';
import { PostService } from '../../../core/services/main/post/post.service';
import { formatBody } from '../../../shared/reusables/post-card/format';
import { JobService } from '../../../core/services/main/job/job.service';
import { JobDetail } from '../../../core/models/interface/job.interface';
import { formatSalary, locationLabel } from '../../../core/utils/job-format';
import { Modal } from '../../../shared/reusables/modal/modal';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { Back } from '../../../shared/directives/back';

/** A job's page: the full description, save it, and apply. */
@Component({
  selector: 'app-job-detail',
  imports: [Back, Skeleton, TPipe, RouterLink, DatePipe, ToastModule, NgIcon, MainWidget, Modal, FormsModule],
  providers: [MessageService, provideIcons({ matArrowBackOutline, matBookmarkOutline, matBookmarkFillOutline, matLocationOnOutline })],
  templateUrl: './job-detail.html',
  styleUrl: './job-detail.scss',
})
export class JobDetailPage {
  readonly format = formatBody;
  private jobService = inject(JobService);
  private postService = inject(PostService);
  private toast = inject(MessageService);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private publicJobs = inject(PublicJobService);
  private catalog = inject(CatalogService);
  private profile = inject(ProfileService);
  adding = signal<string | null>(null);
  private browser = isPlatformBrowser(inject(PLATFORM_ID));

  job = signal<JobDetail | null>(null);
  loading = signal(true);
  notFound = signal(false);
  applying = signal(false);
  saving = signal(false);
  managing = signal(false);
  applyOpen = signal(false);
  deleteOpen = signal(false);
  coverLetter = signal('');

  salary = computed(() => {
    const j = this.job();
    return j && j.isSalaryVisible ? formatSalary(j.salaryMin, j.salaryMax, j.salaryPeriod) : null;
  });
  where = computed(() => locationLabel(this.job()?.city, this.job()?.province));

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(
        map((p) => p.get('id') ?? ''),
        // the server has no session to read the job with; it only sends the skeleton
        filter(() => this.browser),
        tap(() => {
          this.loading.set(true);
          this.notFound.set(false);
        }),
        switchMap((id) =>
          // a shared link carries the slug of the public page instead of the id
          (isJobId(id) ? of(id) : this.publicJobs.get(id).pipe(map((j) => j.id))).pipe(
            switchMap((jobId) => this.jobService.getJobDetail(jobId)),
            map((res) => res.data),
            catchError((err: HttpErrorResponse) => {
              this.notFound.set(err.status === 404 || err.status === 400);
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((job) => {
        this.job.set(job);
        this.loading.set(false);
        // coming back from the payment page: ask how the payment ended
        if (job?.ad?.status === 'PENDING') this.checkPayment();
      });
  }

  /** Puts a skill the job asks for on the profile, then reads the job again for the new match. */
  addToProfile(name: string) {
    const job = this.job();
    if (!job || this.adding()) return;
    this.adding.set(name);
    this.catalog
      .addSkill(name)
      .pipe(
        switchMap((skill) =>
          this.profile.getMine().pipe(
            switchMap((me) =>
              me.skills.some((s) => s.skillId === skill.id)
                ? of(null)
                : this.profile.saveSkills([...me.skills, { skillId: skill.id, name: skill.name }]),
            ),
          ),
        ),
        switchMap(() => this.jobService.getJobDetail(job.id)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (res) => {
          this.job.set(res.data);
          this.adding.set(null);
          this.toast.add({ severity: 'success', summary: tr('Added to your profile') });
        },
        error: (err: HttpErrorResponse) => {
          this.adding.set(null);
          this.fail(err);
        },
      });
  }

  checkPayment(announce = false) {
    const job = this.job();
    if (!job?.ad || this.managing()) return;
    this.managing.set(true);
    this.postService
      .syncAd(job.ad.id)
      .pipe(
        switchMap(() => this.jobService.getJobDetail(job.id)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (res) => {
          this.job.set(res.data);
          this.managing.set(false);
          if (announce && res.data.ad?.status === 'PENDING') this.toast.add({ severity: 'info', summary: tr('Payment not received yet') });
        },
        error: (err: HttpErrorResponse) => {
          this.managing.set(false);
          if (announce) this.fail(err);
        },
      });
  }

  /** The team's page, or the person's profile when they hire in their own name. */
  companyLink(job: JobDetail): string[] {
    const username = job.company?.username ?? '';
    return job.postingType === 'PERSONAL_HIRING' ? ['/@' + username] : ['/teams', username];
  }

  openApply() {
    const job = this.job();
    if (!job || job.hasApplied || job.status !== 'PUBLISHED') return;
    this.coverLetter.set('');
    this.applyOpen.set(true);
  }

  apply() {
    const job = this.job();
    if (!job || this.applying() || job.hasApplied) return;
    this.applying.set(true);
    this.jobService
      .applyJob(job.id, { sourceCode: 'MANUAL', consentAiProcessing: false, coverLetter: this.coverLetter().trim() || undefined })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.job.update((j) => (j ? { ...j, hasApplied: true } : j));
          this.applying.set(false);
          this.applyOpen.set(false);
          this.toast.add({ severity: 'success', summary: tr('Application sent'), detail: job.title });
        },
        error: (err: HttpErrorResponse) => {
          this.applying.set(false);
          this.toast.add({ severity: 'error', summary: tr('Could not apply'), detail: err.error?.message ?? tr('Try again later.') });
        },
      });
  }

  /** Publishes a draft, closes a published job, or reopens a closed one. */
  toggleStatus() {
    const job = this.job();
    if (!job || this.managing()) return;
    this.managing.set(true);
    this.jobService.setJobStatus(job.id, job.status === 'PUBLISHED' ? 'CLOSED' : 'PUBLISHED').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.job.set(res.data);
        this.managing.set(false);
        this.toast.add({ severity: 'success', summary: res.data.status === 'CLOSED' ? tr('Job closed') : job.status === 'DRAFT' ? tr('Job published') : tr('Job reopened') });
      },
      error: (err: HttpErrorResponse) => this.fail(err),
    });
  }

  remove() {
    const job = this.job();
    if (!job || this.managing()) return;
    this.managing.set(true);
    this.jobService.deleteJob(job.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.managing.set(false);
        this.router.navigate(this.companyLink(job));
      },
      error: (err: HttpErrorResponse) => {
        this.deleteOpen.set(false);
        this.fail(err);
      },
    });
  }

  private fail(err: HttpErrorResponse) {
    this.managing.set(false);
    this.toast.add({ severity: 'error', summary: tr('Something went wrong'), detail: err.error?.message ?? tr('Try again later.') });
  }

  toggleSave() {
    const job = this.job();
    if (!job || this.saving()) return;
    this.saving.set(true);
    const request = job.isSaved ? this.jobService.unsaveJob(job.id) : this.jobService.saveJob(job.id);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.job.update((j) => (j ? { ...j, isSaved: !job.isSaved } : j));
        this.saving.set(false);
      },
      error: () => {
        this.saving.set(false);
        this.toast.add({ severity: 'error', summary: tr('Could not update saved jobs'), detail: tr('Try again later.') });
      },
    });
  }

  /** Lines of a multi-line text field, for the bullet lists. */
  lines(text?: string | null): string[] {
    return (text ?? '').split('\n').map((l) => l.replace(/^[-•*]\s*/, '').trim()).filter(Boolean);
  }
}
