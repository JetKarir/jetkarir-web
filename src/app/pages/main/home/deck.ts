import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matSearchOutline, matTuneOutline, matWorkOutline } from '@ng-icons/material-symbols/outline';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { Observable, Subject, catchError, debounce, forkJoin, map, of, switchMap, timer } from 'rxjs';
import { tr } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { FilterCriterion, JobListItem, Region } from '../../../core/models/interface/job.interface';
import { Post } from '../../../core/models/interface/post.interface';
import { JobService } from '../../../core/services/main/job/job.service';
import { PostService } from '../../../core/services/main/post/post.service';
import { AccountService } from '../../../core/services/main/settings/account.service';
import { PremiumService } from '../../../core/services/main/premium/premium.service';
import { FilterMark } from '../../../shared/reusables/ai-filter/ai-filter';
import { OpportunityChoice, OpportunityFilter, choiceParams } from '../../../shared/reusables/opportunity-filter/opportunity-filter';
import { sharePost } from '../../../shared/reusables/post-card/share';
import { ActionBar } from './action-bar';
import { CardTalk } from './card-talk';
import { FeedItem, isAd, owner } from './feed';
import { FeedCard } from './feed-card';
import { Swipe } from './swipe';

/** An ad comes up after this many cards have been dealt with. */
const CARDS_PER_AD = 5;

/** How one criterion of an AI search reads under a job. */
function mark(c: FilterCriterion, met: boolean): FilterMark {
  const n = c.min ?? c.max ?? 0;
  if (c.kind === 'word') return { met, key: c.word ?? '', params: {} };
  if (c.kind === 'age') return { met, key: 'Accepts age {n}', params: { n } };
  if (c.kind === 'experience') return { met, key: 'Open to {n} years of experience', params: { n } };
  return { met, key: 'Salary from {n} million', params: { n } };
}

const PAGE = 20;

/**
 * One card at a time: left skips it, right applies for a job or likes a post. Home deals
 * posts, Find Job deals jobs, and both get an ad now and then.
 */
