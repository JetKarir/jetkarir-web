import { DOCUMENT, DatePipe } from '@angular/common';
import { Component, DestroyRef, RESPONSE_INIT, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Meta } from '@angular/platform-browser';
import { distinctUntilChanged, map, switchMap } from 'rxjs';
import { Post } from '../../../core/models/interface/post.interface';
import { PublicPageService } from '../../../core/services/main/landing/public-page.service';
import { SeoService } from '../../../core/services/seo/seo.service';
import { formatBody } from '../../../shared/reusables/post-card/format';
import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { Failure, readPublic, snippet } from './public-load';

const SITE = 'https://jetkarir.com';

/** A post that is open to everyone, for visitors who are not signed in. */
@Component({
  selector: 'app-public-post',
  imports: [DatePipe, RouterLink, Skeleton],
  templateUrl: './public-post.html',
  styleUrl: './public-page.scss',
})
export class PublicPostPage {
  private api = inject(PublicPageService);
  private seo = inject(SeoService);
  private meta = inject(Meta);
  private document = inject(DOCUMENT);
  private response = inject(RESPONSE_INIT, { optional: true });

  post = signal<Post | null>(null);
  loading = signal(true);
  failed = signal<Failure>(null);

  readonly format = formatBody;
  returnTo = computed(() => ({ returnUrl: `/posts/${this.post()?.id}` }));
  by = computed(() => {
    const p = this.post();
    return p ? (p.team ? { name: p.team.name, link: `/teams/${p.team.username}` } : { name: p.author.name, link: `/@${p.author.username}` }) : null;
  });

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(
        map((p) => p.get('id') ?? ''),
        distinctUntilChanged(),
        switchMap((id) => {
          this.loading.set(true);
          return readPublic(this.api.post(id), this.failed, this.meta, this.response);
        }),
        takeUntilDestroyed(),
      )
      .subscribe((post) => {
        this.post.set(post);
        this.loading.set(false);
        if (post) this.show(post);
      });
    inject(DestroyRef).onDestroy(() => this.document.getElementById('post-ld')?.remove());
  }

  private show(p: Post) {
    const url = `${SITE}/posts/${p.id}`;
    const by = p.team ? p.team.name : p.author.name;
    const image = p.banner?.url ?? p.images[0]?.url;
    this.seo.setPage({
      title: `${p.title} — ${by} | JetKarir`,
      description: snippet(p.body) || p.title,
      canonical: url,
      ogImage: image ?? p.team?.avatarUrl ?? p.author.avatarUrl,
      ogType: 'article',
    });
    this.seo.setJsonLd(
      {
        '@type': 'SocialMediaPosting',
        headline: p.title.slice(0, 110),
        articleBody: p.body,
        url,
        datePublished: p.publishedAt ?? p.createdAt,
        image: image ? [image] : undefined,
        author: p.team
          ? { '@type': 'Organization', name: p.team.name, url: `${SITE}/teams/${p.team.username}` }
          : { '@type': 'Person', name: p.author.name, url: `${SITE}/@${p.author.username}` },
      },
      'post-ld',
    );
  }
}
