import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matArrowForwardOutline, matBookmarkOutline, matCheckOutline, matDescriptionOutline, matGroupOutline, matBarChartOutline, matLocationOnOutline, matPsychologyOutline, matPublicOutline, matViewKanbanOutline, matWorkOutline, matCloseOutline, matPersonOutline } from '@ng-icons/material-symbols/outline';
import { catchError, of } from 'rxjs';
import { TPipe } from '../../../core/i18n/t.pipe';
import { SeoService } from '../../../core/services/seo/seo.service';
import { FeaturedJob, LandingService } from '../../../core/services/main/landing/landing.service';
import { formatSalary } from '../../../core/utils/job-format';
import { tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { Modal } from '../../../shared/reusables/modal/modal';

@Component({
  selector: 'app-landing',
  imports: [FormsModule, RouterLink, NgIcon, TPipe, Modal],
  providers: [provideIcons({ matPersonOutline, matCloseOutline, matArrowForwardOutline, matBookmarkOutline, matCheckOutline, matDescriptionOutline, matGroupOutline, matBarChartOutline, matLocationOnOutline, matPsychologyOutline, matPublicOutline, matViewKanbanOutline, matWorkOutline })],
  templateUrl: './landing.html',
  styleUrl: './landing.scss',
})
export class LandingPage {
  private api = inject(LandingService);

  // a part of the page that can't be loaded is left out
  jobs = toSignal(this.api.jobs().pipe(catchError(() => of([] as FeaturedJob[]))), { initialValue: [] });
  plans = toSignal(this.api.plans().pipe(catchError(() => of([]))), { initialValue: [] });
  faqs = toSignal(this.api.faqs().pipe(catchError(() => of([]))), { initialValue: [] });

  shown = signal<FeaturedJob | null>(null);
  email = '';
  sending = signal(false);
  subscribed = signal(false);
  subscribeFailed = signal(false);

  readonly tint = tint;
  readonly salary = formatSalary;

  readonly checks = ['Gratis untuk memulai', 'Tanpa kartu kredit', 'AI Auto-Apply 5/hari', 'Pelamar & Rekruter'];

  readonly features = [
    { icon: 'matPsychologyOutline', title: 'AI Job Matching', text: 'Setiap lowongan dilengkapi skor kecocokan AI. Swipe dan lamar hanya yang benar-benar relevan untukmu.' },
    { icon: 'matBarChartOutline', title: 'Application Tracker', text: 'Pantau semua lamaran dari Applied hingga Offer, dengan detail tahap rekrutmen setiap perusahaan.' },
    { icon: 'matDescriptionOutline', title: 'Resume Builder', text: 'Buat CV profesional dari profilmu dan ekspor, siap dikirim ke rekruter dalam hitungan menit.' },
    { icon: 'matBookmarkOutline', title: 'AI Auto-Apply', text: 'Aktifkan AI dan lamar 5 pekerjaan per hari secara otomatis ke lowongan yang paling cocok denganmu.' },
    { icon: 'matWorkOutline', title: 'Team & Recruitment', text: 'Pasang lowongan, kelola kandidat di setiap tahap, dan kerjakan bersama timmu.' },
    { icon: 'matGroupOutline', title: 'AI Rejected Feedback', text: 'Ketahui alasan lamaranmu ditolak dan dapatkan saran untuk meningkatkan peluang lolos.' },
  ];

  readonly candidate = [
    { icon: 'matPsychologyOutline', text: 'Swipe Job Discovery: temukan lowongan dengan geser kartu, dilengkapi skor AI match.' },
    { icon: 'matBookmarkOutline', text: 'AI Auto-Apply (5/hari): biarkan AI melamar ke lowongan cocok setiap hari.' },
    { icon: 'matBarChartOutline', text: 'Application Tracker: pantau semua lamaran dari Applied, On Progress, sampai Offer atau Rejected.' },
    { icon: 'matGroupOutline', text: 'AI Rejected Feedback: pahami alasan penolakan dan perbaiki peluang di lamaran berikutnya.' },
    { icon: 'matDescriptionOutline', text: 'Resume Builder: bangun CV profesional dari profilmu, siap diekspor ke rekruter.' },
    { icon: 'matLocationOnOutline', text: 'Explore Feed: ikuti postingan, artikel, dan portofolio profesional dari berbagai industri.' },
  ];

  readonly recruiter = [
    { icon: 'matWorkOutline', text: 'Posting Lowongan: publikasikan lowongan dan promosikan sebagai iklan berbayar ke audiens yang tepat.' },
    { icon: 'matPsychologyOutline', text: 'AI Candidate Matching: kandidat diperingkat berdasarkan skor kecocokan secara otomatis.' },
    { icon: 'matViewKanbanOutline', text: 'Pipeline Rekrutmen: kelola kandidat di setiap tahap seleksi dari satu halaman.' },
    { icon: 'matBarChartOutline', text: 'Dashboard Rekrutmen: lihat jumlah pelamar, grafik, dan insight tiap lowongan.' },
    { icon: 'matPublicOutline', text: 'Multi Role Tim: undang anggota tim sebagai Admin, Recruiter, atau Member.' },
    { icon: 'matCheckOutline', text: 'Integrasi ATS (segera hadir).' },
  ];

  readonly steps = [
    { number: '01', title: 'Kenalkan dirimu', text: 'Buat profil dan ceritakan keahlian serta tujuanmu.' },
    { number: '02', title: 'Biarkan AI membantu', text: 'Jelajahi rekomendasi pekerjaan atau kandidat yang relevan.' },
    { number: '03', title: 'Wujudkan peluangmu', text: 'Lamar pekerjaan, terhubung, dan rekrut dari akun yang sama.' },
  ];

  constructor() {
    const seo = inject(SeoService);
    const description = 'Swipe lowongan, lamar otomatis dengan AI, pantau setiap tahap rekrutmen, dan bangun tim dari satu akun.';
    seo.setPage({
      title: 'JetKarir — AI-Powered Global Recruitment Platform',
      description,
      keywords: 'AI recruitment, job platform, AI resume builder, auto apply, career platform, lowongan kerja AI, platform rekrutmen',
      canonical: 'https://jetkarir.com/',
      ogImage: '/images/foto_landing_hero.jpg',
    });
    seo.setJsonLd({ '@type': 'WebPage', name: 'JetKarir — AI-Powered Global Recruitment Platform', url: 'https://jetkarir.com/', description }, 'page-ld');
  }

  money(amount: number) {
    return `Rp ${amount.toLocaleString('id-ID')}`;
  }

  subscribe() {
    if (this.sending() || !this.email.trim()) return;
    this.sending.set(true);
    this.subscribeFailed.set(false);
    this.api.subscribe(this.email.trim()).subscribe({
      next: () => {
        this.sending.set(false);
        this.subscribed.set(true);
        this.email = '';
      },
      error: () => {
        this.sending.set(false);
        this.subscribeFailed.set(true);
      },
    });
  }
}
