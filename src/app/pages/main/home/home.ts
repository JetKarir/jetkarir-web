import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { Post, ReactionKind } from '../../../core/models/interface/post.interface';
import { PostService } from '../../../core/services/main/post/post.service';
import { PostCard } from '../../../shared/reusables/post-card/post-card';
import { sharePost } from '../../../shared/reusables/post-card/share';
import { TPipe } from '../../../core/i18n/t.pipe';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { tr } from '../../../core/i18n/i18n.service';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matSearchOutline, matWorkOutline, matCloseOutline, matBookmarkOutline, matCheckOutline, matFilterListOutline, matLocationOnOutline, matPaymentsOutline, matShareOutline, matChatBubbleOutline, matFavoriteOutline } from '@ng-icons/material-symbols/outline';
import { AuthService } from '../../../core/services/auth/login/login-service';
import { JobService } from '../../../core/services/main/job/job.service';
import { JobListItem } from '../../../core/models/interface/job.interface';
import { SkeletonModule } from 'primeng/skeleton';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';

interface FeedItem {
  job?: JobListItem;
  post?: Post;
}

@Component({
  selector: 'app-home',
  imports: [PostCard, TPipe, DecimalPipe, RouterLink, SkeletonModule, ToastModule, NgIcon, MainWidget],
  providers: [
    MessageService,
    provideIcons({ matSearchOutline, matWorkOutline, matCloseOutline, matBookmarkOutline, matCheckOutline, matFilterListOutline, matLocationOnOutline, matPaymentsOutline, matShareOutline, matChatBubbleOutline, matFavoriteOutline }),
  ],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomePage implements OnInit {
  private jobService = inject(JobService);
  authService = inject(AuthService);

  user = this.authService.currentUser;

  private postService = inject(PostService);
  private router = inject(Router);

  /** Jobs and posts take turns in the stack. */
  items = signal<FeedItem[]>([]);
  loadingJobs = signal(true);

  currentIndex = signal(0);
  searchQuery = signal('');

  current = computed(() => this.items()[this.currentIndex()] ?? null);
  currentJob = computed(() => this.current()?.job ?? null);
  currentPost = computed(() => this.current()?.post ?? null);
  matchPercent = computed(() => this.currentJob()?.matchScore ?? null);

  /** True while a save/apply/like request runs, so a double tap cannot send it twice. */
  acting = signal<'save' | 'apply' | 'like' | null>(null);

  private toast = inject(MessageService);

  private next() {
    this.currentIndex.update((i) => i + 1);
  }

  discardJob() {
    if (this.acting()) return;
    const post = this.currentPost();
    // a skipped post stays out of the feed; the card moves on even if saving that fails
    if (post) this.postService.react(post.id, 'SKIP', true).subscribe({ error: () => undefined });
    if (this.current()) this.next();
  }

  private reactPost(post: Post, kind: ReactionKind, state: 'save' | 'like') {
    this.acting.set(state);
    this.postService.react(post.id, kind, true).subscribe({
      next: () => {
        this.acting.set(null);
        this.next();
      },
      error: () => this.fail('Something went wrong'),
    });
  }

  likePost() {
    const post = this.currentPost();
    if (post && !this.acting()) this.reactPost(post, 'LIKE', 'like');
  }

  commentPost() {
    const post = this.currentPost();
    if (post) this.router.navigate(['/posts', post.id]);
  }

  shareCurrent() {
    const post = this.currentPost();
    if (!post) return;
    sharePost(post).then((copied) => {
      if (copied) this.toast.add({ severity: 'success', summary: tr('Link copied') });
    });
  }

  /** The reader deleted, reported or blocked from the card's menu. */
  dropPost(post: Post) {
    this.items.update((list) => list.filter((item) => item.post?.id !== post.id));
  }

  saveJob() {
    const post = this.currentPost();
    if (post) {
      if (!this.acting()) this.reactPost(post, 'SAVE', 'save');
      return;
    }
    const job = this.currentJob();
    if (!job || this.acting()) return;
    this.acting.set('save');
    this.jobService.saveJob(job.id).subscribe({
      next: () => {
        this.acting.set(null);
        this.next();
      },
      error: () => this.fail('Could not save this job'),
    });
  }

  applyJob() {
    const job = this.currentJob();
    if (!job || this.acting()) return;
    this.acting.set('apply');
    this.jobService.applyJob(job.id, { sourceCode: 'SWIPE', consentAiProcessing: false }).subscribe({
      next: () => {
        this.acting.set(null);
        this.toast.add({ severity: 'success', summary: tr('Application sent'), detail: job.title });
        this.next();
      },
      error: (err: HttpErrorResponse) => this.fail('Could not apply', err),
    });
  }

  private fail(summary: string, err?: HttpErrorResponse) {
    this.acting.set(null);
    this.toast.add({ severity: 'error', summary: tr(summary), detail: err?.error?.message ?? tr('Try again later.') });
  }

  ngOnInit() {
    forkJoin({
      jobs: this.jobService.searchJobs({ page: 1, limit: 20, hideActed: true, sort: 'match_score' }).pipe(
        map((res) => res.data ?? []),
        catchError(() => of([] as JobListItem[])),
      ),
      posts: this.postService.feed().pipe(catchError(() => of([] as Post[]))),
    }).subscribe(({ jobs, posts }) => {
      const items: FeedItem[] = [];
      for (let i = 0; i < Math.max(jobs.length, posts.length); i++) {
        if (posts[i]) items.push({ post: posts[i] });
        if (jobs[i]) items.push({ job: jobs[i] });
      }
      this.items.set(items);
      this.loadingJobs.set(false);
    });
  }
}
