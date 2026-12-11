import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subscription, interval, tap } from 'rxjs';
import { environment } from '../../../../../env/environment';
import { ApiResponse } from '../../../models/interface/api-response.interface';
import { NotificationItem } from '../../../models/interface/application.interface';

const BASE = `${environment.API_URL}api/v1/notifications`;
const POLL_MS = 60_000;

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private http = inject(HttpClient);
  private poll?: Subscription;

  /** Number of unread notifications, shown as a badge in the navigation. */
  readonly unread = signal(0);

  /** Start keeping `unread` fresh; call from the signed-in layout (safe to call twice). */
  start() {
    if (this.poll) return;
    this.refreshUnread();
    this.poll = interval(POLL_MS).subscribe(() => this.refreshUnread());
  }

  refreshUnread() {
    this.http.get<ApiResponse<{ count: number }>>(`${BASE}/unread-count`).subscribe({
      next: (res) => this.unread.set(res.data?.count ?? 0),
      error: () => {},
    });
  }

  list(page = 1, limit = 20) {
    return this.http.get<ApiResponse<NotificationItem[]>>(`${BASE}?page=${page}&limit=${limit}`);
  }

  markRead(id: string) {
    return this.http
      .patch<ApiResponse<unknown>>(`${BASE}/${id}/read`, {})
      .pipe(tap(() => this.unread.update((n) => Math.max(0, n - 1))));
  }

  markAllRead() {
    return this.http
      .patch<ApiResponse<unknown>>(`${BASE}/read-all`, {})
      .pipe(tap(() => this.unread.set(0)));
  }
}
