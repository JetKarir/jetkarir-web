import { Component, HostListener, OnInit, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matCloseOutline } from '@ng-icons/material-symbols/outline';
import { SkeletonModule } from 'primeng/skeleton';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { MatchExplanation } from '../../../core/models/interface/job.interface';
import { JobService } from '../../../core/services/main/job/job.service';
import { jkAutoAwesome } from '../../utils/icons';

/** Whose score is being asked about. */
export interface MatchTarget {
  jobId: string;
  applicationId: string;
  name: string;
  score: number;
}

/** Why an applicant got their match score, told from the job's skills. */
@Component({
  selector: 'app-match-dialog',
  imports: [RouterLink, NgIcon, TPipe, SkeletonModule],
  providers: [provideIcons({ jkAutoAwesome, matCloseOutline })],
  templateUrl: './match-dialog.html',
  styleUrl: './match-dialog.scss',
})
export class MatchDialog implements OnInit {
  private jobs = inject(JobService);
  private i18n = inject(I18nService);

  target = input.required<MatchTarget>();
  closed = output<void>();

  data = signal<MatchExplanation | null>(null);
  failed = signal(false);
  /** The plan does not include explanations. */
  locked = signal(false);

  ngOnInit() {
    const { jobId, applicationId } = this.target();
    this.jobs.explainMatch(jobId, applicationId, this.i18n.lang()).subscribe({
      next: (r) => this.data.set(r.data),
      error: (err: HttpErrorResponse) => (err.status === 403 ? this.locked.set(true) : this.failed.set(true)),
    });
  }

  onBackdrop(event: MouseEvent) {
    if (event.target === event.currentTarget) this.closed.emit();
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    this.closed.emit();
  }
}
