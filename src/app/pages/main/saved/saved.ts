import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matApartmentOutline, matBookmarkOutline, matLocationOnOutline, matScheduleOutline, matSearchOutline, matSettingsOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../core/i18n/t.pipe';
import { tr } from '../../../core/i18n/i18n.service';
import { JobService } from '../../../core/services/main/job/job.service';
import { PostService } from '../../../core/services/main/post/post.service';
import { SavedJob } from '../../../core/models/interface/job.interface';
import { Post } from '../../../core/models/interface/post.interface';
import { initials } from '../../../shared/reusables/main-contacts/main-contacts';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { OpenDetail } from '../../../shared/reusables/detail-dialog/open-detail';

interface Bookmark {
  key: string;
  title: string;
  who: string;
  cover?: string;
  badge?: string;
  /** Posts show their author's initials, jobs a company icon. */
  initials?: string;
  city?: string;
  type?: string;
  text?: string;
  jobId?: string;
  postId?: string;
}

function fromJob({ job }: SavedJob): Bookmark {
  return {
    key: `job-${job.id}`, jobId: job.id,
    title: job.title, who: job.companyName ?? job.company?.name ?? '',
    cover: job.bannerUrl, badge: job.company?.logoUrl, city: job.city, type: job.employmentType,
  };
}

function fromPost(post: Post): Bookmark {
  const who = post.team?.name ?? post.author.name;
  return {
    key: `post-${post.id}`, postId: post.id,
    title: post.title, who, initials: initials(who),
    cover: post.banner?.url ?? post.images[0]?.url,
    badge: post.team ? post.team.avatarUrl : post.author.avatarUrl,
    text: post.body.replace(/\]\([^)]*\)|\*|__|\[|^[->] /gm, ''),
  };
}

/** Saved: every bookmarked job and post as a grid of cards, searchable. */
@Component({
  selector: 'app-saved',
  imports: [Skeleton, OpenDetail, TPipe, RouterLink, NgIcon, ToastModule, MainWidget],
  providers: [
    MessageService,
    provideIcons({ matApartmentOutline, matBookmarkOutline, matLocationOnOutline, matScheduleOutline, matSearchOutline, matSettingsOutline }),
  ],
  templateUrl: './saved.html',
  styleUrls: ['../explore/explore.scss', './saved.scss'],
})
export class SavedPage {
  private jobService = inject(JobService);
  private postService = inject(PostService);
  private toast = inject(MessageService);
  private destroyRef = inject(DestroyRef);

  cards = signal<Bookmark[]>([]);
  query = signal('');
  loading = signal(true);
  failed = signal(false);
  /** Saved jobs in all; more than are loaded once the list is long. */
  jobsTotal = signal(0);
  loadingMore = signal(false);
  private jobsLoaded = 0;
  hasMore = computed(() => this.jobsLoaded < this.jobsTotal());
  busyKey = signal<string | null>(null);

  shown = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.cards().filter((c) => `${c.title} ${c.who} ${c.city ?? ''} ${c.text ?? ''}`.toLowerCase().includes(q));
  });

  constructor() {
    this.load();
  }

  load() {
    this.loading.set(true);
    this.failed.set(false);
    // one list failing still shows the other
    const jobs = this.jobService.savedJobs().pipe(
      map((r) => {
        this.jobsLoaded = (r.data ?? []).length;
        this.jobsTotal.set(r.meta?.total ?? this.jobsLoaded);
        return (r.data ?? []).map(fromJob);
      }),
      catchError(() => of(null)),
    );
    const posts = this.postService.saved().pipe(map((list) => list.map(fromPost)), catchError(() => of(null)));
    forkJoin([jobs, posts]).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(([j, p]) => {
      this.cards.set([...(j ?? []), ...(p ?? [])]);
      this.failed.set(j === null || p === null);
      this.loading.set(false);
    });
  }

  /** The next page of saved jobs, added after the cards shown. */
  loadMore() {
    if (this.loadingMore() || !this.hasMore()) return;
    this.loadingMore.set(true);
    this.jobService.savedJobs(Math.floor(this.jobsLoaded / 100) + 1).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        const known = new Set(this.cards().map((c) => c.key));
        const added = (r.data ?? []).map(fromJob).filter((c) => !known.has(c.key));
        this.jobsLoaded += (r.data ?? []).length;
        this.jobsTotal.set(r.meta?.total ?? this.jobsTotal());
        this.cards.update((list) => [...list, ...added]);
        this.loadingMore.set(false);
      },
      error: () => {
        this.loadingMore.set(false);
        this.toast.add({ severity: 'error', summary: tr('Something went wrong'), detail: tr('Try again later.') });
      },
    });
  }

  remove(card: Bookmark) {
    if (this.busyKey()) return;
    this.busyKey.set(card.key);
    const call: Observable<unknown> = card.jobId ? this.jobService.unsaveJob(card.jobId) : this.postService.react(card.postId!, 'SAVE', false);
    call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.cards.update((list) => list.filter((c) => c.key !== card.key));
        if (card.jobId) {
          this.jobsLoaded = Math.max(0, this.jobsLoaded - 1);
          this.jobsTotal.update((n) => Math.max(0, n - 1));
        }
        this.busyKey.set(null);
      },
      error: () => {
        this.busyKey.set(null);
        this.toast.add({ severity: 'error', summary: tr('Something went wrong'), detail: tr('Try again later.') });
      },
    });
  }
}
