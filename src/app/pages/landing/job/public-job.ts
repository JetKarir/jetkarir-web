import { DOCUMENT, DatePipe, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, PLATFORM_ID, RESPONSE_INIT, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Meta } from '@angular/platform-browser';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matBookmarkOutline, matLocationOnOutline, matScheduleOutline, matVerifiedOutline, matWorkOutline } from '@ng-icons/material-symbols/outline';
import { catchError, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';
import { TPipe } from '../../../core/i18n/t.pipe';
import { PublicJob, PublicJobService } from '../../../core/services/main/landing/public-job.service';
import { SeoService } from '../../../core/services/seo/seo.service';
import { formatSalary, locationLabel } from '../../../core/utils/job-format';
import { formatBody } from '../../../shared/reusables/post-card/format';
import { tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';

const SITE = 'https://jetkarir.com';

// schema.org's words for the employment types the app offers
const EMPLOYMENT: Record<string, string> = {
  'full-time': 'FULL_TIME',
  'part-time': 'PART_TIME',
  contract: 'CONTRACTOR',
  freelance: 'CONTRACTOR',
  internship: 'INTERN',
};

/** A job as visitors and search engines see it, rendered on the server. */
@Component({
  selector: 'app-public-job',
  imports: [DatePipe, RouterLink, NgIcon, TPipe, Skeleton],
  providers: [provideIcons({ matBookmarkOutline, matLocationOnOutline, matScheduleOutline, matVerifiedOutline, matWorkOutline })],
  templateUrl: './public-job.html',
  styleUrl: './public-job.scss',
})
export class PublicJobPage {
  private api = inject(PublicJobService);
  private router = inject(Router);
  private seo = inject(SeoService);
  private meta = inject(Meta);
  private document = inject(DOCUMENT);
  private browser = isPlatformBrowser(inject(PLATFORM_ID));
  /** Only there while rendering on the server: what the answer's status and headers will be. */
  private response = inject(RESPONSE_INIT, { optional: true });

  job = signal<PublicJob | null>(null);
  loading = signal(true);
  failed = signal<'missing' | 'error' | null>(null);

  where = computed(() => locationLabel(this.job()?.city, this.job()?.province));
  salary = computed(() => {
    const j = this.job();
    return j ? formatSalary(j.salaryMin, j.salaryMax, j.salaryPeriod) : null;
  });
  returnTo = computed(() => ({ returnUrl: `/jobs/${this.job()?.slug}` }));

  readonly tint = tint;
  readonly format = formatBody;
  readonly pay = formatSalary;

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(
        map((p) => p.get('ref') ?? ''),
        distinctUntilChanged(),
        // the address is rewritten to the slug without reading the same job again
        switchMap((ref) => (ref === this.job()?.slug ? of(this.job()) : this.load(ref))),
        takeUntilDestroyed(),
      )
      .subscribe((job) => {
        this.job.set(job);
        this.loading.set(false);
        if (job) this.show(job);
      });
    inject(DestroyRef).onDestroy(() => {
      this.meta.removeTag('name="robots"');
      this.document.getElementById('job-ld')?.remove();
    });
  }

  private load(ref: string) {
    this.loading.set(true);
    this.failed.set(null);
    return this.api.get(ref).pipe(
      tap((job) => {
        if (job.slug === ref) return;
        // one address per job: an old link or old title moves to the current one
        if (this.response) {
          const headers = new Headers(this.response.headers);
          headers.set('Location', `/jobs/${job.slug}`);
          this.response.status = 301;
          this.response.headers = headers;
        } else if (this.browser) {
          queueMicrotask(() => void this.router.navigate(['/jobs', job.slug], { replaceUrl: true }));
        }
      }),
      catchError((err: HttpErrorResponse) => {
        const missing = err.status === 404;
        this.failed.set(missing ? 'missing' : 'error');
        // a search engine must not file an error page under this address
        if (this.response) this.response.status = missing ? 404 : 503;
        this.meta.updateTag({ name: 'robots', content: 'noindex' });
        return of(null);
      }),
    );
  }

  private show(job: PublicJob) {
    const url = `${SITE}/jobs/${job.slug}`;
    const title = `${job.title} di ${job.company.name}${job.city ? ' — ' + job.city : ''} | JetKarir`;
    const description = job.description.replace(/\s+/g, ' ').trim().slice(0, 155);
    this.seo.setPage({ title, description, canonical: url, ogImage: job.company.logoUrl, ogType: 'article' });
    this.document.getElementById('job-ld')?.remove();
    if (job.closed) {
      this.meta.updateTag({ name: 'robots', content: 'noindex' });
      return;
    }
    this.meta.removeTag('name="robots"');
    this.seo.setJsonLd(this.posting(job, url), 'job-ld');
  }

  /** What search engines read to list the job among jobs. */
  private posting(job: PublicJob, url: string) {
    const remote = job.workMode.toLowerCase() === 'remote';
    const unit = { HOURLY: 'HOUR', DAILY: 'DAY', MONTHLY: 'MONTH', YEARLY: 'YEAR' }[job.salaryPeriod] ?? 'MONTH';
    return {
      '@type': 'JobPosting',
      title: job.title,
      url,
      description: [job.description, job.responsibilities, job.requirements, job.benefits].filter(Boolean).join('\n\n'),
      datePosted: job.publishedAt,
      validThrough: job.deadline,
      employmentType: EMPLOYMENT[job.employmentType.toLowerCase()] ?? 'OTHER',
      hiringOrganization: { '@type': 'Organization', name: job.company.name, logo: job.company.logoUrl },
      jobLocation: {
        '@type': 'Place',
        address: { '@type': 'PostalAddress', addressLocality: job.city, addressRegion: job.province, addressCountry: job.countryCode },
      },
      jobLocationType: remote ? 'TELECOMMUTE' : undefined,
      applicantLocationRequirements: remote ? { '@type': 'Country', name: job.countryCode } : undefined,
      baseSalary:
        job.salaryMin || job.salaryMax
          ? {
              '@type': 'MonetaryAmount',
              currency: 'IDR',
              value: { '@type': 'QuantitativeValue', minValue: job.salaryMin, maxValue: job.salaryMax, unitText: unit },
            }
          : undefined,
    };
  }
}
