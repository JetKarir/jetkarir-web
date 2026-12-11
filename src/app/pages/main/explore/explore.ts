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
import { ExploreProfile } from './explore-profile';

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
  imports: [Skeleton, ExploreProfile, OpenDetail, RouterLink, NgIcon, TPipe, MainWidget, OpportunityFilter],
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
  }

  retry() {
    this.reload.next();
  }

  private load(tab: ExploreTab, q: string): Observable<Found> {
    if (tab === 'people') return this.profiles.people(q).pipe(map((people) => ({ ...NOTHING, people })));
    if (tab === 'companies') return this.teams.search(q).pipe(map((teams) => ({ ...NOTHING, teams })));

    const following = tab === 'following';
    const params: JobSearchParams = {
      q,
      following,
      // For You is ranked for the reader; the other tabs are newest first
      sort: tab === 'forYou' ? 'relevance' : undefined,
      limit: 30,
      ...choiceParams({ place: this.place(), mode: this.mode() }),
    };
    const jobs = this.jobs.searchJobs(params).pipe(map((r) => r.data ?? []));
    if (tab === 'jobs') return jobs.pipe(map((list) => ({ ...NOTHING, cards: mix(list, []) })));
    return forkJoin({ jobs, posts: this.posts.explore(q, following) }).pipe(
      map(({ jobs, posts }) => ({ ...NOTHING, cards: mix(jobs, posts) })),
    );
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

