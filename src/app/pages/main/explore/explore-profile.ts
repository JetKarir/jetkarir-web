import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matApartmentOutline, matArrowBackOutline, matCorporateFareOutline, matGroupsOutline, matLocationOnOutline, matSchoolOutline } from '@ng-icons/material-symbols/outline';
import { Observable, Subscription, catchError, forkJoin, map, of } from 'rxjs';
import { TPipe } from '../../../core/i18n/t.pipe';
import { PublicProfile } from '../../../core/models/interface/profile.interface';
import { Team } from '../../../core/models/interface/team.interface';
import { ChatService } from '../../../core/services/main/chat/chat.service';
import { PostService } from '../../../core/services/main/post/post.service';
import { ProfileService } from '../../../core/services/main/profile/profile.service';
import { TeamService } from '../../../core/services/main/team/team.service';
import { initials, tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { formatPeriod } from '../../../shared/utils/profile-format';

/** A person's or a company's profile, shown in place of the Explore results. */
@Component({
  selector: 'app-explore-profile',
  imports: [Skeleton, RouterLink, NgIcon, TPipe],
  providers: [provideIcons({ matApartmentOutline, matArrowBackOutline, matCorporateFareOutline, matGroupsOutline, matLocationOnOutline, matSchoolOutline })],
  templateUrl: './explore-profile.html',
  styleUrl: './explore-profile.scss',
})
export class ExploreProfile {
  private profiles = inject(ProfileService);
  private teams = inject(TeamService);
  private posts = inject(PostService);
  private chat = inject(ChatService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  kind = input.required<'person' | 'company'>();
  username = input.required<string>();
  back = output<void>();

  person = signal<PublicProfile | null>(null);
  company = signal<Team | null>(null);
  postCount = signal(0);
  loading = signal(true);
  failed = signal(false);
  busy = signal(false);

  location = computed(() => {
    const p = this.person();
    const c = this.company();
    return (p ? [p.city, p.province, p.countryName] : [c?.city, c?.countryName]).filter(Boolean).join(', ');
  });
  readonly initials = initials;
  readonly tint = tint;
  readonly period = formatPeriod;

  private request?: Subscription;

  constructor() {
    effect(() => {
      const kind = this.kind();
      const username = this.username();
      untracked(() => this.load(kind, username));
    });
  }

  load(kind = this.kind(), username = this.username()) {
    this.request?.unsubscribe();
    this.person.set(null);
    this.company.set(null);
    this.loading.set(true);
    this.failed.set(false);
    const done = () => this.loading.set(false);
    const error = () => {
      this.failed.set(true);
      done();
    };
    if (kind === 'company') {
      this.request = this.teams
        .get(username)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ next: (team) => (this.company.set(team), done()), error });
      return;
    }
    this.request = forkJoin({
      person: this.profiles.getPublic(username),
      posts: this.posts.byAuthor(username).pipe(map((list) => list.length), catchError(() => of(0))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => {
          this.person.set(r.person);
          this.postCount.set(r.posts);
          done();
        },
        error,
      });
  }

  followPerson(p: PublicProfile) {
    const request = p.isFollowing ? this.profiles.unfollow(p.userId) : this.profiles.follow(p.userId);
    this.run(request, () => this.person.set({ ...p, isFollowing: !p.isFollowing, followersCount: p.followersCount + (p.isFollowing ? -1 : 1) }));
  }

  followCompany(c: Team) {
    this.run(this.teams.follow(c.username, !c.isFollowing), (team) => this.company.set(team));
  }

  join(c: Team) {
    this.run(this.teams.join(c.username), () => this.load());
  }

  message(p: PublicProfile) {
    this.run(this.chat.openDirect(p.userId), (c) => this.router.navigate(['/chat'], { queryParams: { c: c.id } }));
  }

  private run<T>(request: Observable<T>, then: (result: T) => void) {
    if (this.busy()) return;
    this.busy.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => {
        this.busy.set(false);
        then(result);
      },
      error: () => this.busy.set(false),
    });
  }
}
