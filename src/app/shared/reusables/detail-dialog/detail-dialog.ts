import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { Observable, Subscription, filter, map } from 'rxjs';
import { tr } from '../../../core/i18n/i18n.service';
import { DetailDialogService, DetailKind } from '../../../core/services/main/detail/detail-dialog.service';
import { JobService } from '../../../core/services/main/job/job.service';
import { PostService } from '../../../core/services/main/post/post.service';
import { AccountService } from '../../../core/services/main/settings/account.service';
import { CardTalk } from '../../../pages/main/home/card-talk';
import { FeedItem, isAd, owner } from '../../../pages/main/home/feed';
import { jobState } from '../hiring-grid/hiring-grid';
import { sharePost } from '../post-card/share';
import { postState } from '../post-status-card/post-status-card';

/** The pop-up of one job or post, opened from wherever it is listed. */
@Component({
  selector: 'app-detail-dialog',
  imports: [CardTalk],
  template: `
    @if (item(); as shown) {
      <app-card-talk [item]="shown" [saved]="saved()" [busy]="busy()" [acceptLabel]="acceptLabel()" [ownState]="ownState()" [manageLink]="manageLink()" (skip)="skip()" (accept)="accept()" (right)="accept()" (save)="toggleSave()" (share)="share()" (offer)="openOffer()" (removed)="close()" (blocked)="block()" (reported)="report($event)" (closed)="close()" />
    }
  `,
})
export class DetailDialog {
  private dialog = inject(DetailDialogService);
  private jobs = inject(JobService);
  private posts = inject(PostService);
  private account = inject(AccountService);
  private router = inject(Router);
  private toast = inject(MessageService);

  item = signal<FeedItem | null>(null);
  saved = signal(false);
  busy = signal(false);
  private request?: Subscription;
  private applied = false;

  /** Draft, Active or Closed when it is mine to manage. */
  ownState = computed<string>(() => {
    const item = this.item();
    if (item?.post) return item.post.mine ? postState(item.post) : '';
    return item?.job && (item.job as { canManage?: boolean }).canManage ? jobState(item.job) : '';
  });
  manageLink = computed(() => {
    const item = this.item();
    if (!item) return [];
    return item.post ? ['/posts', item.post.id, 'manage'] : ['/jobs', item.job!.id, 'manage'];
  });
  acceptLabel = computed(() => {
    const item = this.item();
    if (!item) return 'Apply';
    if (this.ownState()) return 'Skip';
    return isAd(item) ? 'View offer' : item.post ? 'Like' : 'Apply';
  });

  constructor() {
    effect(() => {
      const target = this.dialog.target();
      untracked(() => this.load(target));
    });
    // a link inside the pop-up leaves it behind
    this.router.events
      .pipe(filter((e) => e instanceof NavigationStart), takeUntilDestroyed())
      .subscribe(() => this.close());
  }

  private load(target: { kind: DetailKind; id: string } | null) {
    this.request?.unsubscribe();
    this.item.set(null);
    this.busy.set(false);
    if (!target) return;
    const { kind, id } = target;
    const found: Observable<FeedItem> =
      kind === 'job'
        ? this.jobs.getJobDetail(id).pipe(
            // my own job has no match score: its state and Manage take that corner
            map((r) => ({ key: `job-${id}`, job: r.data.canManage ? { ...r.data, matchScore: undefined } : r.data })),
          )
        : this.posts.get(id).pipe(map((post) => ({ key: `post-${id}`, post })));
    this.request = found.subscribe({
      next: (item) => {
        this.applied = !!item.job?.hasApplied;
        this.saved.set(!!(item.job?.isSaved || item.post?.saved));
        this.item.set(item);
      },
      error: (err: HttpErrorResponse) => {
        this.fail('Something went wrong', err);
        this.close();
      },
    });
  }

  close() {
    this.dialog.close();
  }

  skip() {
    const item = this.item();
    if (!item || this.busy()) return;
    if (!isAd(item) && !this.ownState()) {
      const request: Observable<unknown> = item.post ? this.posts.react(item.post.id, 'SKIP', true) : this.jobs.skipJob(item.job!.id);
      request.subscribe({ error: () => undefined });
    }
    this.close();
  }

  accept() {
    const item = this.item();
    if (!item || this.busy()) return;
    if (this.ownState()) {
      this.close();
    } else if (isAd(item)) {
      this.openOffer();
    } else if (item.post) {
      this.run(this.posts.react(item.post.id, 'LIKE', true), () => this.close(), 'Something went wrong');
    } else if (this.applied) {
      this.toast.add({ severity: 'info', summary: tr('You already applied to this job.') });
    } else {
      const job = item.job!;
      this.run(
        this.jobs.applyJob(job.id, { sourceCode: 'SWIPE', consentAiProcessing: false }),
        () => {
          this.toast.add({ severity: 'success', summary: tr('Application sent'), detail: job.title });
          this.close();
        },
        'Could not apply',
      );
    }
  }

  openOffer() {
    const item = this.item();
    if (!item) return;
    const address = item.post?.buttonUrl || item.post?.linkUrl;
    this.close();
    if (address) window.open(address, '_blank', 'noopener,noreferrer');
    else this.router.navigate(item.post ? ['/posts', item.post.id] : ['/jobs', item.job!.id]);
  }

  toggleSave() {
    const item = this.item();
    if (!item || this.busy()) return;
    const on = !this.saved();
    const request: Observable<unknown> = item.post
      ? this.posts.react(item.post.id, 'SAVE', on)
      : on
        ? this.jobs.saveJob(item.job!.id)
        : this.jobs.unsaveJob(item.job!.id);
    this.run(request, () => this.saved.set(on), 'Could not save this job');
  }

  share() {
    const item = this.item();
    if (!item) return;
    const copied = item.post
      ? sharePost(item.post)
      : navigator.clipboard.writeText(`${location.origin}/jobs/${item.job!.id}`).then(() => true, () => false);
    copied.then((ok) => {
      if (!ok) return;
      this.toast.add({ severity: 'success', summary: tr('Link copied') });
      const counted: Observable<unknown> = item.post ? this.posts.react(item.post.id, 'SHARE', true) : this.jobs.shareJob(item.job!.id);
      counted.subscribe({ error: () => undefined });
    });
  }

  report(reason: string) {
    const job = this.item()?.job;
    if (job) this.run(this.jobs.reportJob(job.id, reason), () => this.close(), 'Something went wrong');
  }

  /** A person is blocked as an account, a team as a team. */
  block() {
    const item = this.item();
    if (!item?.job) return;
    const by = owner(item);
    const request: Observable<unknown> = item.job.postingType === 'COMPANY' ? this.jobs.blockTeam(item.job.id) : this.account.block(by.username);
    this.run(
      request,
      () => {
        this.toast.add({ severity: 'success', summary: tr('{name} blocked.', { name: by.name }) });
        this.close();
      },
      'Something went wrong',
    );
  }

  private run(request: Observable<unknown>, then: () => void, failure: string) {
    this.busy.set(true);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        then();
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.fail(failure, err);
      },
    });
  }

  private fail(summary: string, err: HttpErrorResponse) {
    this.toast.add({ severity: 'error', summary: tr(summary), detail: err.error?.message ?? tr('Try again later.') });
  }
}
