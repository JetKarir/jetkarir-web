import { Injectable, signal } from '@angular/core';

export type DetailKind = 'job' | 'post';

/** Which job or post is open in the pop-up over the current page. */
@Injectable({ providedIn: 'root' })
export class DetailDialogService {
  readonly target = signal<{ kind: DetailKind; id: string } | null>(null);

  open(kind: DetailKind, id: string) {
    this.target.set({ kind, id });
  }

  close() {
    this.target.set(null);
  }
}
