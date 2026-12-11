import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { tr } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { Post, PostComment } from '../../../core/models/interface/post.interface';
import { PostService } from '../../../core/services/main/post/post.service';
import { initials, tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { PostCard } from '../../../shared/reusables/post-card/post-card';

/** One post with its comments (/posts/:id). */
@Component({
  selector: 'app-post-detail',
  imports: [Skeleton, FormsModule, RouterLink, TPipe, ToastModule, MainWidget, PostCard],
  providers: [MessageService],
  templateUrl: './post-detail.html',
  styleUrl: './post-detail.scss',
})
export class PostDetailPage {
  private posts = inject(PostService);
  private router = inject(Router);
  private toast = inject(MessageService);

  post = signal<Post | null>(null);
  loading = signal(true);
  comments = signal<PostComment[]>([]);
  commentsLoading = signal(true);
  commentsFailed = signal(false);
  sending = signal(false);
  draft = '';
  initials = initials;
  tint = tint;

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((params) => this.load(params.get('id')!));
  }

  private load(id: string) {
    this.loading.set(true);
    this.post.set(null);
    this.comments.set([]);
    this.posts.get(id).subscribe({
      next: (p) => {
        this.post.set(p);
        this.loading.set(false);
        this.loadComments(id);
      },
      error: () => this.loading.set(false),
    });
  }

  loadComments(id: string) {
    this.commentsLoading.set(true);
    this.commentsFailed.set(false);
    this.posts.comments(id).subscribe({
      next: (list) => {
        this.comments.set(list);
        this.commentsLoading.set(false);
      },
      error: () => {
        this.commentsFailed.set(true);
        this.commentsLoading.set(false);
      },
    });
  }

  send() {
    const p = this.post();
    const body = this.draft.trim();
    if (!p || !body || this.sending()) return;
    this.sending.set(true);
    this.posts.comment(p.id, body).subscribe({
      next: (list) => {
        this.sending.set(false);
        this.draft = '';
        this.setComments(p, list);
      },
      error: (err: HttpErrorResponse) => {
        this.sending.set(false);
        this.toast.add({ severity: 'error', summary: tr('Comment not sent'), detail: tr(err.error?.message ?? 'Try again later.') });
      },
    });
  }

  remove(c: PostComment) {
    const p = this.post();
    if (!p) return;
    this.posts.deleteComment(p.id, c.id).subscribe({
      next: () => this.setComments(p, this.comments().filter((x) => x.id !== c.id)),
      error: () => this.toast.add({ severity: 'error', summary: tr('Something went wrong') }),
    });
  }

  private setComments(p: Post, list: PostComment[]) {
    this.comments.set(list);
    this.post.set({ ...p, comments: list.length });
  }

  /** Deleted, reported or blocked: there is nothing left to show here. */
  gone() {
    setTimeout(() => this.router.navigate(['/']), 900);
  }

  when(iso: string) {
    return new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
}
