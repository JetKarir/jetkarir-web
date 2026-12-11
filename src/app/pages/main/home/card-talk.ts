import { Component, HostListener, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matCloseOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../core/i18n/t.pipe';
import { ActionBar } from './action-bar';
import { Discussion } from './discussion';
import { FeedItem, isAd } from './feed';
import { FeedCard } from './feed-card';
import { Swipe } from './swipe';

/** A card beside its comments, in a pop-up. */
@Component({
  selector: 'app-card-talk',
  imports: [RouterLink, NgIcon, TPipe, ActionBar, Discussion, FeedCard, Swipe],
  providers: [provideIcons({ matCloseOutline })],
  template: `
    <div class="talk" (click)="$event.target === $event.currentTarget && closed.emit()">
      <div class="talk__box" role="dialog" aria-modal="true" [attr.aria-label]="'Comments' | t">
        <button type="button" class="talk__x" (click)="closed.emit()" [attr.aria-label]="'Close' | t"><ng-icon name="matCloseOutline" size="24px" /></button>
        <div class="talk__grid" [class.is-single]="!panel()">
          @for (it of [item()]; track it.key) {
            <div class="talk__left">
              <app-swipe class="talk__card" [rightLabel]="rightLabel()" [disabled]="busy()" (left)="skip.emit()" (right)="right.emit()">
                <div class="talk__body">
                  @if (ownState()) {
                    <div class="talk__own">
                      <span [attr.data-state]="ownState()">{{ ownState() | t }}</span>
                      <a [routerLink]="manageLink()">{{ 'Manage' | t }}</a>
                    </div>
                  }
                  <app-feed-card [item]="it" [detail]="true" (offer)="offer.emit()" (removed)="removed.emit()" (blocked)="blocked.emit()" (reported)="reported.emit($event)" />
                </div>
              </app-swipe>
              <app-action-bar [saved]="saved()" [disabled]="busy()" [acceptLabel]="acceptLabel()" (skip)="skip.emit()" (save)="save.emit()" (share)="share.emit()" (comment)="panel.set(true)" (accept)="accept.emit()" />
            </div>
          }
          @if (panel()) {
            <app-discussion [item]="item()" (closed)="panel.set(false)" />
          }
        </div>
      </div>
    </div>
  `,
  styleUrl: './card-talk.scss',
})
export class CardTalk {
  item = input.required<FeedItem>();
  saved = input(false);
  busy = input(false);
  acceptLabel = input('Apply');
  /** Draft, Active or Closed when the card is mine; empty otherwise. */
  ownState = input('');
  manageLink = input<string[]>([]);

  skip = output<void>();
  /** The check button. */
  accept = output<void>();
  /** The card thrown to the right. */
  right = output<void>();
  save = output<void>();
  share = output<void>();
  offer = output<void>();
  removed = output<void>();
  blocked = output<void>();
  reported = output<string>();
  closed = output<void>();

  panel = signal(true);
  /** Mine and ads can only be passed, whichever way they are thrown. */
  rightLabel = computed(() => {
    const item = this.item();
    return this.ownState() || isAd(item) ? '' : item.job ? 'APPLY' : 'LIKE';
  });

  @HostListener('document:keydown.escape')
  escape() {
    this.closed.emit();
  }
}
