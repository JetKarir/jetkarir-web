import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { TPipe } from '../../../core/i18n/t.pipe';
import { tr } from '../../../core/i18n/i18n.service';
import { JobService } from '../../../core/services/main/job/job.service';
import { JobListItem, SavedJob } from '../../../core/models/interface/job.interface';
import { JobCard } from '../../../shared/reusables/job-card/job-card';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';

/** Saved jobs: everything bookmarked, newest first; removing one takes it off the list. */
import { PostList } from '../../../shared/reusables/post-list/post-list';

@Component({
  selector: 'app-saved',
  imports: [PostList, TPipe, RouterLink, ToastModule, SkeletonModule, JobCard, MainWidget],
  providers: [MessageService],
  templateUrl: './saved.html',
  styleUrl: './saved.scss',
})
export class SavedPage {
  tab = signal<'jobs' | 'posts'>('jobs');
  private jobService = inject(JobService);
  private toast = inject(MessageService);
  private destroyRef = inject(DestroyRef);

  saved = signal<SavedJob[]>([]);
  loading = signal(true);
  failed = signal(false);
  busyId = signal<string | null>(null);

  constructor() {
    this.jobService.savedJobs().pipe(takeUntilDestroyed()).subscribe({
      next: (res) => {
        this.saved.set(res.data ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  remove(job: JobListItem) {
    this.busyId.set(job.id);
    this.jobService.unsaveJob(job.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saved.update((list) => list.filter((s) => s.jobId !== job.id));
        this.busyId.set(null);
      },
      error: () => {
        this.busyId.set(null);
        this.toast.add({ severity: 'error', summary: tr('Could not update saved jobs'), detail: tr('Try again later.') });
      },
    });
  }
}
