import { Component, ElementRef, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, map, of, switchMap, tap } from 'rxjs';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matCloseOutline, matSearchOutline } from '@ng-icons/material-symbols/outline';
import { SkeletonModule } from 'primeng/skeleton';
import { TPipe } from '../../../../core/i18n/t.pipe';
import { ChatService } from '../../../../core/services/main/chat/chat.service';
import { ChatMessage } from '../../../../core/models/interface/chat.interface';

/** Searches the open conversation on the server. */
@Component({
  selector: 'app-message-search',
  imports: [NgIcon, TPipe, SkeletonModule],
  providers: [provideIcons({ matCloseOutline, matSearchOutline })],
  template: `
    <div class="bar">
      <ng-icon name="matSearchOutline" size="16px" />
      <input #box type="search" maxlength="100" [placeholder]="'Search in this chat…' | t" [attr.aria-label]="'Search in this chat…' | t" [value]="query()" (input)="query.set($any($event.target).value)" (keydown.escape)="closed.emit()" />
      <button type="button" (click)="closed.emit()" [attr.aria-label]="'Close' | t"><ng-icon name="matCloseOutline" size="16px" /></button>
    </div>
    @if (query().trim().length >= 2) {
      <div class="results">
        @if (loading()) {
          <p-skeleton height="2rem" />
          <p-skeleton height="2rem" />
        } @else if (failed()) {
          <p>{{ 'Search failed, try again.' | t }}</p>
        } @else {
          @for (m of results(); track m.id) {
            <button type="button" (click)="picked.emit(m.id)">
              <strong>{{ m.senderName }}</strong>
              <time>{{ day(m.sentAt) }}</time>
              <span>{{ m.content || m.attachment?.name }}</span>
            </button>
          } @empty {
            <p>{{ 'No messages found.' | t }}</p>
          }
        }
      </div>
    }
  `,
  styles: `
    :host { display: block; flex-shrink: 0; border-bottom: 1px solid rgba(197, 198, 208, 0.4); }
    .bar { display: flex; align-items: center; gap: 0.5rem; margin: 0.5rem 0.75rem; padding: 0 0.625rem; height: 2.25rem; border-radius: 8px; background: #e5eeff; color: #596171; }
    input { flex: 1; min-width: 0; border: none; background: transparent; font-size: 0.75rem; outline: none; }
    @media (max-width: 1023px) { input { font-size: 1rem; } }
    input::-webkit-search-cancel-button { display: none; }
    button { border: none; background: transparent; cursor: pointer; font: inherit; color: inherit; }
    .results { max-height: 12rem; overflow-y: auto; padding: 0 0.75rem 0.5rem; display: flex; flex-direction: column; gap: 0.25rem; }
    .results button { display: grid; grid-template-columns: 1fr auto; gap: 0 0.5rem; padding: 0.375rem 0.5rem; border-radius: 8px; text-align: left; font-size: 0.6875rem; }
    .results button:hover { background: #eff4ff; }
    .results span { grid-column: 1 / -1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: #697086; }
    .results time { color: #788197; font-size: 0.5625rem; }
    .results p { padding: 0.5rem; text-align: center; font-size: 0.75rem; color: #697086; }
  `,
})
export class MessageSearch {
  private chat = inject(ChatService);

  conversationId = input.required<string>();
  picked = output<string>();
  closed = output<void>();

  query = signal('');
  results = signal<ChatMessage[]>([]);
  loading = signal(false);
  failed = signal(false);

  private box = viewChild<ElementRef<HTMLInputElement>>('box');

  constructor() {
    afterNextRender(() => this.box()?.nativeElement.focus());
    toObservable(this.query)
      .pipe(
        map((q) => q.trim()),
        tap((q) => {
          this.loading.set(q.length >= 2);
          this.failed.set(false);
        }),
        debounceTime(350),
        switchMap((q) =>
          q.length < 2
            ? of([])
            : this.chat.search(this.conversationId(), q).pipe(
                catchError(() => {
                  this.failed.set(true);
                  return of([]);
                }),
              ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((items) => {
        this.results.set(items);
        this.loading.set(false);
      });
  }

  day(iso: string) {
    return new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: '2-digit' });
  }
}
