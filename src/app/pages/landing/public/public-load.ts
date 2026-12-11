import { HttpErrorResponse } from '@angular/common/http';
import { WritableSignal } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { Observable, catchError, of } from 'rxjs';

export type Failure = 'missing' | 'error' | null;

/**
 * Reads a public page. When it cannot be read, the page says so, the answer is a 404 or 503
 * (so a search engine does not file the error under this address) and it is kept out of search.
 */
export function readPublic<T>(
  source: Observable<T>,
  failed: WritableSignal<Failure>,
  meta: Meta,
  response: { status?: number } | null,
): Observable<T | null> {
  failed.set(null);
  return source.pipe(
    catchError((err: HttpErrorResponse) => {
      const missing = err.status === 404;
      failed.set(missing ? 'missing' : 'error');
      if (response) response.status = missing ? 404 : 503;
      meta.updateTag({ name: 'robots', content: 'noindex' });
      return of(null);
    }),
  );
}

/** First sentence-ish chunk of a text, for a page description. */
export function snippet(text: string | null | undefined, max = 155): string {
  const flat = (text ?? '').replace(/\s+/g, ' ').trim();
  return flat.length > max ? flat.slice(0, max - 1).trimEnd() + '…' : flat;
}
