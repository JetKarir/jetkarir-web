import { Skeleton } from '../../../../shared/reusables/skeleton/skeleton';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Observable, catchError, debounceTime, distinctUntilChanged, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { PostService } from '../../../../core/services/main/post/post.service';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matArrowBackOutline, matApartmentOutline, matCheckOutline, matDeleteOutline, matCloseOutline, matPublicOutline, matLocationOnOutline, matMoreVertOutline, matPersonAddOutline, matWorkspacePremiumOutline, matSearchOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../../core/i18n/t.pipe';
import { tr } from '../../../../core/i18n/i18n.service';
import { TeamService } from '../../../../core/services/main/team/team.service';
import { Team, TeamMember, TeamRole, TeamSectionKey } from '../../../../core/models/interface/team.interface';
import { Modal } from '../../../../shared/reusables/modal/modal';
import { Select } from '../../../../shared/reusables/select/select';
import { TeamAvatar } from '../../../../shared/reusables/team-avatar/team-avatar';
import { MainWidget } from '../../../../shared/reusables/main-widget/main-widget';
import { JobService } from '../../../../core/services/main/job/job.service';
import { JobListItem } from '../../../../core/models/interface/job.interface';
import { HiringGrid } from '../../../../shared/reusables/hiring-grid/hiring-grid';
import { PostList } from '../../../../shared/reusables/post-list/post-list';
import { InviteDialog } from './invite-dialog/invite-dialog';
import { TEAM_ROLE_LABELS, TEAM_ROLE_OPTIONS } from '../team-roles';
import { TEAM_SECTION_LABELS } from '../team-sections';
import { Back } from '../../../../shared/directives/back';

/** A team's page: header, About tab (about / awards / facilities) and the members panel. */
@Component({
  selector: 'app-team-profile',
  imports: [Back, Skeleton, TPipe, RouterLink, ReactiveFormsModule, ToastModule, NgIcon, Modal, Select, TeamAvatar, InviteDialog, MainWidget, HiringGrid, PostList],
  providers: [
    MessageService,
    provideIcons({ matArrowBackOutline, matApartmentOutline, matCheckOutline, matDeleteOutline, matCloseOutline, matPublicOutline, matLocationOnOutline, matMoreVertOutline, matPersonAddOutline, matWorkspacePremiumOutline, matSearchOutline }),
  ],
  templateUrl: './team-profile.html',
  styleUrl: './team-profile.scss',
})
export class TeamProfilePage {
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private teamService = inject(TeamService);
  private toast = inject(MessageService);
  private jobService = inject(JobService);
  private postService = inject(PostService);
  /** How much the Posting and Hiring tabs hold; null until known. */
  counts = signal<{ posts: number; jobs: number } | null>(null);

  team = signal<Team | null>(null);
  loading = signal(true);
  notFound = signal(false);
  busy = signal(false);

  members = signal<TeamMember[]>([]);
  requests = signal<TeamMember[]>([]);
  memberQuery = new FormControl('', { nonNullable: true });

  tab = signal<'about' | 'posting' | 'jobs'>('about');
  jobs = signal<JobListItem[]>([]);
  jobsLoading = signal(false);

  menuOpen = signal(false);
  inviteOpen = signal(false);
  contactsOpen = signal(false);

  readonly roleOptions = TEAM_ROLE_OPTIONS;
  readonly roleLabels = TEAM_ROLE_LABELS;
  readonly sectionLabels = TEAM_SECTION_LABELS;

  isAdmin = computed(() => this.team()?.myRole === 'ADMIN');
  canPost = computed(() => ['ADMIN', 'RECRUITER'].includes(this.team()?.myRole ?? ''));
  isMember = computed(() => this.team()?.myStatus === 'ACTIVE');
  location = computed(() => [this.team()?.city, this.team()?.countryName].filter(Boolean).join(', '));

  /** The sections to show, in order: an admin sees all that are on, a visitor only those with content. */
  shownSections = computed(() => {
    const team = this.team();
    if (!team) return [];
    return team.sections.filter((s) => s.visible && (this.isAdmin() || this.hasContent(team, s.key)));
  });

