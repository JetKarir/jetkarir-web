import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matAccountBalanceOutline, matArrowBackOutline, matChatOutline, matCheckCircleOutline, matCheckOutline, matCorporateFareOutline, matCreditCardOutline, matLockOutline, matQrCode2Outline, matRemoveOutline, matStarOutline, matAutoAwesomeMosaicOutline } from '@ng-icons/material-symbols/outline';
import { MessageService } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { catchError, forkJoin, of, switchMap } from 'rxjs';
import { tr } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { PayMethod, PlanOrder, PremiumOverview, PremiumPlan } from '../../../core/models/interface/premium.interface';
import { PremiumService } from '../../../core/services/main/premium/premium.service';
import { Modal } from '../../../shared/reusables/modal/modal';

/** The plans on sale. The buyer confirms here, then pays on the gateway's page, which returns. */
@Component({
  selector: 'app-premium',
  imports: [NgIcon, RouterLink, SkeletonModule, ToastModule, TPipe, Modal, MainWidget],
  providers: [MessageService, provideIcons({ matAutoAwesomeMosaicOutline, matAccountBalanceOutline, matArrowBackOutline, matChatOutline, matCheckCircleOutline, matCheckOutline, matCorporateFareOutline, matCreditCardOutline, matLockOutline, matQrCode2Outline, matRemoveOutline, matStarOutline })],
  templateUrl: './premium.html',
  styleUrl: './premium.scss',
})
export class PremiumPage {
  private premium = inject(PremiumService);
  private toast = inject(MessageService);
  private destroyRef = inject(DestroyRef);
  private document = inject(DOCUMENT);

  data = signal<PremiumOverview | null>(null);
  failed = signal(false);
  /** Currency prices are shown in; starts as USD for the English app. Billing stays in rupiah. */
  currency = signal<'IDR' | 'USD'>(this.document.documentElement.lang === 'en' ? 'USD' : 'IDR');
  readonly currencies = ['IDR', 'USD'] as const;
  /** Code of the plan or id of the order being worked on. */
  busy = signal<string | null>(null);

  currentName = computed(() => {
    const data = this.data();
    return data?.plans.find((p) => p.code === (data.current?.planCode ?? 'FREE'))?.name ?? '';
  });

  /** The plan on the payment screen; null shows the plans. */
  paying = signal<PremiumPlan | null>(null);
  method = signal<PayMethod>('QRIS');
  agreed = signal(false);
  downgrading = signal(false);

  readonly methods: { code: PayMethod; label: string; icon: string }[] = [
    { code: 'QRIS', label: 'QRIS', icon: 'matQrCode2Outline' },
    { code: 'VA', label: 'Virtual Account', icon: 'matAccountBalanceOutline' },
    { code: 'CARD', label: 'Card', icon: 'matCreditCardOutline' },
  ];
  methodLabel = computed(() => this.methods.find((m) => m.code === this.method())!.label);

  readonly icons: Record<string, string> = { FREE: 'matStarOutline', PRO: 'matAutoAwesomeMosaicOutline', SUITE: 'matCorporateFareOutline' };


  constructor() {
    this.load();
  }

  /** Loads the plans, then asks about unpaid orders: the buyer may be back from paying. */
  load() {
    this.failed.set(false);
    this.premium
      .overview()
      .pipe(
        switchMap((data) => {
          this.data.set(data);
          if (!data.pending.length) return of(null);
          return forkJoin(data.pending.map((o) => this.premium.sync(o.id).pipe(catchError(() => of(o))))).pipe(
            switchMap((orders) => {
              if (!orders.some((o) => o.status !== 'PENDING')) return of(null);
              if (orders.some((o) => o.status === 'ACTIVE')) this.paid();
              return this.premium.overview();
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (data) => data && this.data.set(data),
        error: () => this.failed.set(true),
      });
  }

  pendingOrder(plan: PremiumPlan) {
    return this.data()?.pending.find((o) => o.planCode === plan.code && o.amount === plan.price);
  }

  choose(plan: PremiumPlan) {
    this.agreed.set(false);
    this.paying.set(plan);
  }

  pay(plan: PremiumPlan) {
    if (this.busy() || !this.agreed()) return;
    this.busy.set(plan.code);
    this.premium.buy(plan.code, this.method()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (order) => {
        if (order.redirectUrl) this.document.location.assign(order.redirectUrl);
        else this.busy.set(null);
      },
      error: (err: HttpErrorResponse) => this.fail(err),
    });
  }

  check(order: PlanOrder) {
    if (this.busy()) return;
    this.busy.set(order.id);
    this.premium.sync(order.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.busy.set(null);
        if (res.status === 'PENDING') {
          this.toast.add({ severity: 'info', summary: tr('Pembayaran belum diterima') });
          return;
        }
        if (res.status === 'ACTIVE') this.paid();
        this.load();
      },
      error: (err: HttpErrorResponse) => this.fail(err),
    });
  }

  /** Plan price for browsing, in the currency of the switcher. Payment is always in rupiah. */
  display(plan: PremiumPlan) {
    if (this.currency() === 'USD' && plan.priceUsdCents > 0) {
      return '$' + (plan.priceUsdCents / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
    }
    return this.money(plan.price);
  }

  money(amount: number) {
    return `Rp ${amount.toLocaleString('id-ID')}`;
  }

  date(value: string) {
    const locale = this.document.documentElement.lang === 'en' ? 'en-GB' : 'id-ID';
    return new Date(value).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  }

  private paid() {
    this.toast.add({ severity: 'success', summary: tr('Pembayaran berhasil'), detail: tr('Paketmu sudah aktif.') });
  }

  private fail(err: HttpErrorResponse) {
    this.busy.set(null);
    this.toast.add({ severity: 'error', summary: tr('Something went wrong'), detail: err.error?.message ?? tr('Try again later.') });
  }
}
