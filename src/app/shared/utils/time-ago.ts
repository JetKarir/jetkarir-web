import { tr } from '../../core/i18n/i18n.service';

/** "2h ago" style, in the reader's language; older than a week is a date. */
export function timeAgo(date: string, now = Date.now()): string {
  const mins = Math.floor((now - new Date(date).getTime()) / 60000);
  if (mins < 1) return tr('Just now');
  if (mins < 60) return tr('{n}m ago', { n: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return tr('{n}h ago', { n: hours });
  const days = Math.floor(hours / 24);
  if (days < 7) return tr('{n}d ago', { n: days });
  return new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
