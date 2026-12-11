import { Component, effect, inject, input, signal } from '@angular/core';
import { SkeletonModule } from 'primeng/skeleton';
import { TPipe } from '../../../core/i18n/t.pipe';
import { JobListItem } from '../../../core/models/interface/job.interface';
import { JobService } from '../../../core/services/main/job/job.service';
import { HiringGrid } from '../hiring-grid/hiring-grid';

/** The jobs a person posted in their own name (the profile's Hiring tab). */
@Component({
  selector: 'app-hiring-list',
  imports: [TPipe, SkeletonModule, HiringGrid],
  template: `
    @if (loading()) {
      <div aria-busy="true"><p-skeleton height="6rem" /></div>
    } @else if (failed()) {
      <p class="hl__state">{{ 'Could not load the jobs, try again later.' | t }}</p>
    } @else {
      <app-hiring-grid [jobs]="jobs()" [manage]="manage()" [createLink]="manage() ? '/jobs/new' : null" />
    }
  `,
  styles: `
    :host { display: block; }
    .hl__state { margin: 0; padding: 2rem 0; text-align: center; font-size: 0.875rem; color: #45464f; }
  `,
})
export class HiringList {
  private jobService = inject(JobService);

  author = input.required<string>();
  /** My own list: status chips, filter, and cards that open the manage page. */
  manage = input(false);
  jobs = signal<JobListItem[]>([]);
  loading = signal(true);
  failed = signal(false);

  constructor() {
    effect((onCleanup) => {
      this.loading.set(true);
      this.failed.set(false);
      const request = this.jobService.profileJobs(this.author()).subscribe({
        next: (res) => {
          this.jobs.set(res.data ?? []);
          this.loading.set(false);
        },
        error: () => {
          this.failed.set(true);
          this.loading.set(false);
        },
      });
      onCleanup(() => request.unsubscribe());
    });
  }
}
