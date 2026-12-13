import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matApartmentOutline, matLocationOnOutline, matScheduleOutline, matSearchOutline, matTuneOutline } from '@ng-icons/material-symbols/outline';
import { Observable, Subject, catchError, combineLatest, debounceTime, distinctUntilChanged, forkJoin, map, of, startWith, switchMap } from 'rxjs';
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
import { OpportunityChoice, OpportunityFilter, choiceParams } from '../../../shared/reusables/opportunity-filter/opportunity-filter';
import { OpenDetail } from '../../../shared/reusables/detail-dialog/open-detail';
import { InView } from '../../../shared/directives/in-view';
import { ExploreProfile } from './explore-profile';

export type ExploreTab = 'forYou' | 'following' | 'jobs' | 'people' | 'companies';
type Card = { key: string; job?: JobListItem; post?: Post };
interface Found {
  cards: Card[];
  people: Suggestion[];
  teams: TeamSummary[];
  /** More jobs wait on the next page. */
  more: boolean;
}

const NOTHING: Found = { cards: [], people: [], teams: [], more: false };

/** A page of jobs: a multiple of 2 and 3, so the grid ends on a full row. */
const PAGE = 24;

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
  imports: [Skeleton, ExploreProfile, InView, OpenDetail, RouterLink, NgIcon, TPipe, MainWidget, OpportunityFilter],
  providers: [provideIcons({ matApartmentOutline, matLocationOnOutline, matScheduleOutline, matSearchOutline, matTuneOutline })],
  templateUrl: './explore.html',
  styleUrls: ['../../../shared/styles/edit-page.scss', './explore.scss'],
})
export class ExplorePage {
  private jobs = inject(JobService);
  private posts = inject(PostService);
  private profiles = inject(ProfileService);
  private teams = inject(TeamService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  /** The profile opened from the People or Companies list, kept in the address so Back works. */
  private params = toSignal(this.route.queryParamMap);
  viewed = computed(() => {
    const person = this.params()?.get('person');
    const company = this.params()?.get('company');
    if (person) return { kind: 'person' as const, username: person };
    return company ? { kind: 'company' as const, username: company } : null;
  });

  close() {
    this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }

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
  loadingMore = signal(false);
  moreFailed = signal(false);

  /** Counts every fresh load, so an answer that arrives after the tab or text changed is dropped. */
  private generation = 0;
  private page = 1;
  private loaded = { tab: 'jobs' as ExploreTab, q: '' };

  // ---- the job filter ----
  filterOpen = signal(false);
  place = signal<Region | null>(null);
  mode = signal('');
  filtered = computed(() => !!this.place() || !!this.mode());
  private reload = new Subject<void>();

  constructor() {
    combineLatest([
      toObservable(this.tab),
      // the empty text that starts it must not load a second time once the debounce passes
      toObservable(this.query).pipe(debounceTime(300), startWith(''), distinctUntilChanged()),
      toObservable(this.place),
      toObservable(this.mode),
      this.reload.pipe(startWith(undefined)),
    ])
      .pipe(
        // several inputs settle in the same tick on the first run
        debounceTime(0),
        switchMap(([tab, q]) => {
          this.generation++;
          this.page = 1;
          this.loaded = { tab, q: q.trim() };
          this.loading.set(true);
          this.failed.set(false);
          this.loadingMore.set(false);
          this.moreFailed.set(false);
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
  }

  retry() {
    this.reload.next();
  }

  private load(tab: ExploreTab, q: string): Observable<Found> {
    if (tab === 'people') return this.profiles.people(q).pipe(map((people) => ({ ...NOTHING, people })));
    if (tab === 'companies') return this.teams.search(q).pipe(map((teams) => ({ ...NOTHING, teams })));

    const jobs = this.jobs.searchJobs(this.jobParams(tab, q, 1)).pipe(
      map((r) => ({ list: r.data ?? [], more: this.hasNext(r.meta) })),
    );
    if (tab === 'jobs') return jobs.pipe(map(({ list, more }) => ({ ...NOTHING, cards: mix(list, []), more })));
    // posts come once, with the first page; later pages only add jobs
    return forkJoin({ jobs, posts: this.posts.explore(q, tab === 'following') }).pipe(
      map(({ jobs, posts }) => ({ ...NOTHING, cards: mix(jobs.list, posts), more: jobs.more })),
    );
  }

  private jobParams(tab: ExploreTab, q: string, page: number): JobSearchParams {
    return {
      q,
      following: tab === 'following',
      // For You is ranked for the reader; the other tabs are newest first
      sort: tab === 'forYou' ? 'relevance' : undefined,
      page,
      limit: PAGE,
      ...choiceParams({ place: this.place(), mode: this.mode() }),
    };
  }

  private hasNext(meta?: { page: number; totalPages: number }) {
    return !!meta && meta.page < meta.totalPages;
  }

  /** The next page of jobs, added under the ones on screen. */
  loadMore() {
    if (this.loading() || this.loadingMore() || !this.found().more) return;
    const generation = this.generation;
    const page = this.page + 1;
    this.loadingMore.set(true);
    this.moreFailed.set(false);
    this.jobs.searchJobs(this.jobParams(this.loaded.tab, this.loaded.q, page)).subscribe({
      next: (r) => {
        if (generation !== this.generation) return;
        this.page = page;
        const seen = new Set(this.found().cards.map((c) => c.key));
        const fresh = mix(r.data ?? [], []).filter((c) => !seen.has(c.key));
        this.found.update((f) => ({ ...f, cards: [...f.cards, ...fresh], more: this.hasNext(r.meta) }));
        this.loadingMore.set(false);
      },
      error: () => {
        if (generation !== this.generation) return;
        this.moreFailed.set(true);
        this.loadingMore.set(false);
      },
    });
  }

  applyFilter(choice: OpportunityChoice) {
    this.place.set(choice.place);
    this.mode.set(choice.mode);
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

