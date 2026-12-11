import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  matBlockOutline, matDomainOutline, matEventOutline, matFlagOutline, matGroupOutline, matHowToRegOutline, matLocationOnOutline,
  matMoreVertOutline, matPaymentsOutline, matScheduleOutline, matVerifiedOutline, matWorkHistoryOutline,
} from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../core/i18n/t.pipe';
import { JobListItem } from '../../../core/models/interface/job.interface';
import { initials, tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { formatBody } from '../../../shared/reusables/post-card/format';
import { salary } from './feed';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** A job as a card: compact on the home feed, roomier beside its comments. */
@Component({
  selector: 'app-job-card',
  imports: [NgIcon, TPipe],
  providers: [
    provideIcons({
      matBlockOutline, matDomainOutline, matEventOutline, matFlagOutline, matGroupOutline, matHowToRegOutline, matLocationOnOutline,
      matMoreVertOutline, matPaymentsOutline, matScheduleOutline, matVerifiedOutline, matWorkHistoryOutline,
    }),
  ],
  templateUrl: './job-card.html',
  styleUrl: './job-card.scss',
  host: { '[class.is-detail]': 'detail()' },
})
export class JobCard {
  job = input.required<JobListItem>();
  detail = input(false);
  blocked = output<void>();
  reported = output<string>();

  initials = initials;
  tint = tint;
  menu = linkedSignal<'closed' | 'open' | 'report'>(() => {
    this.job();
    return 'closed';
  });

  summary = computed(() => formatBody(this.job().description ?? ''));

  /** Icon and text of each fact under the title; the detail view lists more of them. */
  chips = computed(() => {
    const job = this.job();
    const place: [string, string] = ['matLocationOnOutline', job.city ?? ''];
    const pay: [string, string] = ['matPaymentsOutline', salary(job)];
    const kind: [string, string] = ['matScheduleOutline', job.employmentType ?? ''];
    const age = job.ageMin || job.ageMax ? `${job.ageMin || 'Any'}–${job.ageMax || 'Any'} years old` : '';
    const years = job.minimumExperienceYears || job.maximumExperienceYears ? `${job.minimumExperienceYears || 0}–${job.maximumExperienceYears || 'Any'} years experience` : '';
    const list: [string, string][] = this.detail()
      ? [
          place,
          ['matDomainOutline', job.workMode ?? ''],
          kind,
          pay,
          ['matGroupOutline', age],
          ['matWorkHistoryOutline', years],
          ['matHowToRegOutline', job.applicationDeadline ? `Apply by ${day(job.applicationDeadline)}` : ''],
          ['matEventOutline', job.hiringEnds ? `Hiring ends ${day(job.hiringEnds)}` : ''],
        ]
      : [place, pay, kind];
    return list.filter(([, text]) => !!text);
  });

  sections = computed(() => {
    const job = this.job();
    const lines = (value?: string) => (value ?? '').split('\n').map((l) => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);
    return [
      { title: 'Key Responsibilities', lines: lines(job.responsibilities) },
      { title: 'Requirements', lines: lines(job.requirements) },
      { title: 'Benefits', lines: lines(job.benefits) },
    ].filter((s) => s.lines.length);
  });
}
