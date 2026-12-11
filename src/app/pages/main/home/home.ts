import { NgTemplateOutlet } from '@angular/common';
import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matCloseOutline, matSearchOutline, matTuneOutline, matWorkOutline } from '@ng-icons/material-symbols/outline';
import { MessageService } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { Observable, Subject, catchError, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { tr } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { JobListItem, Region } from '../../../core/models/interface/job.interface';
import { Post } from '../../../core/models/interface/post.interface';
import { JobService } from '../../../core/services/main/job/job.service';
import { PostService } from '../../../core/services/main/post/post.service';
import { AccountService } from '../../../core/services/main/settings/account.service';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { OpportunityChoice, OpportunityFilter, choiceParams } from '../../../shared/reusables/opportunity-filter/opportunity-filter';
import { PostCard } from '../../../shared/reusables/post-card/post-card';
import { sharePost } from '../../../shared/reusables/post-card/share';
import { ActionBar } from './action-bar';
import { AdCard } from './ad-card';
import { Discussion } from './discussion';
import { FeedItem, isAd, owner } from './feed';
import { JobCard } from './job-card';
import { Swipe } from './swipe';

/** An ad comes up after this many cards have been dealt with. */
const CARDS_PER_AD = 5;

/** Home: one opportunity at a time. Left skips it, right applies for a job or likes a post. */
@Component({
  selector: 'app-home',
  imports: [
    NgTemplateOutlet, RouterLink, TPipe, SkeletonModule, ToastModule, NgIcon, MainWidget, OpportunityFilter, PostCard, ActionBar, AdCard,
    Discussion, JobCard, Swipe,
  ],
  providers: [MessageService, provideIcons({ matCloseOutline, matSearchOutline, matTuneOutline, matWorkOutline })],
  templateUrl: './home.html',
  styleUrls: ['./home.scss'],
})
export class HomePage {
  private jobs = inject(JobService);
  private posts = inject(PostService);
  private account = inject(AccountService);
  private router = inject(Router);
  private toast = inject(MessageService);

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
    const cards = left.filter((item) => !isAd(item) && (!q || text(item).includes(q)));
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

  // ---- the card beside its comments ----
  talking = signal(false);
  panel = signal(true);

  constructor() {
    this.reload
      .pipe(startWith(undefined), switchMap(() => this.load()), takeUntilDestroyed())
      .subscribe((items) => {
        this.items.set(items);
        this.saved.set(new Set(items.filter((i) => i.job?.isSaved || i.post?.saved).map((i) => i.key)));
        this.loading.set(false);
      });
  }

  /** Posts and jobs take turns. */
  private load(): Observable<FeedItem[]> {
    this.loading.set(true);
    const params = { page: 1, limit: 20, hideActed: true, sort: 'relevance' as const, ...choiceParams({ place: this.place(), mode: this.mode() }) };
    return forkJoin({
      jobs: this.jobs.searchJobs(params).pipe(map((res) => res.data ?? []), catchError(() => of([] as JobListItem[]))),
      posts: this.posts.feed().pipe(catchError(() => of([] as Post[]))),
    }).pipe(
      map(({ jobs, posts }) => {
        const items: FeedItem[] = [];
        for (let i = 0; i < Math.max(jobs.length, posts.length); i++) {
          if (posts[i]) items.push({ key: `post-${posts[i].id}`, post: posts[i] });
          if (jobs[i]) items.push({ key: `job-${jobs[i].id}`, job: jobs[i] });
        }
        return items;
      }),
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
      request.subscribe({ error: () => undefined });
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
    if (!this.current()) return;
    this.panel.set(true);
    this.talking.set(true);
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
    if (!this.current()) this.talking.set(false);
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

  @HostListener('document:keydown.escape')
  closeTalk() {
    this.talking.set(false);
  }
}

function text(item: FeedItem): string {
  const { job, post } = item;
  return (job ? [job.title, job.companyName, job.city] : [post!.title, post!.body, owner(item).name]).join(' ').toLowerCase();
}
