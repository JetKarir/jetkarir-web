import { Component, input, output } from '@angular/core';
import { PostCard } from '../../../shared/reusables/post-card/post-card';
import { AdCard } from './ad-card';
import { FeedItem, isAd } from './feed';
import { JobCard } from './job-card';

/** One item drawn as what it is: an ad, a post or a job. */
@Component({
  selector: 'app-feed-card',
  imports: [AdCard, JobCard, PostCard],
  template: `
    @let item_ = item();
    @if (isAd(item_)) {
      <app-ad-card [item]="item_" [detail]="detail()" (open)="offer.emit()" />
    } @else if (item_.post) {
      <app-post-card [post]="item_.post" [actions]="false" [preview]="true" (removed)="removed.emit()" />
    } @else {
      <app-job-card [job]="item_.job!" [detail]="detail()" (blocked)="blocked.emit()" (reported)="reported.emit($event)" />
    }
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
      min-height: 0;
    }

    /* a post fills the card and scrolls inside it */
    app-post-card {
      display: block;
      height: 100%;
      overflow-y: auto;
      scrollbar-width: thin;
      border: 1px solid #d8dde8;
      border-radius: 16px;
      background: #fff;
      box-shadow: 0 8px 24px rgba(2, 21, 65, 0.08);

      ::ng-deep .post {
        border: 0;
        border-radius: 0;
      }
    }
  `,
})
export class FeedCard {
  item = input.required<FeedItem>();
  detail = input(false);
  offer = output<void>();
  removed = output<void>();
  blocked = output<void>();
  reported = output<string>();
  isAd = isAd;
}
