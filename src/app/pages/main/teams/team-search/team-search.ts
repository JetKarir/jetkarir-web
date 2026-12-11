import { Skeleton } from '../../../../shared/reusables/skeleton/skeleton';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, startWith, switchMap, tap } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matArrowBackOutline, matSearchOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../../core/i18n/t.pipe';
import { tr } from '../../../../core/i18n/i18n.service';
import { TeamService } from '../../../../core/services/main/team/team.service';
import { TeamSummary } from '../../../../core/models/interface/team.interface';
import { MainWidget } from '../../../../shared/reusables/main-widget/main-widget';
import { TeamAvatar } from '../../../../shared/reusables/team-avatar/team-avatar';
import { teamSubtitle } from '../team-format';
import { Back } from '../../../../shared/directives/back';

/** Join Team: find a team by name and join it (or ask to, when it needs an admin's approval). */
@Component({
  selector: 'app-team-search',
  imports: [Back, Skeleton, TPipe, ReactiveFormsModule, ToastModule, NgIcon, MainWidget, TeamAvatar],
  providers: [MessageService, provideIcons({ matArrowBackOutline, matSearchOutline })],
  templateUrl: './team-search.html',
  styleUrl: './team-search.scss',
})
export class TeamSearchPage {
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private teamService = inject(TeamService);
  private toast = inject(MessageService);

  query = new FormControl('', { nonNullable: true });
  teams = signal<TeamSummary[]>([]);
  loading = signal(true);
  busy = signal<string | null>(null);

  readonly subtitle = teamSubtitle;

  constructor() {
    this.query.valueChanges
      .pipe(
        startWith(''),
        debounceTime(250),
        distinctUntilChanged(),
        tap(() => this.loading.set(true)),
        switchMap((q) => this.teamService.search(q.trim())),
        takeUntilDestroyed(),
      )
      .subscribe({
        next: (teams) => {
          this.teams.set(teams);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  join(team: TeamSummary) {
    this.busy.set(team.username);
    this.teamService.join(team.username).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (status) => {
        this.busy.set(null);
        this.teams.update((list) => list.map((t) => (t.id === team.id ? { ...t, myStatus: status, myRole: status === 'ACTIVE' ? 'MEMBER' : null } : t)));
        this.toast.add({
          severity: 'success',
          summary: status === 'ACTIVE' ? tr('You joined {name}', { name: team.name }) : tr('Request sent'),
          detail: status === 'ACTIVE' ? undefined : tr('An admin of {name} has to accept your request.', { name: team.name }),
        });
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(null);
        this.toast.add({ severity: 'error', summary: tr('Could not join'), detail: err.error?.message ?? tr('Try again later.') });
      },
    });
  }

  open(team: TeamSummary) {
    this.router.navigate(['/teams', team.username]);
  }
}
