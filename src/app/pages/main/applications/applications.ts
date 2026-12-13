import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { ChatService } from '../../../core/services/main/chat/chat.service';
import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matArrowBackOutline, matCancelOutline, matCheckOutline, matDescriptionOutline, matDownloadOutline, matLockOutline, matScheduleOutline, matSearchOutline, matSendOutline, matUploadFileOutline, matWorkOutline } from '@ng-icons/material-symbols/outline';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { tr } from '../../../core/i18n/i18n.service';
import { Modal } from '../../../shared/reusables/modal/modal';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Observable, catchError, filter, forkJoin, map, of, switchMap, take } from 'rxjs';
import { AuthService } from '../../../core/services/auth/login/login-service';
import { TeamService } from '../../../core/services/main/team/team.service';
import { JobListItem } from '../../../core/models/interface/job.interface';
import { jobState } from '../../../shared/reusables/hiring-grid/hiring-grid';
import { TPipe } from '../../../core/i18n/t.pipe';
import { JobService } from '../../../core/services/main/job/job.service';
import { Application, ApplicationFeedback, ApplicationStatus } from '../../../core/models/interface/application.interface';
import { tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { saveBlob } from '../../../shared/utils/save-blob';
import { AutoApplyCard } from './auto-apply';
import { OpenDetail } from '../../../shared/reusables/detail-dialog/open-detail';
import { Deck } from '../home/deck';

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  APPLIED: 'Applied',
  PROCESSING: 'In review',
  SCREENING: 'Screening',
  ASSESSMENT: 'Assessment',
  INTERVIEW: 'Interview',
  OFFERED: 'Offer',
  HIRED: 'Hired',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
};

type Tab = 'applied' | 'progress' | 'offer' | 'rejected';
type View = 'find' | 'hiring' | Tab;

/** A job I run; applicants is empty until counted. */
type Hired = JobListItem & { applicants?: number };

const TAB_OF: Record<ApplicationStatus, Tab> = {
  APPLIED: 'applied',
  PROCESSING: 'progress',
  SCREENING: 'progress',
  ASSESSMENT: 'progress',
  INTERVIEW: 'progress',
  OFFERED: 'offer',
  HIRED: 'offer',
  REJECTED: 'rejected',
  WITHDRAWN: 'rejected',
};

/** The order a candidate moves through, for jobs that have no stages of their own. */
const PATH: ApplicationStatus[] = ['PROCESSING', 'SCREENING', 'ASSESSMENT', 'INTERVIEW'];

/** Jobs: find one to apply to, and see where every application stands. */
@Component({
  selector: 'app-applications',
  imports: [Skeleton, TPipe, RouterLink, NgIcon, ToastModule, Modal, AutoApplyCard, Deck, OpenDetail],
  providers: [MessageService, provideIcons({ matArrowBackOutline, matCancelOutline, matCheckOutline, matDescriptionOutline, matDownloadOutline, matLockOutline, matScheduleOutline, matSearchOutline, matSendOutline, matUploadFileOutline, matWorkOutline })],
  templateUrl: './applications.html',
  styleUrl: './applications.scss',
})
export class ApplicationsPage {
  private jobService = inject(JobService);
  private toast = inject(MessageService);
  private chat = inject(ChatService);
  private router = inject(Router);
  private auth = inject(AuthService);
  private teams = inject(TeamService);
  tint = tint;
  readonly stateOf = jobState;
  private document = inject(DOCUMENT);
  private destroyRef = inject(DestroyRef);
  uploading = signal(false);
  deciding = signal(false);
  /** The offer about to be turned down, waiting for a second yes. */
  declining = signal<Application | null>(null);

  readonly tabs: { key: View; label: string; icon: string }[] = [
    { key: 'find', label: 'Find Job', icon: 'matSearchOutline' },
    { key: 'applied', label: 'Applied', icon: 'matSendOutline' },
    { key: 'progress', label: 'On Progress', icon: 'matScheduleOutline' },
    { key: 'offer', label: 'Offer', icon: 'matDescriptionOutline' },
    { key: 'rejected', label: 'Rejected', icon: 'matCancelOutline' },
    { key: 'hiring', label: 'My Hiring', icon: 'matWorkOutline' },
  ];
  /** My own postings and those of the teams I recruit for. */
  hiring = signal<Hired[]>([]);
  loadingHiring = signal(true);
  /** "My Hiring" is only offered to someone who has hiring. */
  menu = computed(() => this.tabs.filter((t) => t.key !== 'hiring' || this.hiring().length || this.tab() === 'hiring'));
  private params = toSignal(inject(ActivatedRoute).queryParamMap);
  /** The tab in the address. On a narrow screen the menu shows until one is picked. */
  picked = computed(() => this.tabs.find((t) => t.key === this.params()?.get('tab'))?.key);
  tab = computed<View>(() => this.picked() ?? 'find');
  /** Jobs still to be dealt with under Find Job. */
  open = signal(0);
  /** The application whose status is being looked at. */
  shown = signal<Application | null>(null);
  feedback = signal<(ApplicationFeedback & { id: string }) | null>(null);

