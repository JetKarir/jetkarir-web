import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { TPipe } from '../../../core/i18n/t.pipe';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matBookOutline, matApartmentOutline, matPublicOutline, matLocationOnOutline, matPersonOutline, matDownloadOutline, matMoreVertOutline, matEditOutline } from '@ng-icons/material-symbols/outline';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { HiringList } from '../../../shared/reusables/hiring-list/hiring-list';
import { PostList } from '../../../shared/reusables/post-list/post-list';
import { Modal } from '../../../shared/reusables/modal/modal';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { tr } from '../../../core/i18n/i18n.service';
import { catchError, forkJoin, map, of } from 'rxjs';
import { JobService } from '../../../core/services/main/job/job.service';
import { PostService } from '../../../core/services/main/post/post.service';
import { ChatService } from '../../../core/services/main/chat/chat.service';
import { ProfileService } from '../../../core/services/main/profile/profile.service';
import { MyProfile, PublicProfile, SectionKey } from '../../../core/models/interface/profile.interface';
import {
  EMPLOYMENT_TYPES,
  LANGUAGE_LEVELS,
  SECTION_LABELS,
  formatMonth,
  formatPeriod,
} from '../../../shared/utils/profile-format';
import { AboutDialog } from './dialogs/about-dialog/about-dialog';
import { SectionListDialog } from './dialogs/section-list-dialog/section-list-dialog';
import { SkillsDialog } from './dialogs/skills-dialog/skills-dialog';
import { ResumeDialog } from './dialogs/resume-dialog/resume-dialog';
import {
  CERTIFICATION_CONFIG,
  EDUCATION_CONFIG,
  EXPERIENCE_CONFIG,
  LANGUAGE_CONFIG,
  PROJECT_CONFIG,
  SectionConfig,
} from './section-configs';

type DialogKey = SectionKey | 'contacts' | 'resume';

const LIST_CONFIGS: Record<string, SectionConfig> = {
  experiences: EXPERIENCE_CONFIG,
  educations: EDUCATION_CONFIG,
  certifications: CERTIFICATION_CONFIG,
  projects: PROJECT_CONFIG,
  languages: LANGUAGE_CONFIG,
};

