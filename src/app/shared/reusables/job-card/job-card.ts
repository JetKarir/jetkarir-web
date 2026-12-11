import { TPipe } from '../../../core/i18n/t.pipe';
import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matBookmarkOutline, matLocationOnOutline, matStarsOutline } from '@ng-icons/material-symbols/outline';
import { matBookmarkFillOutline } from '@ng-icons/material-symbols/outline';
import { JobListItem } from '../../../core/models/interface/job.interface';
import { formatSalary, locationLabel } from '../../../core/utils/job-format';

/** One job in a list: logo, title, company, where, work mode, salary, match and a save toggle. */
@Component({
  selector: 'app-job-card',
  imports: [TPipe, RouterLink, NgIcon],
  providers: [provideIcons({ matBookmarkOutline, matBookmarkFillOutline, matLocationOnOutline, matStarsOutline })],
  templateUrl: './job-card.html',
  styleUrl: './job-card.scss',
})
export class JobCard {
  job = input.required<JobListItem>();
  /** Disables the save toggle while its request runs. */
  busy = input(false);
  toggleSave = output<JobListItem>();

  salary = computed(() => {
    const j = this.job();
    return j.isSalaryVisible ? formatSalary(j.salaryMin, j.salaryMax) : null;
  });
  where = computed(() => locationLabel(this.job().city, this.job().province));
  initial = computed(() => (this.job().company?.name ?? this.job().companyName ?? '?').charAt(0).toUpperCase());
}
