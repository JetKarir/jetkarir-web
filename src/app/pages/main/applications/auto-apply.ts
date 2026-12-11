import { Component, DestroyRef, computed, inject, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { MessageService } from 'primeng/api';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matBoltOutline, matCheckCircleOutline, matScheduleOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../core/i18n/t.pipe';
import { OpenDetail } from '../../../shared/reusables/detail-dialog/open-detail';
import { tr } from '../../../core/i18n/i18n.service';
import { AutoApply } from '../../../core/models/interface/application.interface';
import { ApiResponse } from '../../../core/models/interface/api-response.interface';
import { AuthService } from '../../../core/services/auth/login/login-service';
import { JobService } from '../../../core/services/main/job/job.service';

/**
 * Auto Apply on the Jobs page. It sends applications in the person's name, so what it
 * will do and what is left of the limits are always on screen.
 */
@Component({
  selector: 'app-auto-apply',
  imports: [TPipe, RouterLink, NgIcon, OpenDetail],
  providers: [provideIcons({ matBoltOutline, matCheckCircleOutline, matScheduleOutline })],
  templateUrl: './auto-apply.html',
  styleUrl: './auto-apply.scss',
})
export class AutoApplyCard {
  private jobs = inject(JobService);
  user = inject(AuthService).currentUser;
  private toast = inject(MessageService);
  private destroyRef = inject(DestroyRef);

  /** Something was sent, so the list of applications changed. */
  sent = output<void>();

  state = signal<AutoApply | null>(null);
  /** Switched on or off on screen; it may not be saved yet. */
  on = signal(false);
  editing = signal(false);
  criteria = signal('');
  mode = signal<'ASK' | 'AUTO'>('ASK');
  busy = signal(false);
  /** The job being applied to. */
  sending = signal<string | null>(null);

  used = computed(() => {
    const s = this.state();
    return !!s && s.usedToday >= s.dailyLimit;
  });

  constructor() {
    this.jobs.autoApply().pipe(takeUntilDestroyed()).subscribe({
      next: (res) => this.show(res.data),
      // the rest of the page works without it
      error: () => this.state.set(null),
    });
  }

  private show(state: AutoApply) {
    this.state.set(state);
    this.on.set(state.enabled);
    this.criteria.set(state.criteria);
    this.mode.set(state.mode);
    this.editing.set(!state.criteria);
  }

  toggle() {
    const state = this.state();
    if (!state || this.busy()) return;
    const next = !this.on();
    this.on.set(next);
    // with nothing to look for yet, the form is filled in before anything is saved
    if (next && !this.criteria().trim()) {
      this.editing.set(true);
      return;
    }
    if (next !== state.enabled) this.save(next);
  }

  setMode(mode: 'ASK' | 'AUTO') {
    this.mode.set(mode);
    if (!this.editing()) this.save(this.on());
  }

  save(enabled = true) {
    if (enabled && !this.criteria().trim()) {
      this.toast.add({ severity: 'warn', summary: tr('Add your Auto Apply criteria first.') });
      return;
    }
    const before = this.state();
    const usedBefore = before?.usedToday ?? 0;
    this.busy.set(true);
    this.run(this.jobs.saveAutoApply({ enabled, mode: this.mode(), criteria: this.criteria().trim() }), (state) => {
      this.busy.set(false);
      this.show(state);
      if (state.usedToday > usedBefore) this.sent.emit();
    }, () => {
      this.busy.set(false);
      this.on.set(before?.enabled ?? false);
    });
  }

  approve(jobId: string) {
    if (this.sending()) return;
    this.sending.set(jobId);
    this.run(this.jobs.approveAutoApply(jobId), (state) => {
      this.sending.set(null);
      this.show(state);
      this.toast.add({ severity: 'success', summary: tr('Application sent') });
      this.sent.emit();
    }, () => this.sending.set(null));
  }

  private run(call: Observable<ApiResponse<AutoApply>>, done: (state: AutoApply) => void, failed: () => void) {
    call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => done(res.data),
      error: (err: HttpErrorResponse) => {
        failed();
        this.toast.add({ severity: 'error', summary: tr('Something went wrong'), detail: err.error?.message ? tr(err.error.message) : tr('Try again later.') });
      },
    });
  }
}