@Component({
  selector: 'app-profile',
  imports: [Skeleton, TPipe, 
    NgIcon,
    RouterLink,
    MainWidget,
    Modal,
    PostList,
    HiringList,
    AboutDialog,
    SectionListDialog,
    SkillsDialog,
    ResumeDialog,
    ToastModule,
  ],
  providers: [
    MessageService,
    provideIcons({ matMoreVertOutline, matBookOutline, matApartmentOutline, matPublicOutline, matLocationOnOutline, matPersonOutline, matDownloadOutline, matEditOutline }),
  ],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class ProfilePage {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(MessageService);

  menuOpen = signal(false);
  copied = signal(false);

  copyLink(username: string) {
    navigator.clipboard?.writeText(`${location.origin}/@${username}`).then(() => this.copied.set(true), () => {});
  }
  private profileService = inject(ProfileService);

  readonly labels = SECTION_LABELS;
  readonly employmentTypes = EMPLOYMENT_TYPES;
  readonly languageLevels = LANGUAGE_LEVELS;
  readonly formatPeriod = formatPeriod;
  readonly formatMonth = formatMonth;

  profile = signal<PublicProfile | null>(null);
  loading = signal(true);
  notFound = signal(false);
  activeTab = signal<'about' | 'posting' | 'hiring'>('about');
  dialog = signal<DialogKey | null>(null);
  followBusy = signal(false);
  messageBusy = signal(false);
  private chat = inject(ChatService);

  isOwner = computed(() => this.profile()?.isOwner ?? false);
  initials = computed(() =>
    (this.profile()?.fullName ?? '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join(''),
  );
  location = computed(() => {
    const p = this.profile();
    return [p?.city, p?.province, p?.countryName].filter(Boolean).join(', ');
  });
  /** The profile as the form the AI sees (sections keep their saved order). */
  aiProfile = computed<Partial<MyProfile>>(() => this.profile() ?? {});

  listConfig = computed(() => {
    const key = this.dialog();
    return key ? LIST_CONFIGS[key] : undefined;
  });
  listItems = computed<object[]>(() => {
    const p = this.profile();
    const key = this.dialog();
    if (!p || !key) return [];
    return ((p as unknown as Record<string, object[]>)[key] ?? []) as object[];
  });

  constructor() {
    // The route segment is "@rafiananda"; the API takes the username without the "@".
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.load((params.get('username') ?? '').replace(/^@/, ''));
    });
  }

  private username = '';
  private jobService = inject(JobService);
  private postService = inject(PostService);
  /** How much the Posting and Hiring tabs hold; null until known. */
  counts = signal<{ posts: number; jobs: number } | null>(null);

  private count(username: string) {
    this.counts.set(null);
    forkJoin({
      posts: this.postService.byAuthor(username).pipe(map((list) => list.length)),
      jobs: this.jobService.profileJobs(username).pipe(map((r) => (r.data ?? []).length)),
    })
      .pipe(catchError(() => of(null)))
      .subscribe((counts) => {
        if (username === this.username) this.counts.set(counts);
      });
  }

  /** silent keeps the page on screen while the profile is read again (after a save). */
  private load(username: string, silent = false) {
    this.username = username;
    if (!silent) {
      this.loading.set(true);
      this.notFound.set(false);
      this.count(username);
    }
    this.profileService.getPublic(username).subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.loading.set(false);
        this.openRequestedDialog();
      },
      error: (err: HttpErrorResponse) => {
        if (silent) {
          // the save went through; the page keeps what it shows
          this.toast.add({ severity: 'warn', summary: tr('Tersimpan, tapi tampilan belum diperbarui'), detail: tr('Muat ulang halaman untuk melihat perubahannya.') });
          return;
        }
        this.profile.set(null);
        this.notFound.set(err.status === 404);
        this.loading.set(false);
      },
    });
  }

  /** Edit Profile links here with ?edit=<section> to open that section's dialog. */
  private openRequestedDialog() {
    const key = this.route.snapshot.queryParamMap.get('edit') as SectionKey | null;
    if (!key || !this.isOwner()) return;
    this.dialog.set(key);
    this.router.navigate([], { queryParams: { edit: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  /** After a section is saved: close the dialog, tell the user, and refresh without blanking the page. */
  reload() {
    this.dialog.set(null);
    this.toast.add({ severity: 'success', summary: tr('Profil tersimpan'), detail: tr('Perubahanmu sudah disimpan.') });
    this.load(this.username, true);
  }

  /** Items of a list section, by key. */
  countOf(key: SectionKey): number {
    const p = this.profile() as unknown as Record<string, unknown[]> | null;
    return p?.[key]?.length ?? 0;
  }

  /** The owner can edit a section that has a dialog: About, Skills and the list sections. */
  canEdit(key: SectionKey): boolean {
    return this.isOwner() && (key === 'about' || key === 'skills' || key in LIST_CONFIGS);
  }

  /** A section is shown to visitors only when it has content. */
  shows(key: SectionKey): boolean {
    if (key === 'recommendations') return this.isOwner();
    if (this.isOwner()) return true;
    return key === 'about' ? !!this.profile()?.summary : this.countOf(key) > 0;
  }

  toggleFollow() {
    const p = this.profile();
    if (!p || this.followBusy()) return;
    this.followBusy.set(true);
    const request = p.isFollowing ? this.profileService.unfollow(p.userId) : this.profileService.follow(p.userId);
    request.subscribe({
      next: () => {
        this.followBusy.set(false);
        this.profile.set({
          ...p,
          isFollowing: !p.isFollowing,
          followersCount: p.followersCount + (p.isFollowing ? -1 : 1),
        });
      },
      error: () => this.followBusy.set(false),
    });
  }

  /** Open the direct conversation with this person. */
  message() {
    const p = this.profile();
    if (!p || this.messageBusy()) return;
    this.messageBusy.set(true);
    this.chat.openDirect(p.userId).subscribe({
      next: (c) => {
        this.messageBusy.set(false);
        this.router.navigate(['/chat'], { queryParams: { c: c.id } });
      },
      error: () => this.messageBusy.set(false),
    });
  }

  joinText(...parts: (string | null)[]): string {
    return parts.filter(Boolean).join(', ');
  }

  contactHref(c: { type: string; value: string }): string {
    if (c.type === 'email') return `mailto:${c.value}`;
    if (c.type === 'phone') return `tel:${c.value.replace(/[^\d+]/g, '')}`;
    return /^https?:\/\//.test(c.value) ? c.value : `https://${c.value}`;
  }
}
