import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, RESPONSE_INIT, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Meta } from '@angular/platform-browser';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matArrowForwardOutline, matLocationOnOutline } from '@ng-icons/material-symbols/outline';
import { catchError, combineLatest, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';
import { TPipe } from '../../../core/i18n/t.pipe';
import { PublicJobList, PublicJobService } from '../../../core/services/main/landing/public-job.service';
import { SeoService } from '../../../core/services/seo/seo.service';
import { formatSalary } from '../../../core/utils/job-format';
import { tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';

const SITE = 'https://jetkarir.com';

/** The open jobs as a list a search engine can walk: all of them, or one city's. */
@Component({
  selector: 'app-job-list',
  imports: [RouterLink, NgIcon, TPipe, Skeleton],
  providers: [provideIcons({ matArrowForwardOutline, matLocationOnOutline })],
  templateUrl: './job-list.html',
  styleUrl: './job-list.scss',
})
export class JobListPage {
  private api = inject(PublicJobService);
  private seo = inject(SeoService);
  private meta = inject(Meta);
  private document = inject(DOCUMENT);
  /** Only there while rendering on the server: the answer's status. */
  private response = inject(RESPONSE_INIT, { optional: true });

  list = signal<PublicJobList | null>(null);
  loading = signal(true);
  failed = signal<'missing' | 'error' | null>(null);

  readonly tint = tint;
  readonly pay = formatSalary;
  heading = computed(() => (this.list()?.city ? `Lowongan kerja di ${this.list()!.city!.name}` : 'Lowongan kerja terbaru'));
  pages = computed(() => Array.from({ length: this.list()?.pages ?? 0 }, (_, i) => i + 1));

  constructor() {
    const route = inject(ActivatedRoute);
    combineLatest([route.paramMap.pipe(map((p) => p.get('city') ?? '')), route.queryParamMap.pipe(map((q) => Math.max(1, Number(q.get('page')) || 1)))])
      .pipe(
        distinctUntilChanged((a, b) => a[0] === b[0] && a[1] === b[1]),
        switchMap(([city, page]) => this.load(city, page)),
        takeUntilDestroyed(),
      )
      .subscribe((list) => {
        this.list.set(list);
        this.loading.set(false);
        if (list) this.show(list);
      });
    inject(DestroyRef).onDestroy(() => {
      this.meta.removeTag('name="robots"');
      this.document.getElementById('joblist-ld')?.remove();
    });
  }

  private load(city: string, page: number) {
    this.loading.set(true);
    this.failed.set(null);
    return this.api.list(city, page).pipe(
      tap(() => this.meta.removeTag('name="robots"')),
      catchError((err: HttpErrorResponse) => {
        const missing = err.status === 404;
        this.failed.set(missing ? 'missing' : 'error');
        if (this.response) this.response.status = missing ? 404 : 503;
        this.meta.updateTag({ name: 'robots', content: 'noindex' });
        return of(null);
      }),
    );
  }

  address(list: PublicJobList, page = list.page) {
    const base = list.city ? `/lowongan/${list.city.slug}` : '/lowongan';
    return page > 1 ? `${base}?page=${page}` : base;
  }

  private show(list: PublicJobList) {
    const where = list.city ? ` di ${list.city.name}` : '';
    const title = `Lowongan Kerja${where}${list.page > 1 ? ` — Halaman ${list.page}` : ''} | JetKarir`;
    const description = `${list.total} lowongan kerja${where} yang sedang dibuka di JetKarir. Lihat gaji, lokasi, dan syaratnya, lalu lamar langsung.`;
    this.seo.setPage({ title, description, canonical: SITE + this.address(list) });
    this.seo.setJsonLd(
      {
        '@type': 'ItemList',
        name: `Lowongan kerja${where}`,
        numberOfItems: list.total,
        itemListElement: list.items.map((job, i) => ({
          '@type': 'ListItem',
          position: (list.page - 1) * 12 + i + 1,
          url: `${SITE}/jobs/${job.slug}`,
          name: `${job.title} di ${job.companyName}`,
        })),
      },
      'joblist-ld',
    );
  }
}
