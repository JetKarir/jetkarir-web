import { Component, inject, signal, OnInit } from '@angular/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { ProfileService, Suggestion } from '../../../core/services/main/profile/profile.service';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matEditDocumentOutline, matStarOutline } from '@ng-icons/material-symbols/outline';
import { HttpClient } from '@angular/common/http';
import { CandidateService } from '../../../core/services/main/candidate/candidate.service';
import { Application } from '../../../core/models/interface/application.interface';
import { SkeletonModule } from 'primeng/skeleton';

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

  people = signal<Suggestion[]>([]);
  loadingPeople = signal(true);
  peopleFailed = signal(false);
  showAll = signal(false);
  followed = signal<ReadonlySet<string>>(new Set());
  busy = signal<string | null>(null);

  loadPeople() {
    this.loadingPeople.set(true);
    this.peopleFailed.set(false);
    this.profiles.suggestions(this.showAll() ? 20 : 3).subscribe({
      next: (people) => {
        this.people.set(people);
        this.loadingPeople.set(false);
      },
      error: () => {
        this.peopleFailed.set(true);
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

  careerTrends = signal<{ title: string; count: string }[]>([]);

  timeAgo(dateStr: string): string {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return mins <= 1 ? 'Just now' : `${mins} minutes ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    const weeks = Math.floor(days / 7);
    if (weeks < 5) return weeks === 1 ? '1 week ago' : `${weeks} weeks ago`;
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  ngOnInit() {
    this.http.get<{ title: string; count: string }[]>('/json/career-trends.json').subscribe({
      next: (data) => this.careerTrends.set(data.slice(0, 2)),
      error: () => {},
    });

    this.loadPeople();

    this.candidateService.getApplications().subscribe({
      next: (res) => {
        this.applications.set((res.data ?? []).slice(0, 2));
        this.loadingApps.set(false);
      },
      error: () => this.loadingApps.set(false),
    });
  }
}
