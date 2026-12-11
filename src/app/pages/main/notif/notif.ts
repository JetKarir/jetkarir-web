import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matCheckCircleOutline, matNotificationsOffOutline, matChecklistOutline, matChatOutline, matStarOutline, matCancelOutline, matInfoOutline, matNotificationsOutline, matSettingsOutline, matPersonAddOutline, matFavoriteOutline, matBoltOutline } from '@ng-icons/material-symbols/outline';
import { NotificationService } from '../../../core/services/main/notification/notification.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { tr } from '../../../core/i18n/i18n.service';
import { NotificationItem } from '../../../core/models/interface/application.interface';
import { ButtonModule } from 'primeng/button';
import { initials, tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { timeAgo } from '../../../shared/utils/time-ago';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';

@Component({
  selector: 'app-notifications',
  imports: [Skeleton, TPipe, RouterLink, ButtonModule, NgIcon, MainWidget],
  providers: [
    provideIcons({ matCheckCircleOutline, matNotificationsOffOutline, matChecklistOutline, matChatOutline, matStarOutline, matCancelOutline, matInfoOutline, matNotificationsOutline, matSettingsOutline, matPersonAddOutline, matFavoriteOutline, matBoltOutline }),
  ],
  templateUrl: './notif.html',
  styleUrl: './notif.scss',
})
export class NotificationsPage implements OnInit {
  private service = inject(NotificationService);
  private router = inject(Router);

  notifications = signal<NotificationItem[]>([]);
  loading = signal(true);
  loadingMore = signal(false);
  failed = signal(false);
  total = signal(0);
  private page = 1;

  unreadCount = computed(() => this.notifications().filter((n) => !n.isRead).length);

  ngOnInit() {
    this.service.list(1).subscribe({
      next: (res) => {
        this.notifications.set(res.data ?? []);
        this.total.set(res.meta?.total ?? 0);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
    this.service.refreshUnread();
  }

  loadMore() {
    if (this.loadingMore()) return;
    this.loadingMore.set(true);
    this.service.list(this.page + 1).subscribe({
      next: (res) => {
        this.page += 1;
        this.notifications.update((list) => [...list, ...(res.data ?? [])]);
        this.loadingMore.set(false);
      },
      error: () => this.loadingMore.set(false),
    });
  }

  /** Mark as read and open what the notification is about. */
  open(n: NotificationItem) {
    if (!n.isRead) {
      this.service.markRead(n.id).subscribe({
        next: () =>
          this.notifications.update((list) => list.map((x) => (x.id === n.id ? { ...x, isRead: true } : x))),
      });
    }
    const jobId = n.data?.['jobId'] ?? n.referenceId;
    if (n.type === 'NEW_FOLLOWER') {
      if (n.data?.['username']) this.router.navigate(['/@' + n.data['username']]);
    } else if (n.referenceType === 'POST') {
      if (n.referenceId) this.router.navigate(['/posts', n.referenceId]);
    } else if (n.type === 'NEW_APPLICANT' || n.type === 'APPLICATION_WITHDRAWN') {
      if (jobId) this.router.navigate(['/jobs', jobId, 'manage'], { queryParams: { tab: 'applied' } });
    } else if (n.type === 'OFFER_ACCEPTED' || n.type === 'OFFER_DECLINED') {
      if (jobId) this.router.navigate(['/jobs', jobId, 'manage'], { queryParams: { tab: 'applied' } });
    } else if (n.referenceType === 'JOB_APPLICATION') {
      this.router.navigate(['/jobs']);
    }
  }

  markAllRead() {
    this.service.markAllRead().subscribe({
      next: () => this.notifications.update((list) => list.map((n) => ({ ...n, isRead: true }))),
    });
  }

  /** The notification text in the reader's language, built from the values the server sent. */
  title(n: NotificationItem): string {
    return tr(n.title);
  }

  message(n: NotificationItem): string {
    const d = n.data ?? {};
    if (n.type === 'NEW_FOLLOWER' && d['name']) {
      return tr('{name} started following you', { name: d['name'] });
    }
    if (n.type === 'POST_LIKE' && d['name']) {
      return tr('{name} liked your post "{title}"', { name: d['name'], title: d['title'] ?? '' });
    }
    if (n.type === 'POST_COMMENT' && d['name']) {
      return tr('{name} commented on your post "{title}"', { name: d['name'], title: d['title'] ?? '' });
    }
    if (n.type === 'NEW_APPLICANT' && d['applicant'] && d['jobTitle']) {
      return tr('{name} applied to {job}', { name: d['applicant'], job: d['jobTitle'] });
    }
    if (n.type === 'APPLICATION_WITHDRAWN' && d['applicant'] && d['jobTitle']) {
      return tr('{name} withdrew their application for {job}', { name: d['applicant'], job: d['jobTitle'] });
    }
    if (n.type === 'OFFER_ACCEPTED' && d['applicant'] && d['jobTitle']) {
      return tr('{name} accepted your offer for {job}', { name: d['applicant'], job: d['jobTitle'] });
    }
    if (n.type === 'OFFER_DECLINED' && d['applicant'] && d['jobTitle']) {
      return tr('{name} declined your offer for {job}', { name: d['applicant'], job: d['jobTitle'] });
    }
    return n.message;
  }

  timeAgo = timeAgo;
  initials = initials;
  tint = tint;

  /** Who a notification is from, for the ones that come from a person. */
  person(n: NotificationItem): string {
    return n.data?.['name'] ?? n.data?.['applicant'] ?? '';
  }

  /** Matches and offers stand out in yellow, as in the design. */
  highlight(type: string) {
    return type === 'AUTO_APPLY' || type === 'OFFER';
  }

  markAllReadIcon = 'matCheckCircleOutline';
  emptyBellIcon = 'matNotificationsOffOutline';

  typeIcon(type: string): string {
    const map: Record<string, string> = {
      APPLICATION_UPDATE: 'matChecklistOutline',
      INTERVIEW_INVITATION: 'matChatOutline',
      OFFER: 'matStarOutline',
      REJECTION: 'matCancelOutline',
      SYSTEM: 'matInfoOutline',
      NEW_APPLICANT: 'matPersonAddOutline',
      NEW_FOLLOWER: 'matPersonAddOutline',
      POST_LIKE: 'matFavoriteOutline',
      POST_COMMENT: 'matChatOutline',
      APPLICATION_WITHDRAWN: 'matCancelOutline',
      AUTO_APPLY: 'matBoltOutline',
    };
    return map[type] ?? 'matNotificationsOutline';
  }

  skeletons = Array(5).fill(0);
}
