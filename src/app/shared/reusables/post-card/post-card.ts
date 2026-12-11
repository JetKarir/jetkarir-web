import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matAttachFileOutline, matBarChartOutline, matBlockOutline, matFlagOutline, matVerifiedOutline, matBookmarkOutline, matChatBubbleOutline, matDeleteOutline, matEditOutline, matFavoriteOutline, matMoreVertOutline, matMusicNoteOutline, matShareOutline } from '@ng-icons/material-symbols/outline';
import { matBookmarkFillOutline, matFavoriteFillOutline } from '@ng-icons/material-symbols/outline';
import { MessageService } from 'primeng/api';
import { tr } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { Post } from '../../../core/models/interface/post.interface';
import { AccountService } from '../../../core/services/main/settings/account.service';
import { PostService } from '../../../core/services/main/post/post.service';
import { initials, tint } from '../main-contacts/main-contacts';
import { formatBody } from './format';
import { sharePost } from './share';
import { OpenDetail } from '../detail-dialog/open-detail';

/** One feed post. It saves its own likes and saves; the parent hears about removals. */
@Component({
  selector: 'app-post-card',
  imports: [OpenDetail, NgTemplateOutlet, NgIcon, RouterLink, TPipe],
  providers: [provideIcons({ matAttachFileOutline, matBarChartOutline, matBlockOutline, matFlagOutline, matVerifiedOutline, matMusicNoteOutline, matBookmarkOutline, matChatBubbleOutline, matDeleteOutline, matEditOutline, matFavoriteOutline, matMoreVertOutline, matShareOutline, matBookmarkFillOutline, matFavoriteFillOutline })],
  templateUrl: './post-card.html',
  styleUrl: './post-card.scss',
  host: { '(document:click)': 'closeMenu($event)' },
})
export class PostCard {
  post = input.required<Post>();
  /** Off where the page has its own action bar (the home feed). */
  actions = input(true);
  /** The home feed's look: a cover with the author's picture on it, then the title. */
  preview = input(false);
  /** The preview names the author by username, as the design does. */
  handle = computed(() => {
    const by = this.view().team ?? this.view().author;
    return by.username ? '@' + by.username : by.name;
  });
  cover = computed(() => this.view().banner?.url ?? this.view().images[0]?.url);
  /** The post is gone from this reader's view: deleted, reported or its author blocked. */
  removed = output<Post>();
  /** My like or save changed. */
  changed = output<Post>();

  private posts = inject(PostService);
  private account = inject(AccountService);
  private router = inject(Router);
  private toast = inject(MessageService, { optional: true });

  /** What is shown, kept in step with the input and with my own taps. */
  view = linkedSignal(() => this.post());
  body = computed(() => formatBody(this.view().body));
  menu = signal<'closed' | 'open' | 'report' | 'delete'>('closed');
  busy = signal(false);
  initials = initials;
  tint = tint;

  name = computed(() => this.view().team?.name ?? this.view().author.name);
  avatar = computed(() => (this.view().team ? this.view().team!.avatarUrl : this.view().author.avatarUrl));
  link = computed(() => (this.view().team ? ['/teams', this.view().team!.username] : ['/@' + this.view().author.username]));
  date = computed(() => new Date(this.view().publishedAt ?? this.view().createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }));
  expired = computed(() => !!this.view().expiresAt && new Date(this.view().expiresAt!).getTime() < Date.now());

  toggle(kind: 'LIKE' | 'SAVE') {
    if (this.busy()) return;
    const p = this.view();
    const on = kind === 'LIKE' ? !p.liked : !p.saved;
    this.busy.set(true);
    this.posts.react(p.id, kind, on).subscribe({
      next: () => {
        this.busy.set(false);
        const next = kind === 'LIKE' ? { ...p, liked: on, likes: p.likes + (on ? 1 : -1) } : { ...p, saved: on };
        this.view.set(next);
        this.changed.emit(next);
      },
      error: () => this.failed(),
    });
  }

  share() {
    sharePost(this.view()).then((copied) => {
      if (copied) this.toast?.add({ severity: 'success', summary: tr('Link copied') });
    });
  }

  closeMenu(event: Event) {
    if (this.menu() !== 'closed' && !(event.target as Element).closest('.post__menu-wrap')) this.menu.set('closed');
  }

  report(reason: string) {
    this.finish(this.posts.report(this.view().id, reason), 'Thanks, the post is hidden and will be reviewed.');
  }

  block() {
    this.finish(this.account.block(this.view().author.username), 'Account blocked.');
  }

  remove() {
    this.finish(this.posts.remove(this.view().id), 'Post deleted.');
  }

  manage() {
    this.router.navigate(['/posts', this.view().id, 'manage']);
  }

  edit() {
    this.router.navigate(['/posts', this.view().id, 'edit']);
  }

  private finish(request: ReturnType<PostService['remove']> | ReturnType<AccountService['block']>, done: string) {
    if (this.busy()) return;
    this.busy.set(true);
    this.menu.set('closed');
    (request as ReturnType<PostService['remove']>).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast?.add({ severity: 'success', summary: tr(done) });
        this.removed.emit(this.view());
      },
      error: () => this.failed(),
    });
  }

  private failed() {
    this.busy.set(false);
    this.toast?.add({ severity: 'error', summary: tr('Something went wrong'), detail: tr('Try again later.') });
  }
}
