import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TPipe } from '../../../../core/i18n/t.pipe';
import { tr } from '../../../../core/i18n/i18n.service';
import { TeamService } from '../../../../core/services/main/team/team.service';

/** Opened from an invitation email or link: accepts the invitation, then shows the team. */
@Component({
  selector: 'app-team-invite',
  imports: [TPipe, RouterLink],
  template: `
    <div class="invite">
      @if (error()) {
        <h1>{{ 'Invitation unavailable' | t }}</h1>
        <p>{{ error() }}</p>
        <a routerLink="/teams">{{ 'Go to Teams' | t }}</a>
      } @else {
        <p>{{ 'Joining the team…' | t }}</p>
      }
    </div>
  `,
  styles: `
    .invite {
      max-width: 28rem;
      margin: 4rem auto;
      padding: 0 1rem;
      text-align: center;
      color: var(--jk-color-primary);

      a {
        font-weight: 700;
        color: #2f4ccf;
      }
    }
  `,
})
export class TeamInvitePage {
  private teamService = inject(TeamService);
  private router = inject(Router);

  error = signal('');

  constructor() {
    const token = inject(ActivatedRoute).snapshot.paramMap.get('token') ?? '';
    this.teamService.acceptInvite(token).pipe(takeUntilDestroyed()).subscribe({
      next: (res) => this.router.navigate(['/teams', res.teamUsername], { replaceUrl: true }),
      error: (err: HttpErrorResponse) => this.error.set(err.error?.message ?? tr('Try again later.')),
    });
  }
}
