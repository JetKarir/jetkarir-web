import { Skeleton } from '../../../../shared/reusables/skeleton/skeleton';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matGroupsOutline, matGroupAddOutline } from '@ng-icons/material-symbols/outline';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TPipe } from '../../../../core/i18n/t.pipe';
import { TeamService } from '../../../../core/services/main/team/team.service';
import { TeamSummary } from '../../../../core/models/interface/team.interface';
import { MainWidget } from '../../../../shared/reusables/main-widget/main-widget';
import { TeamAvatar } from '../../../../shared/reusables/team-avatar/team-avatar';
import { teamSubtitle } from '../team-format';

/** Teams home: the teams I belong to, with the entry points to create or join one. */
@Component({
  selector: 'app-team-list',
  imports: [Skeleton, TPipe, RouterLink, NgIcon, MainWidget, TeamAvatar],
  providers: [provideIcons({ matGroupsOutline, matGroupAddOutline })],
  templateUrl: './team-list.html',
  styleUrl: './team-list.scss',
})
export class TeamListPage {
  private teamService = inject(TeamService);

  teams = signal<TeamSummary[]>([]);
  loading = signal(true);
  failed = signal(false);

  readonly subtitle = teamSubtitle;

  constructor() {
    this.teamService.mine().pipe(takeUntilDestroyed()).subscribe({
      next: (teams) => {
        this.teams.set(teams);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }
}
