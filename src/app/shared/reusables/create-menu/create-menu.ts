import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TPipe } from '../../../core/i18n/t.pipe';
import { Modal } from '../modal/modal';

/** Whether the dialog is open; any Post button may set it. */
export const createMenuOpen = signal(false);

/**
 * The "what do you want to publish" dialog behind every Post button. It lives in the main
 * layout, since inside a sidebar it would be stacked under the page.
 */
@Component({
  selector: 'app-create-menu',
  imports: [Modal, TPipe],
  template: `
    @if (open()) {
      <app-modal [title]="'Create New Post' | t" width="576px" [plain]="true" (closed)="open.set(false)">
        <p class="cm__intro">{{ 'Choose what you want to publish on JetKarir.' | t }}</p>
        @for (choice of choices; track choice.url) {
          <button type="button" class="cm__choice" (click)="go(choice.url)">
            <span class="cm__tile">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path [attr.d]="choice.icon" />
              </svg>
            </span>
            <span class="cm__text">
              <span class="cm__head"><strong>{{ choice.title | t }}</strong><span class="cm__badge">{{ choice.badge | t }}</span></span>
              <span class="cm__desc">{{ choice.text | t }}</span>
            </span>
            <span class="cm__arrow">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </span>
          </button>
        }
      </app-modal>
    }
  `,
  styles: `
    .cm__intro { margin: 0 0 1.25rem; font-size: 0.8125rem; line-height: 1.25rem; color: #596171; }
    .cm__choice {
      display: flex; align-items: center; gap: 1rem; width: 100%; min-height: 6rem; padding: 1rem;
      border: 1px solid #d8dde8; border-radius: 12px; background: #fff; color: #021541; text-align: left; cursor: pointer;
      transition: border-color 0.15s, background 0.15s;
    }
    .cm__choice + .cm__choice { margin-top: 0.75rem; }
    .cm__choice:hover { border-color: #345bba; background: #f8faff; }
    .cm__choice:focus-visible { outline: 2px solid #021541; outline-offset: 2px; }
    .cm__tile { display: grid; flex-shrink: 0; place-items: center; width: 3rem; height: 3rem; border-radius: 12px; background: #eff4ff; }
    .cm__tile svg { width: 1.25rem; height: 1.25rem; }
    .cm__text { display: flex; flex: 1; flex-direction: column; gap: 0.25rem; min-width: 0; }
    .cm__head { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
    .cm__head strong { font-size: 0.8125rem; line-height: 1.25rem; color: #0b1c30; }
    .cm__badge { padding: 0.25rem 0.625rem; border-radius: 999px; background: #fff1c7; font-size: 0.8125rem; line-height: 1rem; color: #7a5100; }
    .cm__desc { font-size: 0.8125rem; line-height: 1.25rem; color: #596171; }
    .cm__arrow { display: grid; flex-shrink: 0; place-items: center; width: 2.25rem; height: 2.25rem; transition: transform 0.15s; }
    .cm__arrow svg { width: 1rem; height: 1rem; }
    .cm__choice:hover .cm__arrow { transform: translateX(2px); }
  `,
})
export class CreateMenu {
  private router = inject(Router);
  open = createMenuOpen;
  readonly choices = [
    { title: 'Feed Posting', badge: 'Portfolio', text: 'Share projects, portfolios, and professional insights.', url: '/posts/new', icon: 'M5 3h9l5 5v13H5V3Zm9 0v6h5M8 13h8m-8 4h6' },
    { title: 'Active Hiring', badge: 'Recruitment', text: 'Publish a role for one of your registered companies.', url: '/jobs/new', icon: 'M4 7h16v13H4V7Zm4 0V4h8v3M4 12c5 3 11 3 16 0M12 12v4' },
  ];

  go(url: string) {
    this.open.set(false);
    this.router.navigateByUrl(url);
  }
}
