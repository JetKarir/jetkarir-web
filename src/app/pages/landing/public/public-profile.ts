import { DatePipe } from '@angular/common';
import { Component, DestroyRef, RESPONSE_INIT, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Meta } from '@angular/platform-browser';
import { DOCUMENT } from '@angular/common';
import { distinctUntilChanged, map, switchMap } from 'rxjs';
import { PublicProfile } from '../../../core/models/interface/profile.interface';
import { PublicPageService } from '../../../core/services/main/landing/public-page.service';
import { SeoService } from '../../../core/services/seo/seo.service';
import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { Failure, readPublic, snippet } from './public-load';

const SITE = 'https://jetkarir.com';

/**
 * A person's profile for visitors who are not signed in. It follows the privacy the owner chose:
 * PRIVATE profiles are not found; LIMITED ones show the header only and stay out of search;
 * PUBLIC ones show the sections the owner made visible and may be indexed.
 */
@Component({
  selector: 'app-public-profile',
  imports: [DatePipe, RouterLink, Skeleton],
  templateUrl: './public-profile.html',
  styleUrl: './public-page.scss',
})
export class PublicProfilePage {
  private api = inject(PublicPageService);
  private seo = inject(SeoService);
  private meta = inject(Meta);
  private document = inject(DOCUMENT);
  private response = inject(RESPONSE_INIT, { optional: true });

  person = signal<PublicProfile | null>(null);
  loading = signal(true);
  failed = signal<Failure>(null);

  where = computed(() => [this.person()?.city, this.person()?.province, this.person()?.countryName].filter(Boolean).join(', '));
  returnTo = computed(() => ({ returnUrl: `/@${this.person()?.username}` }));
  full = computed(() => this.person()?.visibility === 'PUBLIC');

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(
        map((p) => (p.get('username') ?? '').replace(/^@/, '')),
        distinctUntilChanged(),
        switchMap((name) => {
          this.loading.set(true);
          return readPublic(this.api.profile(name), this.failed, this.meta, this.response);
        }),
        takeUntilDestroyed(),
      )
      .subscribe((person) => {
        this.person.set(person);
        this.loading.set(false);
        if (person) this.show(person);
      });
    inject(DestroyRef).onDestroy(() => this.document.getElementById('person-ld')?.remove());
  }

  private show(p: PublicProfile) {
    const url = `${SITE}/@${p.username}`;
    const title = `${p.fullName}${p.headline ? ' — ' + p.headline : ''} | JetKarir`;
    // only a PUBLIC profile is listed; a limited one is not, whatever the link
    const indexable = p.visibility === 'PUBLIC';
    this.seo.setPage({
      title,
      description: snippet(p.summary) || snippet(p.headline) || `Lihat profil ${p.fullName} di JetKarir.`,
      canonical: url,
      ogImage: p.avatarUrl ?? undefined,
      ogType: 'profile',
      noindex: !indexable,
    });
    this.document.getElementById('person-ld')?.remove();
    if (!indexable) return;
    this.seo.setJsonLd(
      {
        '@type': 'ProfilePage',
        mainEntity: {
          '@type': 'Person',
          name: p.fullName,
          url,
          jobTitle: p.headline ?? undefined,
          image: p.avatarUrl ?? undefined,
          description: snippet(p.summary, 300) || undefined,
          address: p.city || p.countryName ? { '@type': 'PostalAddress', addressLocality: p.city ?? undefined, addressCountry: p.countryName ?? undefined } : undefined,
          knowsAbout: p.skills.map((s) => s.customName || s.name),
        },
      },
      'person-ld',
    );
  }

  show_(key: string) {
    return this.person()?.sections.find((s) => s.key === key)?.visible !== false;
  }
}
