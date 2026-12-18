import { Component, computed, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matCampaignOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../core/i18n/t.pipe';
import { formatBody } from '../../../shared/reusables/post-card/format';
import { FeedItem, owner } from './feed';

/** A promoted job or post, drawn as an advertisement instead of an ordinary card. */
@Component({
  selector: 'app-ad-card',
  imports: [NgIcon, TPipe],
  providers: [provideIcons({ matCampaignOutline })],
  host: { '[class.is-detail]': 'detail()' },
  template: `
    @let ad_ = ad();
    <div class="banner">
      @if (ad_.cover) {
        <img [src]="ad_.cover" alt="" draggable="false" />
      }
      <span class="badge">Sponsored</span>
      <span class="mark"><ng-icon name="matCampaignOutline" size="25px" /></span>
    </div>
    <div class="body">
      <h2>{{ ad_.title }}</h2>
      <p class="by">{{ ad_.username ? '@' + ad_.username : ad_.name }} · {{ 'Ad' | t }}</p>
      @if (ad_.tags.length) {
        <div class="tags">
          @for (tag of ad_.tags; track tag) {
            <span>#{{ tag }}</span>
          }
        </div>
      }
      @if (ad_.video) {
        <video [src]="ad_.video" controls muted playsinline preload="metadata"></video>
      } @else if (ad_.image) {
        <img class="media" [src]="ad_.image" alt="" draggable="false" />
      }
      <div class="text" [innerHTML]="ad_.text"></div>
      <button type="button" class="more" (click)="open.emit()">{{ ad_.action || ('Learn More' | t) }}</button>
    </div>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
      overflow-y: auto;
      scrollbar-width: thin;
      border: 1px solid #c5c6d0;
      border-radius: 12px;
      background: #fff;
      box-shadow: 0 8px 24px rgba(2, 21, 65, 0.08);
      overflow-wrap: anywhere;
    }

    :host.is-detail {
      border-color: #d8dde8;
      border-radius: 16px;
    }

    .banner {
      position: relative;
      height: 6rem;
      background: #021541;
    }

    .banner > img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0.55;
    }

    .badge {
      position: absolute;
      top: 1rem;
      right: 1rem;
      padding: 0.25rem 0.75rem;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.9);
      color: #596171;
      font-size: 0.875rem;
      font-weight: 600;
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }

    .mark {
      position: absolute;
      bottom: -1.75rem;
      left: 1.25rem;
      display: grid;
      place-items: center;
      width: 3.5rem;
      height: 3.5rem;
      border: 4px solid #fff;
      border-radius: 50%;
      background: #fdc003;
      color: #021541;
    }

    .body {
      padding: 2.25rem 1rem 1rem;
    }

    h2 {
      font-family: 'Hanken Grotesk', 'DM Sans', sans-serif;
      margin: 0;
      color: #021541;
      font-size: 1.125rem;
      font-weight: 600;
      line-height: 1.5rem;
    }

    :host.is-detail .body {
      padding: 2.5rem 1.25rem 1.25rem;
    }

    :host.is-detail h2 {
      font-size: 1.25rem;
      line-height: 1.75rem;
    }

    .by {
      margin: 0.25rem 0 0;
      color: #596171;
      font-size: 0.875rem;
    }

    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: 0.75rem;
    }

    .tags span {
      padding: 0.25rem 0.5rem;
      border-radius: 6px;
      background: #eff4ff;
      color: #26324a;
      font-size: 0.875rem;
      font-weight: 500;
    }

    video,
    .media {
      display: block;
      width: 100%;
      aspect-ratio: 16 / 9;
      margin-top: 0.75rem;
      border-radius: 12px;
      background: #021541;
      object-fit: cover;
    }

    .text {
      margin-top: 0.75rem;
      color: #596171;
      font-size: 0.875rem;
      line-height: 1rem;
    }

    .text ::ng-deep p {
      margin: 0;
      color: inherit;
      font-size: inherit;
      line-height: inherit;
    }

    .more {
      width: 100%;
      min-height: 2.5rem;
      margin-top: 1rem;
      border: 0;
      border-radius: 12px;
      background: #e5eeff;
      color: #021541;
      font: inherit;
      font-size: 0.875rem;
      font-weight: 700;
      cursor: pointer;
    }

    .more:hover {
      background: #dce9ff;
    }
  `,
})
export class AdCard {
  item = input.required<FeedItem>();
  detail = input(false);
  open = output<void>();

  ad = computed(() => {
    const item = this.item();
    const { job, post } = item;
    const by = owner(item);
    return {
      title: job?.title ?? post!.title,
      name: by.name,
      username: by.username,
      cover: job?.bannerUrl ?? post?.banner?.url,
      tags: job ? (job.tags ?? []) : post!.hashtags,
      video: post?.attachments.find((a) => a.kind === 'VIDEO')?.url,
      image: post?.images[0]?.url,
      text: formatBody(job ? (job.description ?? '') : post!.body),
      /** The button text the advertiser chose, when the post has one. */
      action: post?.buttonUrl ? post.buttonLabel : '',
    };
  });
}
