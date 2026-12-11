import { Component, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matBookmarkFillOutline, matBookmarkOutline, matChatBubbleOutline, matCheckOutline, matCloseOutline, matForwardOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../core/i18n/t.pipe';

/** The buttons under a card: skip, save, share, comment and the card's own main action. */
@Component({
  selector: 'app-action-bar',
  imports: [NgIcon, TPipe],
  providers: [provideIcons({ matBookmarkFillOutline, matBookmarkOutline, matChatBubbleOutline, matCheckOutline, matCloseOutline, matForwardOutline })],
  host: { '[class.is-small]': 'small()' },
  template: `
    <button type="button" class="round round--skip" (click)="skip.emit()" [disabled]="disabled()" [attr.aria-label]="'Skip' | t" [title]="'Skip' | t">
      <ng-icon name="matCloseOutline" [size]="small() ? '23px' : '26px'" />
    </button>
    <div class="pill">
      <button type="button" (click)="save.emit()" [disabled]="disabled()" [attr.aria-pressed]="saved()" [attr.aria-label]="'Save' | t" [title]="'Save' | t">
        <ng-icon [name]="saved() ? 'matBookmarkFillOutline' : 'matBookmarkOutline'" [size]="small() ? '22px' : '25px'" />
      </button>
      <button type="button" (click)="share.emit()" [disabled]="disabled()" [attr.aria-label]="'Share' | t" [title]="'Share' | t">
        <ng-icon name="matForwardOutline" [size]="small() ? '22px' : '25px'" />
      </button>
      <button type="button" (click)="comment.emit()" [disabled]="disabled()" [attr.aria-label]="'Comments' | t" [title]="'Comments' | t">
        <ng-icon name="matChatBubbleOutline" [size]="small() ? '22px' : '25px'" />
      </button>
    </div>
    <button type="button" class="round round--yes" (click)="accept.emit()" [disabled]="disabled()" [attr.aria-label]="acceptLabel() | t" [title]="acceptLabel() | t">
      <ng-icon name="matCheckOutline" [size]="small() ? '23px' : '26px'" />
    </button>
  `,
  styles: `
    :host {
      --size: 3rem;
      display: flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      gap: 1rem;
      padding: 0.75rem 0;
    }

    :host.is-small {
      --size: 2.75rem;
    }

    button {
      display: grid;
      place-items: center;
      width: var(--size);
      height: var(--size);
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      cursor: pointer;
    }

    button:disabled {
      cursor: default;
      opacity: 0.5;
    }

    button:active:not(:disabled) {
      transform: scale(0.95);
    }

    .round {
      border-radius: 50%;
      color: #fff;
    }

    .round--skip {
      background: #ba1a1a;
    }

    .round--yes {
      background: #021541;
    }

    .pill {
      display: flex;
      align-items: center;
      height: var(--size);
      padding: 0 0.375rem;
      border-radius: 999px;
      background: #fdc003;
      color: #6c5000;
    }
  `,
})
export class ActionBar {
  /** The job card of the feed has slightly smaller buttons than posts and ads. */
  small = input(false);
  saved = input(false);
  disabled = input(false);
  acceptLabel = input('Apply');
  skip = output<void>();
  save = output<void>();
  share = output<void>();
  comment = output<void>();
  accept = output<void>();
}
