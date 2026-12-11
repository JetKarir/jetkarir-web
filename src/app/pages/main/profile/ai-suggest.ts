import { HttpErrorResponse } from '@angular/common/http';
import { tr } from '../../../core/i18n/i18n.service';

/** What to tell the user when a suggestion fails. */
export function aiError(err: HttpErrorResponse): string {
  if (err.status === 429) return tr('Jatah saran AI hari ini sudah habis, coba lagi besok.');
  if (err.status === 400 && err.error?.message) return err.error.message;
  return tr('Saran AI belum tersedia, coba lagi nanti.');
}

/** The user's own text from before a suggestion replaced it, so it can be put back. */
export interface Replaced {
  mine: string;
  ai: string;
}

export function replaced(previous: Replaced | undefined, current: string, ai: string): Replaced {
  // asking again keeps the first text, unless the last suggestion was edited meanwhile
  return { mine: previous && current === previous.ai ? previous.mine : current, ai };
}