@Component({
  selector: 'app-deck',
  imports: [Skeleton, RouterLink, TPipe, ToastModule, NgIcon, OpportunityFilter, ActionBar, CardTalk, FeedCard, Swipe],
  providers: [MessageService, provideIcons({ matSearchOutline, matTuneOutline, matWorkOutline })],
  templateUrl: './deck.html',
  styleUrl: './home.scss',
})
export class Deck implements OnInit {
  private jobs = inject(JobService);
  private posts = inject(PostService);
  private account = inject(AccountService);
  private router = inject(Router);
  private toast = inject(MessageService);
  private premium = inject(PremiumService);
  private destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);

  kind = input<'posts' | 'jobs'>('posts');
  /** A job was applied to or skipped, so the counts around the deck are stale. */
  acted = output<void>();

  items = signal<FeedItem[]>([]);
  loading = signal(true);
  query = signal('');
  /** Keys of the cards that are gone for this visit. */
  private done = signal<ReadonlySet<string>>(new Set());
  private saved = signal<ReadonlySet<string>>(new Set());
  /** True while a request runs, so a double tap cannot send it twice. */
  acting = signal(false);
  isAd = isAd;

  // ---- ads take their turn between the other cards ----
  private sinceAd = signal(0);
  private adDue = signal(false);
  private adIndex = signal(0);
  private adsShown = signal<ReadonlySet<string>>(new Set());

  current = computed<FeedItem | null>(() => {
    const q = this.query().trim().toLowerCase();
    const left = this.items().filter((item) => !this.done().has(item.key));
    // jobs are searched by the server
    const cards = left.filter((item) => !isAd(item) && (!q || this.kind() === 'jobs' || text(item).includes(q)));
    // a search is for what was asked, not for ads
    if (q) return cards[0] ?? null;
    const ads = left.filter(isAd);
    if (this.adDue() && ads.length) return ads[this.adIndex() % ads.length];
    return cards[0] ?? ads.find((ad) => !this.adsShown().has(ad.key)) ?? null;
  });
  isSaved = computed(() => this.saved().has(this.current()?.key ?? ''));

  // ---- the filter ----
  filterOpen = signal(false);
  place = signal<Region | null>(null);
  mode = signal('');
  filtered = computed(() => !!this.place() || !!this.mode());
  private reload = new Subject<void>();

  // ---- AI search, for the paid plans ----
  private plan = signal('');
  private marks = signal<ReadonlyMap<string, FilterMark[]>>(new Map());
  currentMarks = computed(() => this.marks().get(this.current()?.key ?? '') ?? null);
  private typed = new Subject<void>();
  /** The last load filled its page, so there may be more behind it. */
  private more = false;

  // ---- the card beside its comments ----
  talking = signal(false);

  ngOnInit() {
    if (this.kind() === 'jobs') {
      this.premium
        .overview()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ next: (o) => this.plan.set(o.current?.planCode ?? 'FREE'), error: () => {} });
    }
    this.reload.pipe(switchMap(() => this.load()), takeUntilDestroyed(this.destroyRef)).subscribe((items) => {
      this.items.set(items);
      this.saved.set(new Set(items.filter((i) => i.job?.isSaved || i.post?.saved).map((i) => i.key)));
      this.loading.set(false);
    });
    this.typed.pipe(debounce(() => timer(400)), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.reload.next());
    this.reload.next();
    if (this.kind() === 'jobs') {
      this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
        const q = params.get('q');
        if (q) this.search(q);
      });
    }
  }

  search(value: string) {
    this.query.set(value);
    if (this.kind() === 'jobs') this.typed.next();
  }

  private load(): Observable<FeedItem[]> {
    this.loading.set(true);
    this.marks.set(new Map());
    const jobsDeck = this.kind() === 'jobs';
    return forkJoin({
      jobs: this.loadJobs(),
      posts: this.posts.feed().pipe(catchError(() => of([] as Post[]))),
    }).pipe(
      map(({ jobs, posts }) => {
        this.more = (jobsDeck ? jobs : posts).length >= PAGE;
        const job = (j: JobListItem): FeedItem => ({ key: `job-${j.id}`, job: j });
        const post = (p: Post): FeedItem => ({ key: `post-${p.id}`, post: p });
        // the other kind only comes in as an ad
        return jobsDeck
          ? [...jobs.map(job), ...posts.filter((p) => p.promoted).map(post)]
          : [...posts.map(post), ...jobs.filter((j) => j.promoted).map(job)];
      }),
    );
  }

  private loadJobs(): Observable<JobListItem[]> {
    const q = this.kind() === 'jobs' ? this.query().trim() : '';
    const params = { q: q || undefined, page: 1, limit: PAGE, hideActed: true, sort: 'relevance' as const, ...choiceParams({ place: this.place(), mode: this.mode() }) };
    const plain = this.jobs.searchJobs(params).pipe(map((res) => res.data ?? []), catchError(() => of([] as JobListItem[])));
    if (!q || !this.plan() || this.plan() === 'FREE') return plain;
    return this.jobs.aiSearch(q).pipe(
      switchMap((res) => {
        const { criteria, jobs } = res.data;
        // a sentence with nothing to look for is searched as ordinary words
        if (!criteria.length) return plain;
        this.marks.set(new Map(jobs.map((r) => [`job-${r.job.id}`, criteria.map((c, i) => mark(c, r.met[i]))])));
        return of(jobs.map((r) => r.job).filter((j) => !j.hasApplied));
      }),
      catchError(() => plain),
    );
  }

  applyFilter(choice: OpportunityChoice) {
    this.place.set(choice.place);
    this.mode.set(choice.mode);
    this.filterOpen.set(false);
    this.reload.next();
  }

  label(item: FeedItem | null) {
    if (!item) return 'Apply';
    return isAd(item) ? 'View offer' : item.post ? 'Like' : 'Apply';
  }

  // ---- the actions ----
  skip() {
    const item = this.current();
    if (!item || this.acting()) return;
    if (!isAd(item)) {
      // the card moves on even if remembering the skip fails
      const request: Observable<unknown> = item.post ? this.posts.react(item.post.id, 'SKIP', true) : this.jobs.skipJob(item.job!.id);
      request.subscribe({ next: () => this.acted.emit(), error: () => undefined });
    }
    this.next(item);
  }

  /** The right-hand button: apply for a job, like a post, or open what an ad offers. */
  accept() {
    const item = this.current();
    if (!item || this.acting()) return;
    if (isAd(item)) {
      this.openOffer(item);
      return;
    }
    if (item.post) {
      this.run(this.posts.react(item.post.id, 'LIKE', true), () => this.next(item), 'Something went wrong');
      return;
    }
    const job = item.job!;
    this.run(
      this.jobs.applyJob(job.id, { sourceCode: 'SWIPE', consentAiProcessing: false }),
      () => {
        this.toast.add({ severity: 'success', summary: tr('Application sent'), detail: job.title });
        this.next(item);
        this.acted.emit();
      },
      'Could not apply',
    );
  }

  /** Throwing an ad either way only passes it. */
  swipedRight() {
    const item = this.current();
    if (item && isAd(item)) this.next(item);
    else this.accept();
  }

  openOffer(item: FeedItem) {
    const address = item.post?.buttonUrl || item.post?.linkUrl;
    this.next(item);
    if (address) {
      window.open(address, '_blank', 'noopener,noreferrer');
      return;
    }
    this.talking.set(false);
    this.router.navigate(item.post ? ['/posts', item.post.id] : ['/jobs', item.job!.id]);
  }

  toggleSave() {
    const item = this.current();
    if (!item || this.acting()) return;
    const on = !this.isSaved();
    const request: Observable<unknown> = item.post
      ? this.posts.react(item.post.id, 'SAVE', on)
      : on
        ? this.jobs.saveJob(item.job!.id)
        : this.jobs.unsaveJob(item.job!.id);
    this.run(
      request,
      () => {
        const next = new Set(this.saved());
        if (on) next.add(item.key);
        else next.delete(item.key);
        this.saved.set(next);
      },
      'Could not save this job',
    );
  }

  share() {
    const item = this.current();
    if (!item) return;
    const copied = item.post
      ? sharePost(item.post)
      : navigator.clipboard.writeText(`${location.origin}/jobs/${item.job!.id}`).then(() => true, () => false);
    copied.then((ok) => {
      if (!ok) return;
      this.toast.add({ severity: 'success', summary: tr('Link copied') });
      const counted: Observable<unknown> = item.post ? this.posts.react(item.post.id, 'SHARE', true) : this.jobs.shareJob(item.job!.id);
      counted.subscribe({ error: () => undefined });
    });
  }

  comment() {
    if (this.current()) this.talking.set(true);
  }

  report(item: FeedItem, reason: string) {
    this.run(this.jobs.reportJob(item.job!.id, reason), () => this.drop(item), 'Something went wrong');
  }

  /** A person is blocked as an account, a team as a team; all of their cards go. */
  block(item: FeedItem) {
    const by = owner(item);
    const request: Observable<unknown> = item.job!.postingType === 'COMPANY' ? this.jobs.blockTeam(item.job!.id) : this.account.block(by.username);
    this.run(
      request,
      () => {
        this.toast.add({ severity: 'success', summary: tr('{name} blocked.', { name: by.name }) });
        const theirs = this.items().filter((other) => owner(other).username === by.username);
        theirs.forEach((other) => this.drop(other));
      },
      'Something went wrong',
    );
  }

  /** Reported, blocked or deleted: the card does not come back. */
  drop(item: FeedItem) {
    this.done.update((set) => new Set(set).add(item.key));
    if (isAd(item)) this.adDue.set(false);
    if (!this.current()) this.talking.set(false);
  }

  private next(item: FeedItem) {
    if (isAd(item)) {
      this.adDue.set(false);
      this.adIndex.update((i) => i + 1);
      this.adsShown.update((set) => new Set(set).add(item.key));
    } else {
      this.done.update((set) => new Set(set).add(item.key));
      const count = this.sinceAd() + 1;
      this.sinceAd.set(count % CARDS_PER_AD);
      if (count >= CARDS_PER_AD) this.adDue.set(true);
    }
    if (!this.current()) {
      this.talking.set(false);
      if (this.more && !this.query()) this.reload.next();
    }
  }

  private run(request: Observable<unknown>, then: () => void, failure: string) {
    this.acting.set(true);
    request.subscribe({
      next: () => {
        this.acting.set(false);
        then();
      },
      error: (err: HttpErrorResponse) => {
        this.acting.set(false);
        this.toast.add({ severity: 'error', summary: tr(failure), detail: err?.error?.message ?? tr('Try again later.') });
      },
    });
  }

  closeTalk() {
    this.talking.set(false);
  }
}

function text(item: FeedItem): string {
  const { job, post } = item;
  return (job ? [job.title, job.companyName, job.city] : [post!.title, post!.body, owner(item).name]).join(' ').toLowerCase();
}
