import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { ProfileService } from '../../../core/services/main/profile/profile.service';
import { Location } from '@angular/common';
import { Component, DestroyRef, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  matAddOutline, matAddPhotoAlternateOutline, matApartmentOutline, matArrowBackOutline,
  matCheckCircleOutline, matCheckOutline, matChecklistOutline, matCloseOutline, matDeleteOutline,
  matDragIndicatorOutline, matFormatBoldOutline, matFormatItalicOutline, matFormatListBulletedOutline,
  matFormatQuoteOutline, matFormatUnderlinedOutline, matGroupOutline, matKeyboardArrowDownOutline,
  matKeyboardArrowUpOutline, matLinkOutline, matPublicOutline, matTuneOutline, matVisibilityOutline,
  matImageOutline,
} from '@ng-icons/material-symbols/outline';
import { MessageService } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { Subject, catchError, debounceTime, firstValueFrom, forkJoin, of, switchMap } from 'rxjs';
import { tr } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { JobCreateRequest, JobDetail, MasterItem, Region } from '../../../core/models/interface/job.interface';
import { AdConfig, AdInput, Audience } from '../../../core/models/interface/post.interface';
import { TeamSummary } from '../../../core/models/interface/team.interface';
import { Country } from '../../../core/models/interface/profile.interface';
import { AuthService } from '../../../core/services/auth/login/login-service';
import { CatalogService } from '../../../core/services/main/catalog/catalog.service';
import { JobService } from '../../../core/services/main/job/job.service';
import { PostService } from '../../../core/services/main/post/post.service';
import { TeamService } from '../../../core/services/main/team/team.service';
import { Select } from '../../../shared/reusables/select/select';
import { AdBox, newAd } from '../../../shared/reusables/ad-box/ad-box';
import { AdPayment } from '../../../shared/reusables/ad-payment/ad-payment';
import { initials, tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { formatBody } from '../../../shared/reusables/post-card/format';
import { localDateTime } from '../post-editor/post-editor';
import { htmlToMarks } from '../post-editor/rich-text';
import { Back } from '../../../shared/directives/back';

type ListName = 'responsibilities' | 'requirements' | 'benefits';
type SaveStatus = 'DRAFT' | 'PUBLISHED';

const MAX_DESCRIPTION = 10000;

/** The day of a moment as a date input writes it, in the reader's own time. */
const day = (iso?: string) => (iso ? localDateTime(new Date(iso)).slice(0, 10) : '');

/** Create Hiring (/jobs/new, /teams/:username/hiring/new) and editing one (/jobs/:id/edit). */
@Component({
  selector: 'app-hiring-editor',
  imports: [Back, Skeleton, FormsModule, NgIcon, TPipe, SkeletonModule, ToastModule, MainWidget, AdBox, AdPayment, Select, RouterLink],
  providers: [
    MessageService,
    provideIcons({
      matImageOutline,
      matAddOutline, matAddPhotoAlternateOutline, matApartmentOutline, matArrowBackOutline,
      matCheckCircleOutline, matCheckOutline, matChecklistOutline, matCloseOutline, matDeleteOutline,
      matDragIndicatorOutline, matFormatBoldOutline, matFormatItalicOutline, matFormatListBulletedOutline,
      matFormatQuoteOutline, matFormatUnderlinedOutline, matGroupOutline, matKeyboardArrowDownOutline,
      matKeyboardArrowUpOutline, matLinkOutline, matPublicOutline, matTuneOutline, matVisibilityOutline,
    }),
  ],
  templateUrl: './hiring-editor.html',
  styleUrls: ['../../../shared/styles/edit-page.scss', '../post-editor/post-editor.scss', './hiring-editor.scss'],
})
export class HiringEditorPage {
  private jobs = inject(JobService);
  private catalog = inject(CatalogService);
  private posts = inject(PostService);
  private teamsApi = inject(TeamService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private location = inject(Location);
  private toast = inject(MessageService);
  private destroyRef = inject(DestroyRef);
  private params = inject(ActivatedRoute).snapshot.paramMap;

  private editor?: HTMLElement;

  /** The description box appears only after loading, so it is filled when it does. */
  @ViewChild('bodyBox') private set bodyBox(ref: ElementRef<HTMLElement> | undefined) {
    if (ref && ref.nativeElement !== this.editor) {
      ref.nativeElement.innerHTML = this.description() ? formatBody(this.description()) : '';
    }
    this.editor = ref?.nativeElement;
  }

  id = signal<string | null>(this.params.get('id'));
  loading = signal(true);
  failed = signal(false);
  saving = signal<SaveStatus | null>(null);
  uploading = signal(false);
  /** '' for a job that has not been saved yet. */
  status = signal('');
  draft = computed(() => this.status() === '' || this.status() === 'DRAFT');

  userAvatar = inject(ProfileService).myAvatarUrl;
  userName = computed(() => this.auth.currentUser()?.fullName ?? '');
  userHandle = computed(() => this.auth.currentUser()?.username ?? '');
  readonly initials = initials;
  readonly tint = tint;

  teams = signal<TeamSummary[]>([]);
  /** '' hires in your own name. */
  teamUsername = signal(this.params.get('username') ?? '');
  authorOpen = signal(false);
  team = computed(() => this.teams().find((t) => t.username === this.teamUsername()));

  employmentTypes = signal<MasterItem[]>([]);
  workModes = signal<MasterItem[]>([]);
  careerLevels = signal<MasterItem[]>([]);
  categories = signal<MasterItem[]>([]);

  title = '';
  changeBanner = signal(false);
  banner = signal<{ key: string; url: string } | null>(null);
  workModeId = '';
  employmentTypeId = '';
  city = '';
  province = '';
  regionCode = '';
  countryCode = 'ID';
  countries = signal<Country[]>([{ code: 'ID', name: 'Indonesia' } as Country]);
  regions = signal<Region[]>([]);
  salaryMin: number | null = null;
  salaryMax: number | null = null;
  salaryPeriod: NonNullable<JobCreateRequest['salaryPeriod']> = 'MONTHLY';
  ageMin: number | null = null;
  ageMax: number | null = null;
  experienceMin: number | null = null;
  experienceMax: number | null = null;
  registrationEnds = '';
  hiringEnds = '';
  careerLevelId = '';
  categoryId = '';
  vacancyCount: number | null = 1;
  skills = '';
  skillOptions = signal<{ value: string; label: string }[]>([]);
  private skillQuery = new Subject<string>();
  showSalary = true;
  /** The stored moments, sent back untouched while their day is unchanged. */
  private stored: { registrationEnds?: string; hiringEnds?: string } = {};

  description = signal('');
  linkBox = signal(false);
  inlineUrl = '';
  private selection?: Range;

  lists: Record<ListName, string[]> = { responsibilities: [], requirements: [], benefits: [] };
  adding: Record<ListName, string> = { responsibilities: '', requirements: '', benefits: '' };
  flows: string[] = [];
  dragging = signal<number | null>(null);

  music = '';
  commentsOff = false;
  /** Match score that moves an applicant to the first step by itself; '' is off. */
  autoAdvance = '';
  readonly autoAdvanceOptions = [{ value: '', label: tr('Off') }, ...[50, 60, 70, 80, 90].map((n) => ({ value: String(n), label: `${n}% Match` }))];
  audience = signal<Audience>('PUBLIC');

  // ads
  adConfig = signal<AdConfig>({ available: false, pricePerDay: 20000, maxDays: 30 });
  promote = signal(false);
  adRunning = signal(false);
  paying = signal(false);
  agreed = signal(false);
  ad: AdInput = { ...newAd(), days: 7, interests: 'Job seekers, career opportunities' };

  readonly today = day(new Date().toISOString());
  readonly tracks = ['Career Momentum', 'Creative Morning'];
  readonly adIndustries = ['All industries', 'Technology', 'Finance', 'Creative & Design', 'Healthcare'];
  readonly adLevels = ['All levels', 'Entry level', 'Mid level', 'Senior / Lead'];
  readonly commonFlows = ['Application Review', 'CV Screening', 'HR Screening', 'Phone Screening', 'Recruiter Interview', 'Hiring Manager Interview', 'User Interview', 'Technical Test', 'Case Study', 'Portfolio Review', 'Psychometric Test', 'Culture Fit Interview', 'Reference Check', 'Background Check', 'Medical Check-Up', 'Job Offering', 'Onboarding'];
  private regionQuery = new Subject<string>();
  countryOptions = computed(() => this.countries().map((c) => ({ value: c.code, label: c.name })));
  regionOptions = computed(() => this.regions().map((r) => ({ value: r.code, label: r.province ? `${r.name}, ${r.province}` : r.name })));
  readonly flowOptions = this.commonFlows.map((v) => ({ value: v, label: v }));
  readonly trackOptions = [{ value: '', label: 'No audio' }, ...this.tracks.map((v) => ({ value: v, label: v }))];
  workModeOptions = computed(() => this.workModes().map((m) => ({ value: String(m.id), label: m.name })));
  employmentOptions = computed(() => this.employmentTypes().map((m) => ({ value: String(m.id), label: m.name })));
  authorQuery = signal('');
  shownTeams = computed(() => this.teams().filter((t) => this.matches(t.name, t.username)));
  readonly listBoxes: { name: ListName; title: string; placeholder: string }[] = [
    { name: 'responsibilities', title: 'Key Responsibilities', placeholder: 'Add a responsibility' },
    { name: 'requirements', title: 'Requirements', placeholder: 'Add a requirement' },
    { name: 'benefits', title: 'Benefits', placeholder: 'Add a benefit' },
  ];
  readonly formats = [
    { icon: 'matFormatBoldOutline', label: 'Bold', command: 'bold' },
    { icon: 'matFormatItalicOutline', label: 'Italic', command: 'italic' },
    { icon: 'matFormatUnderlinedOutline', label: 'Underline', command: 'underline' },
    { icon: 'matFormatListBulletedOutline', label: 'List', command: 'insertUnorderedList' },
    { icon: 'matFormatQuoteOutline', label: 'Quote', command: 'formatBlock', value: 'blockquote' },
  ];

  constructor() {
    this.catalog.countries().pipe(takeUntilDestroyed()).subscribe({ next: (list) => this.countries.set(list), error: () => {} });
    this.skillQuery
      .pipe(
        debounceTime(200),
        switchMap((q) => (q ? this.catalog.searchSkills(q).pipe(catchError(() => of([]))) : of([]))),
        takeUntilDestroyed(),
      )
      .subscribe((found) => this.skillOptions.set(found.map((s) => ({ value: s.name, label: s.name }))));
    this.regionQuery
      .pipe(
        debounceTime(200),
        switchMap((q) => this.jobs.regions(q).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(),
      )
      .subscribe((res) => this.regions.set(res?.data ?? []));
    this.posts.adConfig().subscribe({ next: (c) => this.adConfig.set(c), error: () => {} });
    this.load();
  }

  load() {
    this.loading.set(true);
    this.failed.set(false);
    const id = this.id();
    forkJoin({
      teams: this.teamsApi.mine(),
      job: id ? this.jobs.getJobDetail(id) : of(null),
      employment: this.jobs.getMasterData('employment-types'),
      modes: this.jobs.getMasterData('work-modes'),
      levels: this.jobs.getMasterData('career-levels'),
      categories: this.jobs.getMasterData('categories'),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => {
          // only admins and recruiters may hire for a team
          this.teams.set(r.teams.filter((t) => t.myStatus === 'ACTIVE' && (t.myRole === 'ADMIN' || t.myRole === 'RECRUITER')));
          this.employmentTypes.set(r.employment.data ?? []);
          this.workModes.set(r.modes.data ?? []);
          this.careerLevels.set(r.levels.data ?? []);
          this.categories.set(r.categories.data ?? []);
          const job = r.job?.data;
          if (job) {
            if (!job.canManage) {
              this.router.navigate(['/jobs', job.id]);
              return;
            }
            this.fill(job);
          } else {
            const pick = (list: MasterItem[], code: string) => String((list.find((i) => i.code === code) ?? list[0])?.id ?? '');
            this.workModeId = pick(this.workModes(), 'HYBRID');
            this.employmentTypeId = pick(this.employmentTypes(), 'FULL_TIME');
            // an unknown team in the address falls back to hiring as yourself
            if (!this.team()) this.teamUsername.set('');
          }
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.failed.set(true);
        },
      });
  }

  private fill(job: JobDetail) {
    const lines = (text?: string) => (text ?? '').split('\n').map((l) => l.replace(/^[-•]\s*/, '').trim()).filter(Boolean);
    this.status.set(job.status);
    this.teamUsername.set(job.postingType === 'COMPANY' ? (job.company?.username ?? '') : '');
    this.title = job.title;
    this.banner.set(job.banner ? { key: job.banner, url: job.bannerUrl ?? '' } : null);
    this.changeBanner.set(!!job.banner);
    this.workModeId = String(job.workModeId ?? '');
    this.employmentTypeId = String(job.employmentTypeId ?? '');
    this.city = job.city ?? '';
    this.province = job.province ?? '';
    this.regionCode = job.regionCode ?? '';
    this.countryCode = job.countryCode ?? 'ID';
    this.salaryMin = job.salaryMin ?? null;
    this.salaryMax = job.salaryMax ?? null;
    this.salaryPeriod = (job.salaryPeriod as HiringEditorPage['salaryPeriod']) ?? 'MONTHLY';
    this.ageMin = job.ageMin ?? null;
    this.ageMax = job.ageMax ?? null;
    this.experienceMin = job.minimumExperienceYears ?? null;
    this.experienceMax = job.maximumExperienceYears ?? null;
    this.stored = { registrationEnds: job.applicationDeadline, hiringEnds: job.hiringEnds };
    this.registrationEnds = day(job.applicationDeadline);
    this.hiringEnds = day(job.hiringEnds);
    this.careerLevelId = job.careerLevelId ? String(job.careerLevelId) : '';
    this.categoryId = job.categoryId ? String(job.categoryId) : '';
    this.vacancyCount = job.vacancyCount;
    this.skills = (job.skills ?? []).map((s) => s.skillName).join(', ');
    this.showSalary = job.isSalaryVisible;
    this.description.set(job.description);
    this.lists = { responsibilities: lines(job.responsibilities), requirements: lines(job.requirements), benefits: lines(job.benefits) };
    this.flows = [...(job.recruitmentFlow ?? [])];
    this.music = job.music ?? '';
    this.commentsOff = job.commentsOff;
    this.autoAdvance = job.autoAdvanceScore ? String(job.autoAdvanceScore) : '';
    this.adRunning.set(job.ad?.status === 'ACTIVE');
    this.setAudience(job.audience ?? 'PUBLIC');
  }

  matches(name: string, username: string) {
    return `${name} ${username}`.toLowerCase().includes(this.authorQuery().trim().toLowerCase());
  }

  toggleAuthor() {
    this.authorQuery.set('');
    this.authorOpen.set(!this.authorOpen());
  }

  remote() {
    return this.workModes().find((m) => String(m.id) === this.workModeId)?.code === 'REMOTE';
  }

  searchRegions(query: string) {
    this.regionQuery.next(query.trim());
  }

  /** The country is asked only for a job outside Indonesia. */
  showCountry = signal(false);
  abroad() {
    return this.showCountry() || this.countryCode !== 'ID';
  }

  // ---- the skills a job asks for ----
  skillList() {
    return this.skills.split(',').map((s) => s.trim()).filter(Boolean);
  }

  searchSkills(query: string) {
    this.skillQuery.next(query.trim());
  }

  addSkill(name: string) {
    const skill = name.replace(/,/g, ' ').trim();
    const list = this.skillList();
    if (!skill || list.length >= 20 || list.some((s) => s.toLowerCase() === skill.toLowerCase())) return;
    this.skills = [...list, skill].join(', ');
  }

  removeSkill(name: string) {
    this.skills = this.skillList().filter((s) => s !== name).join(', ');
  }

  pickRegion(code: string) {
    const region = this.regions().find((r) => r.code === code);
    if (!region) return;
    this.regionCode = region.code;
    this.city = region.name;
    this.province = region.province || region.name;
  }

  /** What the location field shows, also for a job saved before the master existed. */
  locationText() {
    return this.province && this.province !== this.city ? `${this.city}, ${this.province}` : this.city;
  }

  pickCountry(code: string) {
    if (code === this.countryCode) return;
    this.countryCode = code;
    this.regionCode = this.city = this.province = '';
  }

  pickTeam(username: string) {
    this.teamUsername.set(username);
    this.authorOpen.set(false);
  }

  // ---- description ----

  syncBody() {
    if (this.editor) this.description.set(htmlToMarks(this.editor));
  }

  format(event: Event, command: string, value?: string) {
    event.preventDefault();
    this.editor?.focus();
    // still the one way to format a selection in place that every browser has
    document.execCommand(command, false, value);
    this.syncBody();
  }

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

  paste(event: ClipboardEvent) {
    event.preventDefault();
    document.execCommand('insertText', false, event.clipboardData?.getData('text/plain') ?? '');
    this.syncBody();
  }

  // ---- lists and recruitment flow ----

  addItem(name: ListName, event?: Event) {
    event?.preventDefault();
    const item = this.adding[name].trim();
    if (!item || this.lists[name].includes(item)) return;
    this.lists[name] = [...this.lists[name], item];
    this.adding[name] = '';
  }

  removeItem(name: ListName, index: number) {
    this.lists[name] = this.lists[name].filter((_, i) => i !== index);
  }

  addFlow() {
    if (this.flows.length < 20) this.flows = [...this.flows, ''];
  }

  removeFlow(index: number) {
    this.flows = this.flows.filter((_, i) => i !== index);
  }

  moveFlow(from: number, to: number) {
    if (to < 0 || to >= this.flows.length || from === to) return;
    const next = [...this.flows];
    next.splice(to, 0, ...next.splice(from, 1));
    this.flows = next;
  }

  dropFlow(index: number, event: Event) {
    event.preventDefault();
    const from = this.dragging();
    if (from !== null) this.moveFlow(from, index);
    this.dragging.set(null);
  }

  // ---- options ----

  toggleBanner(on: boolean) {
    this.changeBanner.set(on);
    if (!on) this.banner.set(null);
  }

  async onBanner(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!/^image\/(jpeg|png|gif|webp)$/.test(file.type)) return this.warn('Only JPG, PNG, GIF or WEBP images are allowed.');
    if (file.size > 5 * 1024 * 1024) return this.warn('An image can be at most 5 MB.');
    this.uploading.set(true);
    try {
      this.banner.set(await firstValueFrom(this.posts.uploadImage(file)));
    } catch (err) {
      this.warn((err as HttpErrorResponse).error?.message ?? 'Try again later.');
    }
    this.uploading.set(false);
  }

  setAudience(audience: Audience) {
    this.audience.set(audience);
    if (audience === 'CLOSE_FRIENDS') this.promote.set(false);
  }

  // ---- saving ----

  /** What stops the job from being saved, if anything. A draft only needs a title and a team. */
  private problem(live: boolean): string | null {
    this.syncBody();
    if (this.title.trim().length < 3) return 'Add a job title first.';
    if (this.description().length > MAX_DESCRIPTION) return 'The description is too long.';
    if (this.changeBanner() && !this.banner()) return 'Add a banner image or turn Change Banner off.';
    if (this.registrationEnds && this.hiringEnds && this.registrationEnds > this.hiringEnds) return 'Registration must end on or before the hiring end date.';
    const above = (low: number | null, high: number | null) => low != null && high != null && low > high;
    if (above(this.salaryMin, this.salaryMax)) return 'Maximum salary must be higher than minimum salary.';
    if (above(this.ageMin, this.ageMax)) return 'Maximum age must be higher than minimum age.';
    if (above(this.experienceMin, this.experienceMax)) return 'Maximum experience must be higher than minimum experience.';
    if ([this.ageMin, this.ageMax].some((a) => a != null && (a < 18 || a > 80))) return 'Ages must be between 18 and 80.';
    if (!live) return null;
    if (this.description().trim().length < 10) return 'Add a job description first.';
    if (!this.remote() && !this.city.trim()) return 'Add a job location.';
    if (!this.hiringEnds) return 'Add a hiring end date.';
    if (this.salaryMin == null || this.salaryMax == null) return 'Add the minimum and maximum salary.';
    if (this.listBoxes.some((b) => !this.lists[b.name].length)) return 'Add at least one responsibility, requirement, and benefit.';
    if (this.promote() && (!this.ad.location.trim() || !this.ad.interests.trim())) return 'Complete the ad location and interests.';
    return null;
  }

  /** A date input's day as the end of that day, or the stored moment when the day is unchanged. */
  private endOf(value: string, original?: string) {
    if (!value) return undefined;
    return original && day(original) === value ? original : new Date(`${value}T23:59:59`).toISOString();
  }

  private body(status: SaveStatus): JobCreateRequest {
    const number = (v: number | string | null) => (v === null || v === '' ? undefined : Number(v));
    const text = (v: string) => v.trim() || undefined;
    return {
      teamUsername: this.teamUsername() || undefined,
      title: this.title.trim(),
      description: this.description(),
      responsibilities: text(this.lists.responsibilities.join('\n')),
      requirements: text(this.lists.requirements.join('\n')),
      benefits: text(this.lists.benefits.join('\n')),
      employmentTypeId: Number(this.employmentTypeId),
      workModeId: Number(this.workModeId),
      careerLevelId: number(this.careerLevelId),
      categoryId: number(this.categoryId),
      countryCode: this.countryCode,
      regionCode: this.regionCode || undefined,
      city: text(this.city),
      province: text(this.province),
      salaryMin: number(this.salaryMin),
      salaryMax: number(this.salaryMax),
      salaryPeriod: this.salaryPeriod,
      isSalaryVisible: this.showSalary,
      vacancyCount: number(this.vacancyCount) || 1,
      minimumExperienceYears: number(this.experienceMin),
      maximumExperienceYears: number(this.experienceMax),
      skills: this.skills.split(',').map((s) => s.trim()).filter(Boolean),
      ageMin: number(this.ageMin),
      ageMax: number(this.ageMax),
      applicationDeadline: this.endOf(this.registrationEnds, this.stored.registrationEnds),
      hiringEnds: this.endOf(this.hiringEnds, this.stored.hiringEnds),
      recruitmentFlow: this.flows.map((f) => f.trim()).filter(Boolean),
      banner: this.banner()?.key,
      music: this.music,
      commentsOff: this.commentsOff,
      autoAdvanceScore: Number(this.autoAdvance) || 0,
      audience: this.audience(),
      // a closed job stays closed while it is edited
      status: this.status() === 'CLOSED' ? undefined : status,
    };
  }

  private async store(status: SaveStatus) {
    const id = this.id();
    const body = this.body(status);
    const { teamUsername: _team, ...changes } = body;
    const res = await firstValueFrom(id ? this.jobs.updateJob(id, changes) : this.jobs.createJob(body));
    this.status.set(res.data.status);
    if (!id) {
      this.id.set(res.data.id);
      // keeps this page (and its messages) while the address now names the job
      this.location.replaceState(`/jobs/${res.data.id}/edit`);
    }
    return res.data;
  }

  /** A promoted job goes through the payment screen first. */
  publish() {
    if (this.saving() || this.uploading()) return;
    const why = this.problem(true);
    if (why) return this.warn(why);
    if (this.promote() && this.audience() === 'PUBLIC') {
      this.agreed.set(false);
      this.paying.set(true);
      return;
    }
    return this.save('PUBLISHED');
  }

  /** After publishing, go to the profile the job was posted from (the team's, or your own). */
  private afterPublishUrl() {
    const team = this.team();
    return team ? `/teams/${team.username}` : `/@${this.userHandle()}`;
  }

  async save(status: SaveStatus) {
    if (this.saving() || this.uploading()) return;
    const why = this.problem(status === 'PUBLISHED');
    if (why) return this.warn(why);
    this.saving.set(status);
    try {
      const job = await this.store(status);
      if (status === 'PUBLISHED') this.router.navigateByUrl(this.afterPublishUrl());
      else this.toast.add({ severity: 'success', summary: tr('Hiring draft saved') });
    } catch (err) {
      this.warn((err as HttpErrorResponse).error?.message ?? 'Try again later.');
    }
    this.saving.set(null);
  }

  /** Save the job, then hand over to the payment page. A draft goes live once paid. */
  async pay() {
    if (this.saving() || !this.agreed() || !this.adConfig().available) return;
    this.saving.set('PUBLISHED');
    try {
      const job = await this.store(this.draft() ? 'DRAFT' : 'PUBLISHED');
      const ad = await firstValueFrom(this.jobs.buyAd(job.id, this.ad));
      this.leave(ad.data.redirectUrl!);
    } catch (err) {
      this.warn((err as HttpErrorResponse).error?.message ?? 'Try again later.');
      this.saving.set(null);
    }
  }

  leave(url: string) {
    window.location.assign(url);
  }

  private warn(detail: string) {
    this.toast.add({ severity: 'warn', summary: tr('Check your job post'), detail: tr(detail) });
  }
}
