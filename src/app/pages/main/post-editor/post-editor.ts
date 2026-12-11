import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { ProfileService } from '../../../core/services/main/profile/profile.service';
import { Location } from '@angular/common';
import { Component, DestroyRef, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  matAddOutline, matAddPhotoAlternateOutline, matApartmentOutline, matArrowBackOutline,
  matAttachFileOutline, matCheckOutline, matCloseOutline, 
  matKeyboardArrowUpOutline, matKeyboardArrowDownOutline, matFormatBoldOutline, matFormatItalicOutline,
  matFormatListBulletedOutline, matFormatQuoteOutline, matFormatUnderlinedOutline, matGroupOutline,
  matImageOutline, matLinkOutline, matPublicOutline, matAdsClickOutline, matTuneOutline, matVideocamOutline, matVisibilityOutline,
} from '@ng-icons/material-symbols/outline';
import { MessageService } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { Observable, Subject, catchError, debounceTime, firstValueFrom, of, switchMap } from 'rxjs';
import { tr } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { AdConfig, AdInput, Audience, CloseFriend, Post, PostAttachment, PostImage, PostInput, PostStatus } from '../../../core/models/interface/post.interface';
import { TeamSummary } from '../../../core/models/interface/team.interface';
import { AuthService } from '../../../core/services/auth/login/login-service';
import { PostService } from '../../../core/services/main/post/post.service';
import { TeamService } from '../../../core/services/main/team/team.service';
import { initials, tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { Select } from '../../../shared/reusables/select/select';
import { AdBox, newAd } from '../../../shared/reusables/ad-box/ad-box';
import { AdPayment } from '../../../shared/reusables/ad-payment/ad-payment';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { formatBody } from '../../../shared/reusables/post-card/format';
import { htmlToMarks } from './rich-text';

const MAX_IMAGES = 4;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
const MAX_DOC_BYTES = 10 * 1024 * 1024;
const MAX_BODY = 5000;

/** The value of a datetime-local input for a moment, in the reader's own time. */
export function localDateTime(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** Create a post, or edit one of mine (/posts/new, /posts/:id/edit). */
@Component({
  selector: 'app-post-editor',
  imports: [Skeleton, FormsModule, NgIcon, TPipe, SkeletonModule, ToastModule, MainWidget, AdBox, AdPayment, Select],
  providers: [
    MessageService,
    provideIcons({
      matAddOutline, matAddPhotoAlternateOutline, matApartmentOutline, matArrowBackOutline,
      matAttachFileOutline, matCheckOutline, matCloseOutline, 
      matKeyboardArrowUpOutline, matKeyboardArrowDownOutline, matFormatBoldOutline, matFormatItalicOutline,
      matFormatListBulletedOutline, matFormatQuoteOutline, matFormatUnderlinedOutline, matGroupOutline,
      matImageOutline, matLinkOutline, matPublicOutline, matAdsClickOutline, matTuneOutline, matVideocamOutline, matVisibilityOutline,
    }),
  ],
  templateUrl: './post-editor.html',
  styleUrls: ['../../../shared/styles/edit-page.scss', './post-editor.scss'],
})
export class PostEditorPage {
  private posts = inject(PostService);
  private teamsApi = inject(TeamService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private location = inject(Location);
  private toast = inject(MessageService);
  private destroyRef = inject(DestroyRef);

  private editor?: HTMLElement;

  /** The description box appears only after loading, so it is filled when it does. */
  @ViewChild('bodyBox') private set bodyBox(ref: ElementRef<HTMLElement> | undefined) {
    if (ref && ref.nativeElement !== this.editor) {
      ref.nativeElement.innerHTML = this.body() ? formatBody(this.body()) : '';
    }
    this.editor = ref?.nativeElement;
  }

  id = signal<string | null>(null);
  loading = signal(false);
  failed = signal(false);
  saving = signal<PostStatus | null>(null);
  uploading = signal(false);
  published = signal(false);
  teams = signal<TeamSummary[]>([]);
  images = signal<PostImage[]>([]);
  banner = signal<PostImage | null>(null);
  attachments = signal<PostAttachment[]>([]);
  userAvatar = inject(ProfileService).myAvatarUrl;
  userName = computed(() => this.auth.currentUser()?.fullName ?? '');
  userHandle = computed(() => this.auth.currentUser()?.username ?? '');

  title = '';
  body = signal('');
  teamUsername = signal('');
  authorOpen = signal(false);
  changeBanner = signal(false);
  hashtags = signal<string[]>([]);
  hashtagInput = '';
  suggestions = signal<string[]>([]);
  showButton = signal(false);
  showText = signal(false);
  buttonLabel = '';
  buttonUrl = '';
  linkLabel = '';
  linkUrl = '';
  linkBox = signal(false);
  inlineUrl = '';
  private selection?: Range;
  music = '';
  commentsOff = false;
  expires = signal(false);
  endDate = '';
  minEnd = localDateTime(new Date());
  audience = signal<Audience>('PUBLIC');
  friends = signal<CloseFriend[] | null>(null);

  // ads
  adConfig = signal<AdConfig>({ available: false, pricePerDay: 20000, maxDays: 30 });
  promote = signal(false);
  paying = signal(false);
  agreed = signal(false);
  ad: AdInput = { ...newAd(), interests: 'Career, professional development' };

  private search = new Subject<string>();

  readonly maxBody = MAX_BODY;
  readonly initials = initials;
  readonly tint = tint;
  readonly tracks = ['Focused Flow', 'Creative Morning', 'Career Momentum', 'Calm Workspace'];
  readonly trackOptions = [{ value: '', label: 'No audio' }, ...this.tracks.map((v) => ({ value: v, label: v }))];
  authorQuery = signal('');
  shownTeams = computed(() => this.teams().filter((t) => this.matches(t.name, t.username)));
  readonly formats = [
    { icon: 'matFormatBoldOutline', label: 'Bold', command: 'bold' },
    { icon: 'matFormatItalicOutline', label: 'Italic', command: 'italic' },
    { icon: 'matFormatUnderlinedOutline', label: 'Underline', command: 'underline' },
    { icon: 'matFormatListBulletedOutline', label: 'List', command: 'insertUnorderedList' },
    { icon: 'matFormatQuoteOutline', label: 'Quote', command: 'formatBlock', value: 'blockquote' },
  ];

  constructor() {
    this.teamsApi.mine().subscribe({
      // only admins and recruiters may post for a team
      next: (teams) => this.teams.set(teams.filter((t) => t.myStatus === 'ACTIVE' && (t.myRole === 'ADMIN' || t.myRole === 'RECRUITER'))),
      error: () => {},
    });
    this.posts.adConfig().subscribe({ next: (c) => this.adConfig.set(c), error: () => {} });
    this.search
      .pipe(
        debounceTime(200),
        switchMap((q) => (q ? this.posts.hashtags(q).pipe(catchError(() => of([]))) : of([]))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((tags) => this.suggestions.set(tags));
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const id = params.get('id');
        this.id.set(id);
        if (id) this.load(id);
        // started from a team's page
        else this.teamUsername.set(params.get('username') ?? '');
      });
  }

  load(id: string) {
    this.loading.set(true);
    this.failed.set(false);
    this.posts.get(id).subscribe({
      next: (p) => {
        if (!p.mine) {
          this.router.navigate(['/posts', id]);
          return;
        }
        this.fill(p);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.failed.set(true);
      },
    });
  }

  private fill(p: Post) {
    this.title = p.title;
    this.body.set(p.body);
    this.teamUsername.set(p.team?.username ?? '');
    this.hashtags.set(p.hashtags);
    this.images.set(p.images);
    this.banner.set(p.banner ?? null);
    this.changeBanner.set(!!p.banner);
    this.attachments.set(p.attachments);
    this.music = p.music;
    this.buttonLabel = p.buttonLabel;
    this.buttonUrl = p.buttonUrl;
    this.showButton.set(!!p.buttonUrl);
    this.linkLabel = p.linkLabel;
    this.linkUrl = p.linkUrl;
    this.showText.set(!!p.linkUrl);
    this.commentsOff = p.commentsOff;
    this.expires.set(!!p.expiresAt);
    this.endDate = p.expiresAt ? localDateTime(new Date(p.expiresAt)) : '';
    this.setAudience(p.audience);
    this.published.set(p.status === 'PUBLISHED');
  }

  back() {
    this.router.navigate(['/@' + this.userHandle()]);
  }

  selectedTeam() {
    return this.teams().find((t) => t.username === this.teamUsername());
  }

  matches(name: string, username: string) {
    return `${name} ${username}`.toLowerCase().includes(this.authorQuery().trim().toLowerCase());
  }

  toggleAuthor() {
    this.authorQuery.set('');
    this.authorOpen.set(!this.authorOpen());
  }

  pickAuthor(username: string) {
    this.teamUsername.set(username);
    this.authorOpen.set(false);
  }

  onHashtagInput() {
    const q = this.hashtagInput.replace(/^#/, '').trim();
    if (!q) this.suggestions.set([]);
    this.search.next(q);
  }

  freeSuggestions() {
    const have = new Set(this.hashtags().map((t) => t.toLowerCase()));
    return this.suggestions().filter((t) => !have.has(t.toLowerCase())).slice(0, 5);
  }

  typedTag() {
    return this.hashtagInput.replace(/[^\p{L}\p{N}_]/gu, '').slice(0, 40);
  }

  addHashtag(event?: Event, value = this.hashtagInput) {
    event?.preventDefault();
    const tag = value.replace(/[^\p{L}\p{N}_]/gu, '').slice(0, 40);
    if (tag && this.hashtags().length < 10 && !this.hashtags().some((t) => t.toLowerCase() === tag.toLowerCase())) {
      this.hashtags.update((list) => [...list, tag]);
    }
    this.hashtagInput = '';
    this.suggestions.set([]);
    this.search.next('');
  }

  removeHashtag(tag: string) {
    this.hashtags.update((list) => list.filter((t) => t !== tag));
  }

  syncBody() {
    if (this.editor) this.body.set(htmlToMarks(this.editor));
  }

  format(event: Event, command: string, value?: string) {
    event.preventDefault();
    this.editor?.focus();
    // still the one way to format a selection in place that every browser has
    document.execCommand(command, false, value);
    this.syncBody();
  }

  /** Keep the selection while the address is typed in our own box (no browser prompt). */
  openLink(event: Event) {
    event.preventDefault();
    const range = window.getSelection()?.rangeCount ? window.getSelection()!.getRangeAt(0) : null;
    if (!range || range.collapsed || !this.editor?.contains(range.commonAncestorContainer)) {
      return this.warn('Select some text first.');
    }
    this.selection = range.cloneRange();
    this.inlineUrl = '';
    this.linkBox.set(true);
  }

  applyLink(event: Event) {
    event.preventDefault();
    const url = this.inlineUrl.trim();
    if (!/^https?:\/\/[^\s)]+\.[^\s)]+$/.test(url)) return this.warn('Enter a web address starting with https://');
    this.editor?.focus();
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(this.selection!);
    document.execCommand('createLink', false, url);
    this.linkBox.set(false);
    this.syncBody();
  }

  /** Pasted text comes in without its styling or markup. */
  paste(event: ClipboardEvent) {
    event.preventDefault();
    document.execCommand('insertText', false, event.clipboardData?.getData('text/plain') ?? '');
    this.syncBody();
  }

  private picked(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    return files;
  }

  private async upload<T>(files: File[], send: (file: File) => Observable<T>, done: (result: T) => void, problem: (file: File) => string | null) {
    this.uploading.set(true);
    for (const file of files) {
      const why = problem(file);
      if (why) {
        this.warn(why);
        continue;
      }
      try {
        done(await firstValueFrom(send(file)));
      } catch (err) {
        this.warn((err as HttpErrorResponse).error?.message ?? 'Try again later.');
      }
    }
    this.uploading.set(false);
  }

  private imageProblem = (file: File) =>
    !/^image\/(jpeg|png|gif|webp)$/.test(file.type)
      ? 'Only JPG, PNG, GIF or WEBP images are allowed.'
      : file.size > MAX_IMAGE_BYTES
        ? 'An image can be at most 5 MB.'
        : null;

  onImages(event: Event) {
    const files = this.picked(event);
    const room = MAX_IMAGES - this.images().length;
    if (files.length > room) this.warn('A post can have up to 4 images.');
    return this.upload(files.slice(0, room), (f) => this.posts.uploadImage(f), (i) => this.images.update((l) => [...l, i]), this.imageProblem);
  }

  onBanner(event: Event) {
    return this.upload(this.picked(event).slice(0, 1), (f) => this.posts.uploadImage(f), (i) => this.banner.set(i), this.imageProblem);
  }

  onFiles(event: Event) {
    const files = this.picked(event);
    const room = MAX_IMAGES - this.attachments().length;
    if (files.length > room) this.warn('A post can have up to 4 files.');
    return this.upload(
      files.slice(0, room),
      (f) => this.posts.uploadFile(f),
      (a) => this.attachments.update((l) => [...l, a]),
      (f) =>
        /\.(mp4|webm|mov)$/i.test(f.name)
          ? f.size > MAX_VIDEO_BYTES ? 'A video can be at most 25 MB.' : null
          : f.size > MAX_DOC_BYTES ? 'A document can be at most 10 MB.' : null,
    );
  }

  removeImage(key: string) {
    this.images.update((list) => list.filter((i) => i.key !== key));
  }

  removeAttachment(key: string) {
    this.attachments.update((list) => list.filter((a) => a.key !== key));
  }

  toggleBanner(on: boolean) {
    this.changeBanner.set(on);
    if (!on) this.banner.set(null);
  }

  setAudience(audience: Audience) {
    this.audience.set(audience);
    if (audience !== 'CLOSE_FRIENDS') return;
    this.promote.set(false);
    if (!this.friends()) this.posts.closeFriends().subscribe({ next: (l) => this.friends.set(l), error: () => this.friends.set([]) });
  }

  toggleFriend(friend: CloseFriend) {
    const on = !friend.close;
    const set = (close: boolean) => this.friends.update((l) => l?.map((f) => (f.userId === friend.userId ? { ...f, close } : f)) ?? null);
    set(on);
    this.posts.setCloseFriend(friend.userId, on).subscribe({
      error: (err: HttpErrorResponse) => {
        set(!on);
        this.warn(err.error?.message ?? 'Try again later.');
      },
    });
  }

  /** What stops the post from being saved, if anything. */
  private problem(status: PostStatus): string | null {
    this.syncBody();
    if (!this.title.trim() || !this.body().trim()) return 'Add a post title and description first.';
    if (this.body().length > MAX_BODY) return 'The description is too long.';
    if (this.changeBanner() && !this.banner()) return 'Add a banner image or turn Change Banner off.';
    if (this.expires() && !this.endDate) return 'Select a post end date.';
    if (status === 'PUBLISHED' && this.expires() && new Date(this.endDate).getTime() <= Date.now()) return 'The end date must be in the future.';
    return null;
  }

  private input(status: PostStatus): PostInput {
    return {
      title: this.title,
      body: this.body(),
      hashtags: this.hashtags(),
      images: this.images().map((i) => i.key),
      banner: this.banner()?.key ?? '',
      attachments: this.attachments().map(({ key, name, kind }) => ({ key, name, kind })),
      music: this.music,
      teamUsername: this.teamUsername(),
      buttonLabel: this.showButton() ? this.buttonLabel : '',
      buttonUrl: this.showButton() ? this.buttonUrl : '',
      linkLabel: this.showText() ? this.linkLabel : '',
      linkUrl: this.showText() ? this.linkUrl : '',
      commentsOff: this.commentsOff,
      audience: this.audience(),
      status,
      expiresAt: this.expires() ? new Date(this.endDate).toISOString() : undefined,
    };
  }

  private store(status: PostStatus) {
    const id = this.id();
    return firstValueFrom(id ? this.posts.update(id, this.input(status)) : this.posts.create(this.input(status)));
  }

  /** A promoted post goes through the payment screen first. */
  publish() {
    if (this.saving() || this.uploading()) return;
    this.addHashtag();
    const why = this.problem('PUBLISHED');
    if (why) return this.warn(why);
    if (this.promote() && this.audience() === 'PUBLIC') {
      this.agreed.set(false);
      this.paying.set(true);
      return;
    }
    return this.save('PUBLISHED');
  }

  async save(status: PostStatus) {
    if (this.saving() || this.uploading()) return;
    this.addHashtag();
    const why = this.problem(status);
    if (why) return this.warn(why);
    this.saving.set(status);
    const isNew = !this.id();
    try {
      const p = await this.store(status);
      if (status === 'PUBLISHED') this.router.navigate(['/posts', p.id]);
      else {
        this.published.set(false);
        this.toast.add({ severity: 'success', summary: tr('Post draft saved') });
        if (isNew) {
          this.id.set(p.id);
          this.location.replaceState(`/posts/${p.id}/edit`);
        }
      }
    } catch (err) {
      this.warn((err as HttpErrorResponse).error?.message ?? 'Try again later.');
    }
    this.saving.set(null);
  }

  /** Save the post, then hand over to the payment page. A new post goes live once paid. */
  async pay() {
    if (this.saving() || !this.agreed() || !this.adConfig().available) return;
    this.saving.set('PUBLISHED');
    try {
      const p = await this.store(this.published() ? 'PUBLISHED' : 'DRAFT');
      // a second try updates this post instead of making another
      this.id.set(p.id);
      const ad = await firstValueFrom(this.posts.buyAd(p.id, this.ad));
      this.leave(ad.redirectUrl!);
    } catch (err) {
      this.warn((err as HttpErrorResponse).error?.message ?? 'Try again later.');
      this.saving.set(null);
    }
  }

  leave(url: string) {
    window.location.assign(url);
  }

  private warn(detail: string) {
    this.toast.add({ severity: 'warn', summary: tr('Check your post'), detail: tr(detail) });
  }
}
