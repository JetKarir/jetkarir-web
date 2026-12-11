import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  matCampaignOutline, matChatBubbleOutline, matCheckCircleOutline, matForwardOutline, matKeyboardDoubleArrowLeftOutline, matSendOutline,
} from '@ng-icons/material-symbols/outline';
import { MessageService } from 'primeng/api';
import { Observable, Subscription, map } from 'rxjs';
import { tr } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { JobComment } from '../../../core/models/interface/job.interface';
import { JobService } from '../../../core/services/main/job/job.service';
import { PostService } from '../../../core/services/main/post/post.service';
import { initials, tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { FeedItem, isAd, owner } from './feed';

/** The comments of the card being looked at. Under an ad they can only be read. */
@Component({
  selector: 'app-discussion',
  imports: [Skeleton, FormsModule, NgIcon, TPipe],
  providers: [provideIcons({ matCampaignOutline, matChatBubbleOutline, matCheckCircleOutline, matForwardOutline, matKeyboardDoubleArrowLeftOutline, matSendOutline })],
  templateUrl: './discussion.html',
  styleUrl: './discussion.scss',
})
export class Discussion {
  private jobs = inject(JobService);
  private posts = inject(PostService);
  private toast = inject(MessageService);

  item = input.required<FeedItem>();
  closed = output<void>();

  comments = signal<JobComment[]>([]);
  loading = signal(true);
  failed = signal(false);
  sending = signal(false);
  draft = '';
  initials = initials;
  tint = tint;

  limited = computed(() => isAd(this.item()));
  by = computed(() => owner(this.item()));
  off = computed(() => !!(this.item().job?.commentsOff || this.item().post?.commentsOff));
  shares = computed(() => this.item().job?.shares ?? this.item().post?.shares ?? 0);
  likes = computed(() => this.item().post?.likes);
  private key = computed(() => this.item().key);
  private request?: Subscription;

  constructor() {
    // only another card loads again, not a changed count on this one
    effect(() => {
      this.key();
      untracked(() => {
        this.draft = '';
        this.load();
      });
    });
  }

  load() {
    const { job, post } = this.item();
    this.loading.set(true);
    this.failed.set(false);
    this.comments.set([]);
    this.request?.unsubscribe();
    const list: Observable<JobComment[]> = job ? this.jobs.comments(job.id).pipe(map((r) => r.data ?? [])) : this.posts.comments(post!.id);
    this.request = list.subscribe({
      next: (comments) => {
        this.comments.set(comments);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  send() {
    const { job, post } = this.item();
    const body = this.draft.trim();
    if (!body || this.sending() || this.limited() || this.off()) return;
    this.sending.set(true);
    const request: Observable<JobComment[]> = job ? this.jobs.comment(job.id, body).pipe(map((r) => r.data ?? [])) : this.posts.comment(post!.id, body);
    const key = this.key();
    request.subscribe({
      next: (comments) => {
        this.sending.set(false);
        // the reader may have moved on to another card meanwhile
        if (key !== this.key()) return;
        this.draft = '';
        this.comments.set(comments);
      },
      error: (err: HttpErrorResponse) => {
        this.sending.set(false);
        this.toast.add({ severity: 'error', summary: tr('Comment not sent'), detail: tr(err.error?.message ?? 'Try again later.') });
      },
    });
  }

  /** Enter sends, Shift+Enter starts a new line. */
  enter(event: Event) {
    if ((event as KeyboardEvent).shiftKey) return;
    event.preventDefault();
    this.send();
  }

  remove(comment: JobComment) {
    const { job, post } = this.item();
    const request: Observable<unknown> = job ? this.jobs.deleteComment(job.id, comment.id) : this.posts.deleteComment(post!.id, comment.id);
    request.subscribe({
      next: () => {
        this.comments.update((list) => list.filter((c) => c.id !== comment.id));
      },
      error: () => this.toast.add({ severity: 'error', summary: tr('Something went wrong') }),
    });
  }

  when(iso: string) {
    return new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
}
