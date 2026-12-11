import { Component, inject, input, signal, OnInit } from '@angular/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { tr } from '../../../core/i18n/i18n.service';
import { ProfileService, Suggestion } from '../../../core/services/main/profile/profile.service';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matEditDocumentOutline, matStarOutline } from '@ng-icons/material-symbols/outline';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../env/environment';
import { CandidateService } from '../../../core/services/main/candidate/candidate.service';
import { Application } from '../../../core/models/interface/application.interface';
import { WidgetCache } from '../../../core/services/main/widget-cache.service';
import { SkeletonModule } from 'primeng/skeleton';
import { PremiumService } from '../../../core/services/main/premium/premium.service';

@Component({
  selector: 'app-main-widget',
  imports: [RouterLink, NgIcon, SkeletonModule, TPipe],
  providers: [provideIcons({ matEditDocumentOutline, matStarOutline })],
  templateUrl: './main-widget.html',
  styleUrl: './main-widget.scss',
})
export class MainWidget implements OnInit {
  private candidateService = inject(CandidateService);
  private http = inject(HttpClient);
  private profiles = inject(ProfileService);
  private cache = inject(WidgetCache);
  private premium = inject(PremiumService);

  /** On a page of the hiring side, my own applications have no place. */
  hiring = input(false);

  /** Empty until known, so someone who already pays never sees the offer flash by. */
  plan = signal('');

  people = signal<Suggestion[]>([]);
  loadingPeople = signal(true);
  peopleFailed = signal(false);
  showAll = signal(false);
  followed = signal<ReadonlySet<string>>(new Set());
  busy = signal<string | null>(null);

  loadPeople(quiet = false) {
    this.loadingPeople.set(!quiet);
    this.peopleFailed.set(false);
    this.profiles.suggestions(this.showAll() ? 20 : 3).subscribe({
      next: (people) => {
        this.people.set(people);
        if (!this.showAll()) this.cache.write({ people });
        this.loadingPeople.set(false);
      },
      error: () => {
        this.peopleFailed.set(!quiet);
        this.loadingPeople.set(false);
      },
    });
  }

  /** The picture could not be loaded: show the initial instead. */
  dropAvatar(userId: string) {
    this.people.update((list) => list.map((p) => (p.userId === userId ? { ...p, avatarUrl: undefined } : p)));
  }

  toggleAll() {
    this.showAll.update((all) => !all);
    this.loadPeople();
  }

  toggleFollow(person: Suggestion) {
    if (this.busy()) return;
    const following = this.followed().has(person.userId);
    this.busy.set(person.userId);
    const request = following ? this.profiles.unfollow(person.userId) : this.profiles.follow(person.userId);
    request.subscribe({
      next: () => {
        this.followed.update((set) => {
          const next = new Set(set);
          if (following) next.delete(person.userId);
          else next.add(person.userId);
          return next;
        });
        this.busy.set(null);
      },
      error: () => this.busy.set(null),
    });
  }

  applications = signal<Application[]>([]);
  loadingApps = signal(true);

  careerTrends = signal<{ title: string; count: number }[]>([]);

  timeAgo(dateStr: string): string {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return mins <= 1 ? 'Just now' : `${mins} minutes ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return hours === 1 ? tr('1 hour ago') : tr('{n} hours ago', { n: hours });
    const days = Math.floor(hours / 24);
    if (days === 1) return tr('Yesterday');
    if (days < 7) return tr('{n} days ago', { n: days });
    const weeks = Math.floor(days / 7);
    if (weeks < 5) return weeks === 1 ? tr('1 week ago') : tr('{n} weeks ago', { n: weeks });
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  ngOnInit() {
    // what the previous page showed stays on screen while it is fetched again
    const last = this.cache.read();
    if (last.trends) this.careerTrends.set(last.trends);
    if (last.people) this.people.set(last.people);
    if (last.plan) this.plan.set(last.plan);
    if (last.applications) {
      this.applications.set(last.applications);
      this.loadingApps.set(false);
    }

    this.http.get<{ data: { title: string; count: number }[] }>(`${environment.API_URL}api/v1/public/trends`).subscribe({
      next: (res) => {
        this.careerTrends.set(res.data ?? []);
        this.cache.write({ trends: this.careerTrends() });
      },
      error: () => {},
    });

    this.loadPeople(!!last.people);

    this.premium.overview().subscribe({
      next: (o) => {
        this.plan.set(o?.current?.planCode ?? 'FREE');
        this.cache.write({ plan: this.plan() });
      },
      error: () => {},
    });

    this.candidateService.getApplications().subscribe({
      next: (res) => {
        this.applications.set((res.data ?? []).slice(0, 2));
        this.cache.write({ applications: this.applications() });
        this.loadingApps.set(false);
      },
      error: () => this.loadingApps.set(false),
    });
  }
}