  /** Opens the card of an application; a rejected one also asks why. */
  show(app: Application) {
    this.shown.set(app);
    this.feedback.set(null);
    if (this.tabOf(app.status) !== 'rejected' || app.status === 'WITHDRAWN' || app.offerDecision) return;
    this.jobService.applicationFeedback(app.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      // the card may have been swapped for another one meanwhile
      next: (res) => this.shown()?.id === app.id && this.feedback.set({ ...res.data, id: app.id }),
      error: () => {},
    });
  }

  /** The explanation, put together from the step reached and the skills the job asks for. */
  explain(app: Application, f: ApplicationFeedback) {
    const params = { title: app.jobTitle, company: app.companyName, step: f.stage ?? '' };
    return {
      title: f.stage ? tr('Not through at the {step} stage', params) : tr('Not through at application review'),
      description: f.stage
        ? tr('You passed the earlier steps for {title}, but {step} did not yet meet what {company} was looking for.', params)
        : tr('Your application for {title} was not taken into the recruitment flow. The team likely chose candidates closer to what this role needs.', params),
      suggestion: f.missing.length
        ? tr('Strengthen {skills}, add measurable results to your experience and show your most relevant projects.', { skills: f.missing.slice(0, 2).join(', ') })
        : f.stage
          ? tr('Practise explaining your reasoning in a structured way, and ask the recruiter for specific feedback.')
          : tr('Tailor your headline and About to the words of the job and add measurable results to your experience.'),
    };
  }
  visible = computed(() => this.applications().filter((a) => TAB_OF[a.status] === this.tab()));
  tabLabel = computed(() => this.tabs.find((t) => t.key === this.tab())!.label);

  applications = signal<Application[]>([]);
  /** How many applications there are in all; more than are loaded once the list is long. */
  total = signal(0);
  /** Applications per status from the server, so a tab shows its true number however long the list. */
  statusCounts = signal<Record<string, number> | null>(null);
  loadingMore = signal(false);
  hasMore = computed(() => this.applications().length < this.total());
  loading = signal(true);
  failed = signal(false);
  withdrawing = signal<Application | null>(null);
  busy = signal(false);

  constructor() {
    this.jobService.myApplications().pipe(takeUntilDestroyed()).subscribe({
      next: (res) => {
        this.applications.set(res.data ?? []);
        this.total.set(res.meta?.total ?? (res.data ?? []).length);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
    this.loadCounts();
    this.countOpen();
    this.loadHiring();
  }

  /** A failure leaves the counts to what is loaded. */
  private loadCounts() {
    this.jobService.applicationCounts().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => this.statusCounts.set(res.data ?? null),
      error: () => this.statusCounts.set(null),
    });
  }

  private loadHiring() {
    const jobs = (request: Observable<{ data?: JobListItem[] }>) => request.pipe(map((r) => r.data ?? []), catchError(() => of([])));
    toObservable(this.auth.currentUser)
      .pipe(
        filter((user) => !!user?.username),
        take(1),
        switchMap((user) =>
          this.teams.mine().pipe(
            catchError(() => of([])),
            switchMap((teams) => {
              const run = teams.filter((t) => t.myStatus === 'ACTIVE' && (t.myRole === 'ADMIN' || t.myRole === 'RECRUITER'));
              return forkJoin([jobs(this.jobService.profileJobs(user!.username)), ...run.map((t) => jobs(this.jobService.teamJobs(t.username)))]);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((lists) => {
        const byId = new Map(lists.flat().map((j) => [j.id, j]));
        this.hiring.set([...byId.values()].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)));
        this.loadingHiring.set(false);
        this.countApplicants();
      });
  }

  /** The lists carry no applicant count, so it is asked for per job. */
  private countApplicants() {
    for (const job of this.hiring()) {
      this.jobService.jobStats(job.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (res) => this.hiring.update((list) => list.map((j) => (j.id === job.id ? { ...j, applicants: res.data.applied } : j))),
        error: () => {},
      });
    }
  }

  countOpen() {
    this.jobService.searchJobs({ hideActed: true, limit: 1 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => this.open.set(res.meta?.total ?? 0),
      error: () => {},
    });
  }

  /** Something was sent or skipped: the lists and counts have moved. */
  refresh() {
    this.reload();
    this.countOpen();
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
        this.loadCounts();
        this.toast.add({ severity: 'success', summary: tr('Application withdrawn'), detail: app.jobTitle });
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.withdrawing.set(null);
        this.toast.add({ severity: 'error', summary: tr('Something went wrong'), detail: err.error?.message ?? tr('Try again later.') });
      },
    });
  }

  /** Fetches the list again; the open dialog follows the new data. */
  reload() {
    this.jobService.myApplications().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        const list = res.data ?? [];
        this.applications.set(list);
        this.total.set(res.meta?.total ?? list.length);
        this.loadCounts();
        const open = this.shown();
        if (open) this.shown.set(list.find((a) => a.id === open.id) ?? null);
      },
    });
  }

  /** The next page of applications, added after those already shown. */
  loadMore() {
    if (this.loadingMore() || !this.hasMore()) return;
    this.loadingMore.set(true);
    this.jobService.myApplications(Math.floor(this.applications().length / 100) + 1).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        const known = new Set(this.applications().map((a) => a.id));
        this.applications.update((list) => [...list, ...(res.data ?? []).filter((a) => !known.has(a.id))]);
        this.total.set(res.meta?.total ?? this.total());
        this.loadingMore.set(false);
      },
      error: () => {
        this.loadingMore.set(false);
        this.fail();
      },
    });
  }

  download(app: Application, kind: 'letter' | 'signed') {
    this.jobService.offerFile(app.id, kind).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (blob) => saveBlob(this.document, blob, (kind === 'letter' ? app.offerLetter : app.signedOffer) ?? 'offer.pdf'),
      error: () => this.fail(),
    });
  }

  uploadSigned(app: Application, event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.uploading()) return;
    this.uploading.set(true);
    this.jobService.uploadSignedOffer(app.id, file).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.uploading.set(false);
        this.reload();
      },
      error: (err: HttpErrorResponse) => {
        this.uploading.set(false);
        this.fail(err);
      },
    });
  }

  decide(app: Application, decision: 'ACCEPTED' | 'DECLINED') {
    if (this.deciding()) return;
    this.deciding.set(true);
    this.jobService.decideOffer(app.id, decision).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.deciding.set(false);
        this.declining.set(null);
        this.shown.set(null);
        if (decision === 'DECLINED') this.router.navigate([], { queryParams: { tab: 'rejected' } });
        this.toast.add({ severity: 'success', summary: tr(decision === 'ACCEPTED' ? 'Offer accepted' : 'Offer declined') });
        this.reload();
      },
      error: (err: HttpErrorResponse) => {
        this.deciding.set(false);
        this.fail(err);
      },
    });
  }

  private fail(err?: HttpErrorResponse) {
    this.toast.add({ severity: 'error', summary: tr('Something went wrong'), detail: err?.error?.message ? tr(err.error.message) : tr('Try again later.') });
  }

  tabOf(status: ApplicationStatus) {
    return TAB_OF[status] ?? 'applied';
  }

  count(tab: View) {
    if (tab === 'find') return this.open();
    if (tab === 'hiring') return this.hiring().length;
    const server = this.statusCounts();
    if (server) return Object.entries(server).filter(([status]) => this.tabOf(status as ApplicationStatus) === tab).reduce((sum, [, n]) => sum + n, 0);
    return this.applications().filter((a) => this.tabOf(a.status) === tab).length;
  }

  day(iso: string) {
    const date = new Date(iso);
    if (date.toDateString() === new Date().toDateString()) return tr('Today');
    const locale = document.documentElement.lang === 'en' ? 'en-GB' : 'id-ID';
    return date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  badge(app: Application) {
    if (app.offerDecision === 'DECLINED') return 'Offer declined';
    if (app.offerDecision === 'ACCEPTED' && app.status === 'OFFERED') return 'Offer accepted';
    if (this.tabOf(app.status) === 'progress') return app.currentStage?.name || STATUS_LABEL[app.status];
    return STATUS_LABEL[app.status] ?? app.status;
  }

  steps(app: Application): { name: string; state: 'done' | 'now' | 'later' }[] {
    // the steps are the job's own recruitment flow; sending the application is always the first
    const sent = { name: 'Application sent', state: 'done' as const };
    if (app.stages?.length) {
      return [sent, ...app.stages.map((s) => ({ name: s.name, state: s.status === 'COMPLETED' || s.status === 'SKIPPED' ? ('done' as const) : s.status === 'STARTED' ? ('now' as const) : ('later' as const) }))];
    }
    const at = PATH.indexOf(app.status);
    return [sent, ...PATH.map((status, i) => ({ name: STATUS_LABEL[status], state: i < at ? ('done' as const) : i === at ? ('now' as const) : ('later' as const) }))];
  }
}



