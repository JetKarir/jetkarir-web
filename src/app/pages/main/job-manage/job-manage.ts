import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matArrowBackOutline, matRedeemOutline, matDescriptionOutline, matDownloadOutline, matHowToRegOutline, matPersonCancelOutline, matPersonSearchOutline, matUploadOutline } from '@ng-icons/material-symbols/outline';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { Observable, forkJoin, switchMap, tap } from 'rxjs';
import { tr } from '../../../core/i18n/i18n.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { ApiResponse } from '../../../core/models/interface/api-response.interface';
import { Applicant, ApplicantPage, CandidateFilter, JobDetail, JobStats } from '../../../core/models/interface/job.interface';
import { ChatService } from '../../../core/services/main/chat/chat.service';
import { JobService } from '../../../core/services/main/job/job.service';
import { AiFilter, ranked } from '../../../shared/reusables/ai-filter/ai-filter';
import { jobState } from '../../../shared/reusables/hiring-grid/hiring-grid';
import { InsightCard } from '../../../shared/reusables/insight/insight';
import { initials, tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { MatchDialog, MatchTarget } from '../../../shared/reusables/match-dialog/match-dialog';
import { Modal } from '../../../shared/reusables/modal/modal';
import { jobInsights } from '../../../shared/utils/insights';
import { saveBlob } from '../../../shared/utils/save-blob';
import { Back } from '../../../shared/directives/back';
import { InView } from '../../../shared/directives/in-view';

/** What a job without a recruitment flow of its own runs; the same as the API's. */
const DEFAULT_FLOW = ['Interview', 'Skill Test'];
const STEP = 'step:';
const PAGE = 25;

/** The tab an applicant is listed under. */
export function bucket(a: Applicant): string {
  if (a.status === 'REJECTED') return 'rejected';
  if (a.status === 'HIRED' || a.offerDecision === 'ACCEPTED') return 'accepted';
  if (a.status === 'OFFERED') return 'offered';
  return a.stage ? STEP + a.stage : 'applied';
}

/** One of my job postings: how it is doing and every applicant, step by step (/jobs/:id/manage). */
@Component({
  selector: 'app-job-manage',
  imports: [Back, InView, Skeleton, NgTemplateOutlet, RouterLink, NgIcon, TPipe, ToastModule, MainWidget, MatchDialog, AiFilter, InsightCard, Modal],
  providers: [MessageService, provideIcons({ matArrowBackOutline, matRedeemOutline, matDescriptionOutline, matDownloadOutline, matHowToRegOutline, matPersonCancelOutline, matPersonSearchOutline, matUploadOutline })],
  templateUrl: './job-manage.html',
  styleUrls: ['../../../shared/styles/edit-page.scss', '../post-manage/post-manage.scss', './job-manage.scss'],
})
export class JobManagePage {
  private jobs = inject(JobService);
  private chat = inject(ChatService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toast = inject(MessageService);
  private document = inject(DOCUMENT);
  private i18n = inject(I18nService);
  private destroyRef = inject(DestroyRef);

  job = signal<JobDetail | null>(null);
  stats = signal<JobStats | null>(null);
  /** The applicants loaded under the open tab, a page at a time. */
  applicants = signal<Applicant[]>([]);
  /** How many applicants each tab holds, from the server, whatever has been loaded. */
  counts = signal<Record<string, number>>({});
  loadingMore = signal(false);
  moreFailed = signal(false);
  private loadedTab = '';
  private generation = 0;
  loading = signal(true);
  failed = signal(false);
  tab = signal('dashboard');
  /** What the AI Filter found; null when it is empty. */
  filtered = signal<CandidateFilter | null>(null);
  /** The score being explained. */
  explain = signal<MatchTarget | null>(null);
  /** The applicant whose next move is being chosen. */
  acting = signal<Applicant | null>(null);
  /** The applicant about to be turned down, while the message to them is being written. */
  rejecting = signal<Applicant | null>(null);
  draft = signal('');
  /** The applicant a request is running for. */
  busy = signal<string | null>(null);
  initials = initials;
  tint = tint;

  state = computed(() => (this.job() ? jobState(this.job()!) : 'Draft'));

  /** The job's steps, then any an applicant is still at after the flow was edited. */
  flow = computed(() => {
    const own = [...new Set((this.job()?.recruitmentFlow ?? []).map((s) => s.trim()).filter(Boolean))];
    const steps = own.length ? own : DEFAULT_FLOW;
    const left = Object.keys(this.counts()).filter((b) => b.startsWith(STEP)).map((b) => b.slice(STEP.length));
    return [...new Set([...steps, ...left])];
  });

  tabs = computed(() => [
    { key: 'dashboard', label: tr('Dashboard') },
    { key: 'applied', label: tr('Applied') },
    // a step is named by whoever posted the job, so it is shown as written
    ...this.flow().map((step) => ({ key: STEP + step, label: step })),
    { key: 'offered', label: tr('Offered') },
    { key: 'accepted', label: tr('Accepted') },
    { key: 'rejected', label: tr('Rejected') },
  ]);

  /** What the AI wrote about the job, in the language in use; empty means the rules speak. */
  aiInsights = signal<string[]>([]);

  // the scored-applicants line is left out: only a page of them is loaded here
  insights = computed(() => (this.stats() ? jobInsights(this.stats()!, []) : []));

  hasMore = computed(() => this.tab() !== 'dashboard' && this.applicants().length < (this.counts()[this.tab()] ?? 0));

  /** Bars of the last 7 days, as a share of the busiest one. */
  chart = computed(() => {
    const days = this.stats()?.days ?? [];
    const top = Math.max(1, ...days.map((d) => d.applications));
    return days.map((d) => ({
      ...d,
      height: Math.round((d.applications / top) * 100),
      label: new Date(`${d.date}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short' }),
    }));
  });

  /** Applicants under the open tab, those the AI Filter likes first. */
  people = computed(() => ranked(this.applicants().filter((a) => bucket(a) === this.tab()), this.filtered(), (a) => a.userId));
  search = (q: string) => this.jobs.filterApplicants(this.id, q);

  private id = '';

  constructor() {
    // the AI writes in the language in use, so a switch asks again
    effect(() => {
      this.i18n.lang();
      untracked(() => this.stats() && this.loadInsight());
    });
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.id = params.get('id') ?? '';
      this.load();
    });
  }

  /** Asks the AI for the insight in the active language; on any failure the rule-made lines stay. */
  loadInsight() {
    if (!this.stats()?.suite) return this.aiInsights.set([]);
    this.jobs.insight(this.id, this.i18n.lang()).subscribe({
      next: (r) => this.aiInsights.set(r.data.source === 'ai' ? r.data.insights : []),
      error: () => this.aiInsights.set([]),
    });
  }

  load() {
    this.loading.set(true);
    this.failed.set(false);
    this.filtered.set(null);
    forkJoin({
      job: this.jobs.getJobDetail(this.id),
      stats: this.jobs.jobStats(this.id),
      // the first page also brings every tab's count; the tab asked for in the address, else the first one
      applicants: this.jobs.jobApplicantPage(this.id, this.wantedTab(), 1, PAGE, this.route.snapshot?.queryParamMap?.get('applicant') ?? ''),
    }).subscribe({
      next: (r) => {
        this.job.set(r.job.data);
        this.stats.set(r.stats.data);
        this.generation++;
        this.counts.set(r.applicants.data.counts ?? {});
        this.applicants.set(r.applicants.data.items ?? []);
        this.loadedTab = r.applicants.data.bucket;
        this.moreFailed.set(false);
        this.openFromAddress(r.applicants.data.bucket);
        this.loading.set(false);
        this.loadInsight();
      },
      error: () => {
        this.loading.set(false);
        this.failed.set(true);
      },
    });
  }

  private wantedTab() {
    return this.route.snapshot?.queryParamMap?.get('tab') ?? 'applied';
  }

  /** ?applicant= opens the tab that person is under, ?tab= a tab by its name. */
  private openFromAddress(found: string) {
    const query = this.route.snapshot?.queryParamMap;
    const wanted = query?.get('applicant') ? found : query?.get('tab');
    if (wanted) this.tab.set(wanted);
  }

  select(tab: string) {
    this.tab.set(tab);
    this.filtered.set(null);
    if (tab !== 'dashboard' && tab !== this.loadedTab) this.openTab(tab);
  }

  /** Starts a tab from its first page; an answer for a tab left meanwhile is dropped. */
  private openTab(tab: string) {
    const generation = ++this.generation;
    this.applicants.set([]);
    this.loadedTab = tab;
    this.moreFailed.set(false);
    this.loadingMore.set(true);
    this.jobs.jobApplicantPage(this.id, tab, 1, PAGE).subscribe({
      next: (r) => {
        if (generation !== this.generation) return;
        this.counts.set(r.data.counts ?? {});
        this.applicants.set(r.data.items ?? []);
        this.loadingMore.set(false);
      },
      error: () => {
        if (generation !== this.generation) return;
        this.loadingMore.set(false);
        this.moreFailed.set(true);
      },
    });
  }

  /** The next page of the open tab. */
  loadMore() {
    const tab = this.tab();
    if (this.loadingMore() || tab === 'dashboard' || !this.hasMore()) return;
    const generation = this.generation;
    const have = this.applicants().length;
    this.loadingMore.set(true);
    this.moreFailed.set(false);
    this.jobs.jobApplicantPage(this.id, tab, Math.floor(have / PAGE) + 1, PAGE).subscribe({
      next: (r) => {
        if (generation !== this.generation) return;
        const known = new Set(this.applicants().map((a) => a.id));
        this.counts.set(r.data.counts ?? this.counts());
        this.applicants.update((list) => [...list, ...(r.data.items ?? []).filter((a) => !known.has(a.id))]);
        this.loadingMore.set(false);
      },
      error: () => {
        if (generation !== this.generation) return;
        this.loadingMore.set(false);
        this.moreFailed.set(true);
      },
    });
  }

  count(tab: string) {
    return this.counts()[tab] ?? 0;
  }

  /** The step after the one they are at; empty when the offer comes next. */
  next(a: Applicant) {
    const flow = this.flow();
    return flow[flow.indexOf(a.stage ?? '') + 1] ?? '';
  }

  about(a: Applicant) {
    return [
      a.headline || (a.username ? '@' + a.username : ''),
      a.age != null ? tr('Age {n}', { n: a.age }) : '',
      a.years != null ? tr('{n} years of experience', { n: a.years }) : '',
    ].filter(Boolean).join(' · ');
  }

  advance(a: Applicant) {
    this.run(a, this.jobs.advanceApplicant(this.id, a.id, a.stage ?? ''), tr('Stage updated'), () => this.acting.set(null));
  }

  /** The offer goes with its letter: the applicant is moved first, then the file is sent. */
  offer(a: Applicant, event: Event) {
    const file = this.picked(event);
    if (!file) return;
    const move = this.jobs.advanceApplicant(this.id, a.id, a.stage ?? '').pipe(
      tap((res) => this.replace(res.data)),
      switchMap(() => this.jobs.uploadOfferLetter(this.id, a.id, file)),
    );
    this.run(a, move, tr('Offering letter sent'), () => this.acting.set(null));
  }

  uploadLetter(a: Applicant, event: Event) {
    const file = this.picked(event);
    if (file) this.run(a, this.jobs.uploadOfferLetter(this.id, a.id, file), tr('Offering letter sent'));
  }

  askReject(a: Applicant) {
    const job = this.job();
    this.acting.set(null);
    this.draft.set(
      tr(
        'Hi {name}, thank you for applying for the {job} position at {company}. After careful consideration, we are not able to move forward with your application at this time. We wish you the best in your next steps.',
        { name: a.fullName, job: job?.title ?? '', company: job?.companyName || job?.company?.name || '' },
      ),
    );
    this.rejecting.set(a);
  }

  reject() {
    const a = this.rejecting();
    if (!a) return;
    this.rejecting.set(null);
    this.run(a, this.jobs.setApplicantStatus(this.id, a.id, 'REJECTED', this.draft().trim()), tr('Stage updated'));
  }

  message(applicationId: string) {
    this.chat.open(applicationId).subscribe({
      next: (c) => this.router.navigate(['/chat'], { queryParams: { c: c.id } }),
      error: (err: HttpErrorResponse) => this.fail(err),
    });
  }

  download(a: Applicant, kind: 'letter' | 'signed') {
    this.jobs.offerFile(a.id, kind).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (blob) => saveBlob(this.document, blob, (kind === 'letter' ? a.offerLetter : a.signedOffer) ?? 'offer.pdf'),
      error: (err: HttpErrorResponse) => this.fail(err),
    });
  }

  private picked(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    return this.busy() ? undefined : file;
  }

  /** Puts the applicant as the server now has them: in the open tab's list, and in the tab counts. */
  private replace(applicant: Applicant) {
    const old = this.applicants().find((a) => a.id === applicant.id);
    if (old && bucket(old) !== bucket(applicant)) {
      this.counts.update((c) => ({ ...c, [bucket(old)]: Math.max(0, (c[bucket(old)] ?? 0) - 1), [bucket(applicant)]: (c[bucket(applicant)] ?? 0) + 1 }));
    }
    this.applicants.update((list) => list.map((a) => (a.id === applicant.id ? applicant : a)));
  }

  private run(a: Applicant, request: Observable<ApiResponse<Applicant>>, done: string, then?: () => void) {
    if (this.busy()) return;
    this.busy.set(a.id);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.busy.set(null);
        this.replace(res.data);
        then?.();
        this.toast.add({ severity: 'success', summary: done, detail: a.fullName });
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(null);
        then?.();
        this.fail(err);
        // someone else may have moved them
        this.openTab(this.tab() === 'dashboard' ? 'applied' : this.tab());
      },
    });
  }

  private fail(err: HttpErrorResponse) {
    this.toast.add({ severity: 'error', summary: tr('Something went wrong'), detail: err.error?.message ? tr(err.error.message) : tr('Try again later.') });
  }
}
