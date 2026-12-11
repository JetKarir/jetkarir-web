import { Injectable, inject, DOCUMENT } from '@angular/core';
import { Title, Meta } from '@angular/platform-browser';

export interface SeoConfig {
  title: string;
  description: string;
  keywords?: string;
  canonical?: string;
  ogImage?: string;
  ogType?: string;
  /** the page is kept out of search results */
  noindex?: boolean;
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private titleService = inject(Title);
  private meta = inject(Meta);
  private document = inject(DOCUMENT);

  setPage(config: SeoConfig): void {
    // a path on this site, or a full address (a company logo, a profile photo)
    const image = config.ogImage
      ? /^https?:\/\//.test(config.ogImage)
        ? config.ogImage
        : `https://jetkarir.com${config.ogImage}`
      : 'https://jetkarir.com/images/foto_landing_hero.jpg';
    const type = config.ogType ?? 'website';

    this.titleService.setTitle(config.title);

    this.meta.updateTag({ name: 'description', content: config.description });

    if (config.keywords) {
      this.meta.updateTag({ name: 'keywords', content: config.keywords });
    }

    this.meta.updateTag({ property: 'og:title', content: config.title });
    this.meta.updateTag({ property: 'og:description', content: config.description });
    this.meta.updateTag({ property: 'og:image', content: image });
    this.meta.updateTag({ property: 'og:type', content: type });
    this.meta.updateTag({ property: 'og:site_name', content: 'JetKarir' });
    this.meta.updateTag({ property: 'og:locale', content: 'id_ID' });

    if (config.noindex) this.meta.updateTag({ name: 'robots', content: 'noindex' });
    else this.meta.updateTag({ name: 'robots', content: 'index, follow' });

    if (config.canonical) {
      this.meta.updateTag({ property: 'og:url', content: config.canonical });
      this.setCanonical(config.canonical);
    }

    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: config.title });
    this.meta.updateTag({ name: 'twitter:description', content: config.description });
    this.meta.updateTag({ name: 'twitter:image', content: image });
  }

  setJsonLd(data: object, id: string): void {
    const existing = this.document.getElementById(id);
    if (existing) existing.remove();

    const script = this.document.createElement('script');
    script.type = 'application/ld+json';
    script.id = id;
    // '<' is escaped so that text written by users cannot close the script element
    script.text = JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c');
    this.document.head.appendChild(script);
  }

  private setCanonical(url: string): void {
    let link = this.document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.rel = 'canonical';
      this.document.head.appendChild(link);
    }
    link.href = url;
  }
}
