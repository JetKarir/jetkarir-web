import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, HostListener, OnDestroy, PLATFORM_ID, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth/login/login-service';
import { TPipe } from '../../../core/i18n/t.pipe';

/** Open or close the tour; the "Lihat panduan" menu item sets it too. */
export const tourOpen = signal(false);

const DONE_KEY = 'jk_tour_done_';
/** Only accounts this young get the tour by themselves; older ones can start it from the menu. */
const NEW_USER_DAYS = 7;

interface Step {
  /** value of the data-tour attribute on the menu item; none means a centred card */
  target?: string;
  title: string;
  text: string;
}

const STEPS: Step[] = [
  { title: 'Selamat datang di JetKarir 👋', text: 'Yuk kenalan sebentar sama menu-menunya. Cuma sekitar 1 menit, dan bisa dilewati kapan saja.' },
  { target: '/', title: 'Home', text: 'Beranda kamu. Isinya postingan dan info terbaru dari orang dan tim yang kamu ikuti.' },
  { target: '/explore', title: 'Explore', text: 'Cari orang, tim, postingan, dan peluang baru di sini.' },
  { target: '/jobs', title: 'Jobs', text: 'Cari lowongan yang cocok, lamar langsung, atau pasang lowongan lewat menu My Hiring.' },
  { target: '/notif', title: 'Notif', text: 'Kabar soal lamaran, jadwal wawancara, dan aktivitas lain muncul di sini.' },
  { target: '/saved', title: 'Saved', text: 'Simpan lowongan atau postingan yang menarik, biar gampang dibuka lagi nanti.' },
  { target: '/chat', title: 'Chat', text: 'Ngobrol langsung dengan rekruter atau teman. Pesan baru ditandai angka merah.' },
  { target: '/teams', title: 'Teams', text: 'Gabung atau bikin tim perusahaan dan komunitas, lalu kelola anggotanya.' },
  { target: '/premium', title: 'Premium', text: 'Lihat paket Free, Pro, dan Suite beserta fitur tambahannya.' },
  { target: '/setting', title: 'Setting', text: 'Atur tampilan, bahasa, notifikasi, dan privasi sesuai seleramu.' },
  { target: 'post', title: 'Tombol Post', text: 'Mau bagi cerita atau buka lowongan? Mulai dari sini.' },
  { title: 'Siap jalan! 🚀', text: 'Lengkapi profilmu dulu biar lebih mudah ditemukan. Panduan ini bisa dibuka lagi lewat menu profil di pojok kiri bawah, pilih "Lihat panduan".' },
];

const GAP = 10;
const CARD_W = 320;

/**
 * First-run walkthrough of the workspace menu. Highlights each menu item in turn (sidebar on
 * desktop, bottom bar on mobile) with a short explanation. Finishing or skipping it is
 * remembered per account in localStorage.
 */
@Component({
  selector: 'app-product-tour',
  imports: [TPipe],
  templateUrl: './product-tour.html',
  styleUrl: './product-tour.scss',
})
export class ProductTour implements OnDestroy {
  private auth = inject(AuthService);
  private router = inject(Router);
  private document = inject(DOCUMENT);
  private browser = isPlatformBrowser(inject(PLATFORM_ID));
  private timer: ReturnType<typeof setTimeout> | undefined;

  readonly open = tourOpen;
  readonly index = signal(0);
  private tick = signal(0);

  readonly steps = STEPS;
  readonly step = computed(() => STEPS[this.index()]);
  readonly last = computed(() => this.index() === STEPS.length - 1);

  /** Rect of the highlighted element, or null for a centred card. */
  readonly rect = computed(() => {
    this.tick();
    const target = this.step().target;
    if (!this.open() || !target || !this.browser) return null;
    const found = Array.from(this.document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`))
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .find(({ r }) => r.width > 0 && r.height > 0);
    return found?.r ?? null;
  });

  readonly spot = computed(() => {
    const r = this.rect();
    if (!r) return null;
    const pad = 4;
    return { top: r.top - pad, left: r.left - pad, width: r.width + pad * 2, height: r.height + pad * 2 };
  });

  /** Card position: beside the item (right on desktop, above on mobile), otherwise centred. */
  readonly cardStyle = computed(() => {
    const r = this.rect();
    if (!r) return {};
    const vw = this.browser ? window.innerWidth : 1024;
    const vh = this.browser ? window.innerHeight : 768;
    const w = Math.min(CARD_W, vw - 24);
    if (vw >= 768 && r.right + GAP + w < vw) {
      const top = Math.min(Math.max(12, r.top + r.height / 2 - 80), vh - 220);
      return { left: `${r.right + GAP + 4}px`, top: `${top}px`, width: `${w}px` };
    }
    // narrow screens: put the card above the item, or below it when the item is in the top half
    const left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), vw - w - 12);
    if (r.top < vh / 2) return { left: `${left}px`, top: `${r.bottom + GAP + 4}px`, width: `${w}px` };
    return { left: `${left}px`, bottom: `${vh - r.top + GAP + 4}px`, width: `${w}px` };
  });

  constructor() {
    // start by itself for a new account that has not seen the tour yet
    effect(() => {
      const user = this.auth.currentUser();
      if (!user || !this.browser) return;
      untracked(() => {
        if (this.open() || localStorage.getItem(DONE_KEY + user.id)) return;
        const age = Date.now() - new Date(user.createdAt).getTime();
        if (!(age >= 0 && age < NEW_USER_DAYS * 86400000)) return;
        this.timer = setTimeout(() => this.start(), 900);
      });
    });
    // opened from the menu: always begin at the first card
    effect(() => {
      if (this.open()) untracked(() => this.index.set(0));
    });
  }

  ngOnDestroy() {
    clearTimeout(this.timer);
  }

  start() {
    if (this.router.url.startsWith('/chat')) return;
    this.index.set(0);
    tourOpen.set(true);
  }

  next() {
    if (this.last()) return this.finish();
    this.index.update((i) => i + 1);
    this.scrollIntoView();
  }

  back() {
    this.index.update((i) => Math.max(0, i - 1));
    this.scrollIntoView();
  }

  finish() {
    const id = this.auth.currentUser()?.id;
    if (id && this.browser) localStorage.setItem(DONE_KEY + id, '1');
    tourOpen.set(false);
  }

  private scrollIntoView() {
    // the bottom bar scrolls sideways on small phones; wait a frame, then re-measure
    requestAnimationFrame(() => {
      const target = this.step().target;
      if (target) {
        this.document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`).forEach((el) => el.scrollIntoView?.({ block: 'nearest', inline: 'center' }));
      }
      this.tick.update((n) => n + 1);
    });
  }

  @HostListener('window:resize')
  onResize() {
    if (this.open()) this.tick.update((n) => n + 1);
  }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent) {
    if (!this.open()) return;
    if (e.key === 'Escape') this.finish();
    else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); this.next(); }
    else if (e.key === 'ArrowLeft') this.back();
  }
}
