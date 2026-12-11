import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matApartmentOutline, matLocationOnOutline, matScheduleOutline, matSearchOutline, matTuneOutline } from '@ng-icons/material-symbols/outline';
import { SkeletonModule } from 'primeng/skeleton';
import { Observable, Subject, catchError, combineLatest, debounceTime, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { TPipe } from '../../../core/i18n/t.pipe';
import { JobListItem, JobSearchParams, Region } from '../../../core/models/interface/job.interface';
import { Post } from '../../../core/models/interface/post.interface';
import { ProfileService, Suggestion } from '../../../core/services/main/profile/profile.service';
import { TeamSummary } from '../../../core/models/interface/team.interface';
import { JobService } from '../../../core/services/main/job/job.service';
import { PostService } from '../../../core/services/main/post/post.service';
import { TeamService } from '../../../core/services/main/team/team.service';
import { initials, tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { Modal } from '../../../shared/reusables/modal/modal';
import { Select } from '../../../shared/reusables/select/select';

export type ExploreTab = 'forYou' | 'following' | 'jobs' | 'people' | 'companies';
type Card = { key: string; job?: JobListItem; post?: Post };
interface Found {
  cards: Card[];
  people: Suggestion[];
  teams: TeamSummary[];
}

const NOTHING: Found = { cards: [], people: [], teams: [] };

/** Jobs and posts take turns, so the mixed tabs show both. */
export function mix(jobs: JobListItem[], posts: Post[]): Card[] {
  const out: Card[] = [];
  for (let i = 0; i < Math.max(jobs.length, posts.length); i++) {
    if (jobs[i]) out.push({ key: `job-${jobs[i].id}`, job: jobs[i] });
    if (posts[i]) out.push({ key: `post-${posts[i].id}`, post: posts[i] });
  }
  return out;
}

/** Explore (/explore): jobs, posts, people and companies in one place. */
@Component({
  selector: 'app-explore',
  imports: [FormsModule, RouterLink, NgIcon, TPipe, SkeletonModule, MainWidget, Modal, Select],
  providers: [provideIcons({ matApartmentOutline, matLocationOnOutline, matScheduleOutline, matSearchOutline, matTuneOutline })],
  templateUrl: './explore.html',
  styleUrls: ['../../../shared/styles/edit-page.scss', './explore.scss'],
})
export class ExplorePage {
  private jobs = inject(JobService);
  private posts = inject(PostService);
  private profiles = inject(ProfileService);
  private teams = inject(TeamService);

  readonly tabs: { id: ExploreTab; label: string }[] = [
    { id: 'forYou', label: 'For You' },
    { id: 'following', label: 'Following' },
    { id: 'jobs', label: 'Jobs' },
    { id: 'people', label: 'People' },
    { id: 'companies', label: 'Companies' },
  ];
  readonly initials = initials;
  readonly tint = tint;

  tab = signal<ExploreTab>('jobs');
  query = signal('');
  loading = signal(true);
  failed = signal(false);
  found = signal<Found>(NOTHING);

  // ---- the job filter ----
  filterOpen = signal(false);
  regions = signal<Region[]>([]);
  modes = signal<{ value: string; label: string }[]>([]);
  place = signal<Region | null>(null);
  mode = signal('');
  draftPlace: Region | null = null;
  draftMode = '';
  filtered = computed(() => !!this.place() || !!this.mode());
  regionOptions = computed(() => this.regions().map((r) => ({ value: r.code, label: r.province ? `${r.name}, ${r.province}` : r.name })));
  private regionQuery = new Subject<string>();
  private reload = new Subject<void>();

  constructor() {
    combineLatest([
      toObservable(this.tab),
      toObservable(this.query).pipe(debounceTime(300), startWith('')),
      toObservable(this.place),
      toObservable(this.mode),
      this.reload.pipe(startWith(undefined)),
    ])
      .pipe(
        // several inputs settle in the same tick on the first run
        debounceTime(0),
        switchMap(([tab, q]) => {
          this.loading.set(true);
          this.failed.set(false);
          return this.load(tab, q.trim()).pipe(
            catchError(() => {
              this.failed.set(true);
              return of(NOTHING);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((found) => {
        this.found.set(found);
        this.loading.set(false);
      });

    this.regionQuery
      .pipe(
        debounceTime(200),
        switchMap((q) => this.jobs.regions(q).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(),
      )
      .subscribe((res) => this.regions.set(res?.data ?? []));
  }

  retry() {
    this.reload.next();
  }

  private load(tab: ExploreTab, q: string): Observable<Found> {
    if (tab === 'people') return this.profiles.people(q).pipe(map((people) => ({ ...NOTHING, people })));
    if (tab === 'companies') return this.teams.search(q).pipe(map((teams) => ({ ...NOTHING, teams })));

    const following = tab === 'following';
    const place = this.place();
    const params: JobSearchParams = {
      q,
      following,
      // For You is ranked for the reader; the other tabs are newest first
      sort: tab === 'forYou' ? 'relevance' : undefined,
      limit: 30,
      // a province has no province above it
      city: place?.province ? place.name : undefined,
      province: place && !place.province ? place.name : undefined,
      workModeIds: this.mode() ? [Number(this.mode())] : undefined,
    };
    const jobs = this.jobs.searchJobs(params).pipe(map((r) => r.data ?? []));
    if (tab === 'jobs') return jobs.pipe(map((list) => ({ ...NOTHING, cards: mix(list, []) })));
    return forkJoin({ jobs, posts: this.posts.explore(q, following) }).pipe(
      map(({ jobs, posts }) => ({ ...NOTHING, cards: mix(jobs, posts) })),
    );
  }

  openFilter() {
    this.draftPlace = this.place();
    this.draftMode = this.mode();
    if (!this.modes().length) {
      this.jobs.getMasterData('work-modes').subscribe((r) =>
        this.modes.set([{ value: '', label: 'All types' }, ...(r.data ?? []).map((m) => ({ value: String(m.id), label: m.name }))]),
      );
    }
    this.filterOpen.set(true);
  }

  searchRegions(query: string) {
    this.regionQuery.next(query.trim());
  }

  pickPlace(code: string) {
    this.draftPlace = this.regions().find((r) => r.code === code) ?? null;
  }

  placeText() {
    const p = this.draftPlace;
    return p ? (p.province ? `${p.name}, ${p.province}` : p.name) : '';
  }

  applyFilter() {
    this.place.set(this.draftPlace);
    this.mode.set(this.draftMode);
    this.filterOpen.set(false);
  }

  // ---- what a post card shows ----
  who(post: Post) {
    return post.team?.name ?? post.author.name;
  }

  face(post: Post) {
    return post.team ? post.team.avatarUrl : post.author.avatarUrl;
  }

  cover(post: Post) {
    return post.banner?.url ?? post.images[0]?.url;
  }

  excerpt(post: Post) {
    return post.body.replace(/\]\([^)]*\)|\*|__|\[|^[->] /gm, '');
  }
}