  private count(username: string) {
    this.counts.set(null);
    forkJoin({
      posts: this.postService.byTeam(username).pipe(map((list) => list.length)),
      jobs: this.jobService.teamJobs(username).pipe(map((r) => (r.data ?? []).length)),
    })
      .pipe(catchError(() => of(null)))
      .subscribe((counts) => {
        if (this.team()?.username === username) this.counts.set(counts);
      });
  }

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(
        map((p) => p.get('username') ?? ''),
        tap(() => {
          this.loading.set(true);
          this.notFound.set(false);
        }),
        switchMap((username) => this.teamService.get(username).pipe(catchError((err: HttpErrorResponse) => of(err)))),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.loading.set(false);
        if (result instanceof HttpErrorResponse) {
          this.team.set(null);
          this.notFound.set(result.status === 404);
          return;
        }
        this.team.set(result);
        this.refreshMembers();
        this.refreshRequests();
        this.refreshJobs();
        this.count(result.username);
      });

    this.memberQuery.valueChanges
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.refreshMembers());
  }

  private refreshJobs() {
    const team = this.team();
    if (!team) return;
    this.jobsLoading.set(true);
    this.jobService.teamJobs(team.username).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.jobs.set(res.data ?? []);
        this.jobsLoading.set(false);
      },
      error: () => this.jobsLoading.set(false),
    });
  }

  private hasContent(team: Team, key: TeamSectionKey) {
    return key === 'about' ? !!team.about : key === 'award' ? team.awards.length > 0 : team.facilities.length > 0;
  }

  initials(name: string) {
    return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  }

  private refreshMembers() {
    const team = this.team();
    if (!team) return;
    this.teamService.members(team.username, 'ACTIVE', this.memberQuery.value.trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((m) => this.members.set(m));
  }

  /** Pending join requests are only visible to admins. */
  private refreshRequests() {
    const team = this.team();
    if (!team || team.myRole !== 'ADMIN') {
      this.requests.set([]);
      return;
    }
    this.teamService.members(team.username, 'PENDING').pipe(takeUntilDestroyed(this.destroyRef)).subscribe((r) => this.requests.set(r));
  }

  /* ── membership of the viewer ── */

  join() {
    const team = this.team()!;
    this.run(this.teamService.join(team.username), (status) => {
      this.toast.add({
        severity: 'success',
        summary: status === 'ACTIVE' ? tr('You joined {name}', { name: team.name }) : tr('Request sent'),
        detail: status === 'ACTIVE' ? undefined : tr('An admin of {name} has to accept your request.', { name: team.name }),
      });
      this.reload();
    });
  }

  follow() {
    const team = this.team()!;
    this.run(this.teamService.follow(team.username, !team.isFollowing), (updated) => this.team.set(updated));
  }

  leave() {
    const team = this.team()!;
    this.menuOpen.set(false);
    this.run(this.teamService.leave(team.username), () => {
      this.toast.add({ severity: 'success', summary: tr('You left {name}', { name: team.name }) });
      this.reload();
    });
  }

  /* ── members (admin) ── */

  changeRole(member: TeamMember, role: string) {
    this.run(this.teamService.updateMember(this.team()!.username, member.userId, { role: role as TeamRole }), (updated) => {
      this.members.update((list) => list.map((m) => (m.userId === updated.userId ? updated : m)));
      this.members.update((list) => [...list].sort(byRole));
    });
  }

  removeMember(member: TeamMember) {
    this.run(this.teamService.removeMember(this.team()!.username, member.userId), () => {
      this.members.update((list) => list.filter((m) => m.userId !== member.userId));
      this.team.update((t) => (t ? { ...t, memberCount: t.memberCount - 1 } : t));
    });
  }

  accept(request: TeamMember) {
    this.run(this.teamService.updateMember(this.team()!.username, request.userId, { status: 'ACTIVE' }), () => {
      this.requests.update((list) => list.filter((r) => r.userId !== request.userId));
      this.reload();
    });
  }

  decline(request: TeamMember) {
    this.run(this.teamService.removeMember(this.team()!.username, request.userId), () => {
      this.requests.update((list) => list.filter((r) => r.userId !== request.userId));
    });
  }

  contactHref(c: { type: string; value: string }) {
    if (c.type === 'email') return `mailto:${c.value}`;
    if (c.type === 'phone') return `tel:${c.value.replace(/[^+\d]/g, '')}`;
    return c.value.includes('://') ? c.value : `https://${c.value.replace(/^@/, '')}`;
  }

  /** Runs one request with the busy flag, and shows the server's message when it fails. */
  private run<T>(request: Observable<T>, onDone: (value: T) => void) {
    this.busy.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (value) => {
        this.busy.set(false);
        onDone(value);
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.toast.add({ severity: 'error', summary: tr('Something went wrong'), detail: err.error?.message ?? tr('Try again later.') });
      },
    });
  }

  private reload() {
    const username = this.team()!.username;
    this.teamService.get(username).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((team) => {
      this.team.set(team);
      this.refreshMembers();
      this.refreshRequests();
    });
  }
}

const ROLE_ORDER: Record<TeamRole, number> = { ADMIN: 0, RECRUITER: 1, MEMBER: 2 };
const byRole = (a: TeamMember, b: TeamMember) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
