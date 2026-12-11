import { Skeleton } from '../../../../shared/reusables/skeleton/skeleton';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matArrowBackOutline } from '@ng-icons/material-symbols/outline';
import { Subscription, forkJoin } from 'rxjs';
import { tr } from '../../../../core/i18n/i18n.service';
import { TPipe } from '../../../../core/i18n/t.pipe';
import { CandidateFilter, TeamDashboard } from '../../../../core/models/interface/job.interface';
import { Team, TeamMember } from '../../../../core/models/interface/team.interface';
import { JobService } from '../../../../core/services/main/job/job.service';
import { TeamService } from '../../../../core/services/main/team/team.service';
import { initials, tint } from '../../../../shared/reusables/main-contacts/main-contacts';
import { MatchDialog, MatchTarget } from '../../../../shared/reusables/match-dialog/match-dialog';
import { AiFilter, ranked } from '../../../../shared/reusables/ai-filter/ai-filter';
import { InsightCard } from '../../../../shared/reusables/insight/insight';
import { teamInsights } from '../../../../shared/utils/insights';
import { MainWidget } from '../../../../shared/reusables/main-widget/main-widget';
import { TEAM_ROLE_LABELS } from '../team-roles';
import { Back } from '../../../../shared/directives/back';

type Tab = 'dashboard' | 'applied' | 'members';

/** A team's hiring at a glance, who applied and who is in it (/teams/:username/manage). */
@Component({
  selector: 'app-team-manage',
  imports: [Back, Skeleton, RouterLink, NgIcon, TPipe, MainWidget, MatchDialog, AiFilter, InsightCard],
  providers: [provideIcons({ matArrowBackOutline })],
  templateUrl: './team-manage.html',
  styleUrls: ['../../../../shared/styles/edit-page.scss', '../../post-manage/post-manage.scss'],
})
export class TeamManagePage {
  private jobs = inject(JobService);
  private teams = inject(TeamService);

  username = signal('');
  team = signal<Team | null>(null);
  data = signal<TeamDashboard | null>(null);
  members = signal<TeamMember[]>([]);
  loading = signal(true);
  /** Why nothing is shown; empty when all is well. */
  error = signal('');
  tab = signal<Tab>('dashboard');
  /** What the AI Filter found; null when it is empty. */
  filtered = signal<CandidateFilter | null>(null);
  /** The score being explained. */
  explain = signal<MatchTarget | null>(null);
  readonly tabs: { key: Tab; label: string }[] = [
    { key: 'dashboard', label: 'Dashboard' },
    { key: 'applied', label: 'Applied' },
    { key: 'members', label: 'Members' },
  ];
  initials = initials;
  roles = TEAM_ROLE_LABELS;
  tint = tint;

  insights = computed(() => teamInsights(this.data()?.days ?? [], this.data()?.applicants ?? []));

  /** Bars of the last 7 days, as a share of the busiest one. */
  chart = computed(() => {
    const days = this.data()?.days ?? [];
    const top = Math.max(1, ...days.map((d) => d.applications));
    return days.map((d) => ({
      ...d,
      height: Math.round((d.applications / top) * 100),
      label: new Date(`${d.date}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short' }),
    }));
  });

  applicants = computed(() => ranked(this.data()?.applicants ?? [], this.filtered(), (a) => a.userId));
  people = computed(() => ranked(this.members(), this.filtered(), (m) => m.userId));
  /** A person in one line: headline, age and experience, as far as we know them. */
  about(p: { headline?: string; username?: string | null; age?: number; years?: number }) {
    return [
      p.headline || (p.username ? '@' + p.username : ''),
      p.age != null ? tr('Age {n}', { n: p.age }) : '',
      p.years != null ? tr('{n} years of experience', { n: p.years }) : '',
    ].filter(Boolean).join(' · ');
  }

  facts = computed(() => new Map((this.data()?.memberFacts ?? []).map((f) => [f.userId, f])));

  searchApplicants = (q: string) => this.jobs.filterTeamPeople(this.username(), 'applicants', q);
  searchMembers = (q: string) => this.jobs.filterTeamPeople(this.username(), 'members', q);

  private destroyRef = inject(DestroyRef);
  private request?: Subscription;

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed())
      .subscribe((params) => {
        this.username.set(params.get('username') ?? '');
        this.load();
      });
  }

  load() {
    const username = this.username();
    this.request?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.data.set(null);
    this.filtered.set(null);
    this.request = forkJoin({
      team: this.teams.get(username),
      data: this.jobs.teamDashboard(username),
      members: this.teams.members(username, 'ACTIVE'),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => {
          this.team.set(r.team);
          this.data.set(r.data.data);
          this.members.set(r.members);
          this.loading.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.error.set(err.error?.message ?? tr('Could not load the team data.'));
          this.loading.set(false);
        },
      });
  }

  select(tab: Tab) {
    this.tab.set(tab);
    this.filtered.set(null);
  }
}
