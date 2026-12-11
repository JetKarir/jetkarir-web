import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matArrowBackOutline, matSearchOutline } from '@ng-icons/material-symbols/outline';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { forkJoin } from 'rxjs';
import { tr } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { Ad, Post, PostStats } from '../../../core/models/interface/post.interface';
import { PostService } from '../../../core/services/main/post/post.service';
import { initials, tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { InsightCard } from '../../../shared/reusables/insight/insight';
import { postInsights } from '../../../shared/utils/insights';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { postState } from '../../../shared/reusables/post-status-card/post-status-card';
import { Back } from '../../../shared/directives/back';

/** How one of my posts is doing (/posts/:id/manage). */
@Component({
  selector: 'app-post-manage',
  imports: [Back, Skeleton, RouterLink, NgIcon, TPipe, ToastModule, MainWidget, InsightCard],
  providers: [MessageService, provideIcons({ matArrowBackOutline, matSearchOutline })],
  templateUrl: './post-manage.html',
  styleUrls: ['../../../shared/styles/edit-page.scss', './post-manage.scss'],
})
export class PostManagePage {
  private posts = inject(PostService);
  private toast = inject(MessageService);

  post = signal<Post | null>(null);
  stats = signal<PostStats | null>(null);
  loading = signal(true);
  failed = signal(false);
  checking = signal(false);
  tab = signal<'dashboard' | 'likes'>('dashboard');
  query = signal('');
  initials = initials;
  tint = tint;

  state = computed(() => (this.post() ? postState(this.post()!) : 'Draft'));

  insights = computed(() => (this.stats() ? postInsights(this.stats()!) : []));

  /** Bars of the last 7 days, as a share of the busiest one. */
  chart = computed(() => {
    const days = this.stats()?.days ?? [];
    const total = (d: PostStats['days'][number]) => d.views + d.likes + d.comments;
    const top = Math.max(1, ...days.map(total));
    return days.map((d) => ({
      ...d,
      height: Math.round((total(d) / top) * 100),
      label: new Date(`${d.date}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short' }),
    }));
  });

  people = computed(() => {
    const q = this.query().trim().toLowerCase();
    return (this.stats()?.people ?? []).filter((p) => `${p.name} ${p.username} ${p.headline}`.toLowerCase().includes(q));
  });

  private id = '';

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((params) => {
        this.id = params.get('id') ?? '';
        this.load();
      });
  }

  load() {
    this.loading.set(true);
    this.failed.set(false);
    forkJoin({ post: this.posts.get(this.id), stats: this.posts.stats(this.id) }).subscribe({
      next: ({ post, stats }) => {
        this.post.set(post);
        this.stats.set(stats);
        this.loading.set(false);
        // back from the payment page: ask how the payment went
        if (stats.ad?.status === 'PENDING') this.check(stats.ad, false);
      },
      error: () => {
        this.loading.set(false);
        this.failed.set(true);
      },
    });
  }

  check(ad: Ad, loud = true) {
    if (this.checking()) return;
    this.checking.set(true);
    this.posts.syncAd(ad.id).subscribe({
      next: (next) => {
        this.checking.set(false);
        this.stats.update((s) => s && { ...s, ad: next });
        // a paid draft is published by now
        if (next.status === 'ACTIVE') this.posts.get(this.id).subscribe((p) => this.post.set(p));
      },
      error: () => {
        this.checking.set(false);
        if (loud) this.toast.add({ severity: 'error', summary: tr('Something went wrong'), detail: tr('Try again later.') });
      },
    });
  }

  money(amount: number) {
    return `Rp${amount.toLocaleString('id-ID')}`;
  }

  date(value?: string) {
    return value ? new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  }
}
