import { Component, computed, input } from '@angular/core';
import { fileSize } from './files';

const COLORS: Record<string, string> = {
  pdf: '#e5484d',
  docx: '#2f6fed',
  xlsx: '#1e9e5a',
  pptx: '#e8710a',
};

/** A file the way chat apps show it: its type as a coloured tag, the name and the size. */
@Component({
  selector: 'app-file-card',
  template: `
    <span class="badge" [style.background]="color()">{{ extension() }}</span>
    <span class="info">
      <strong [title]="name()">{{ name() }}</strong>
      <small>{{ note() || extension() + ' · ' + size(bytes()) }}</small>
    </span>
    <span class="action">
      @if (busy()) {
        <span class="spinner"></span>
      } @else {
        <ng-content />
      }
    </span>
  `,
  styles: `
    :host { display: flex; align-items: center; gap: 0.625rem; width: 16rem; max-width: 100%; text-align: left; }
    .badge { display: grid; place-items: center; flex-shrink: 0; width: 2.25rem; height: 2.625rem; border-radius: 6px; color: #fff; font-size: 0.5625rem; font-weight: 800; letter-spacing: 0.02em; }
    .info { display: flex; flex: 1; flex-direction: column; gap: 0.125rem; min-width: 0; }
    strong { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow-wrap: anywhere; font-size: 0.75rem; line-height: 1rem; }
    small { font-size: 0.625rem; opacity: 0.7; }
    .action:empty { display: none; }
    .action { display: grid; place-items: center; flex-shrink: 0; }
    .spinner { width: 1.125rem; height: 1.125rem; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: spin 0.7s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
  `,
})
export class FileCard {
  name = input.required<string>();
  bytes = input.required<number>();
  busy = input(false);
  /** Replaces the type and size line, for a problem. */
  note = input('');

  size = fileSize;
  extension = computed(() => (this.name().includes('.') ? this.name().split('.').pop()! : 'file').slice(0, 4).toUpperCase());
  color = computed(() => COLORS[this.extension().toLowerCase()] ?? '#697086');
}
