import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, RESPONSE_INIT, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Meta } from '@angular/platform-browser';
import { distinctUntilChanged, map, switchMap } from 'rxjs';
import { Team } from '../../../core/models/interface/team.interface';
import { PublicPageService } from '../../../core/services/main/landing/public-page.service';
import { SeoService } from '../../../core/services/seo/seo.service';
import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { Failure, readPublic, snippet } from './public-load';

const SITE = 'https://jetkarir.com';

/** A company page for visitors who are not signed in. */
@Component({
  selector: 'app-public-team',
  imports: [RouterLink, Skeleton],
  templateUrl: './public-team.html',
  styleUrl: './public-page.scss',
})
export class PublicTeamPage {
  private api = inject(PublicPageService);
  private seo = inject(SeoService);
  private meta = inject(Meta);
  private document = inject(DOCUMENT);
  private response = inject(RESPONSE_INIT, { optional: true });

  team = signal<Team | null>(null);
  loading = signal(true);
  failed = signal<Failure>(null);

  where = computed(() => [this.team()?.city, this.team()?.countryName].filter(Boolean).join(', '));
  returnTo = computed(() => ({ returnUrl: `/teams/${this.team()?.username}` }));

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(
        map((p) => p.get('username') ?? ''),
        distinctUntilChanged(),
        switchMap((name) => {
          this.loading.set(true);
          return readPublic(this.api.team(name), this.failed, this.meta, this.response);
        }),
        takeUntilDestroyed(),
      )
      .subscribe((team) => {
        this.team.set(team);
        this.loading.set(false);
        if (team) this.show(team);
      });
    inject(DestroyRef).onDestroy(() => this.document.getElementById('team-ld')?.remove());
  }

  private show(t: Team) {
    const url = `${SITE}/teams/${t.username}`;
    this.seo.setPage({
      title: `${t.name}${t.tagline ? ' — ' + t.tagline : ''} | JetKarir`,
      description: snippet(t.about) || snippet(t.tagline) || `Profil ${t.name} di JetKarir${t.hiringCount ? `, ${t.hiringCount} lowongan dibuka` : ''}.`,
      canonical: url,
      ogImage: t.avatarUrl ?? undefined,
    });
    this.seo.setJsonLd(
      {
        '@type': 'Organization',
        name: t.name,
        url,
        logo: t.avatarUrl ?? undefined,
        description: snippet(t.about, 300) || undefined,
        foundingDate: t.foundedYear ? String(t.foundedYear) : undefined,
        sameAs: t.website ? [t.website] : undefined,
        address: t.city || t.countryName ? { '@type': 'PostalAddress', addressLocality: t.city ?? undefined, addressCountry: t.countryName ?? undefined } : undefined,
      },
      'team-ld',
    );
  }
}
