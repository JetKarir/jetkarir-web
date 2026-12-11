import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matContentCopyOutline, matSendOutline, matShareOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../../../core/i18n/t.pipe';
import { tr } from '../../../../../core/i18n/i18n.service';
import { TeamService } from '../../../../../core/services/main/team/team.service';
import { TeamRole } from '../../../../../core/models/interface/team.interface';
import { Modal } from '../../../../../shared/reusables/modal/modal';
import { Select } from '../../../../../shared/reusables/select/select';
import { TEAM_ROLE_OPTIONS } from '../../team-roles';

/** Invite Members: an email invitation with a role, or the team's shareable link. */
@Component({
  selector: 'app-invite-dialog',
  imports: [TPipe, Modal, Select, NgIcon, ReactiveFormsModule],
  providers: [provideIcons({ matContentCopyOutline, matSendOutline, matShareOutline })],
  templateUrl: './invite-dialog.html',
  styleUrl: './invite-dialog.scss',
})
export class InviteDialog {
  private teamService = inject(TeamService);
  private destroyRef = inject(DestroyRef);

  username = input.required<string>();
  teamName = input.required<string>();
  closed = output<void>();

  email = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] });
  role = signal<TeamRole>('MEMBER');
  sending = signal(false);
  message = signal<{ ok: boolean; text: string } | null>(null);

  readonly roles = TEAM_ROLE_OPTIONS;

  send() {
    this.email.markAsTouched();
    if (this.email.invalid) return;
    this.sending.set(true);
    this.message.set(null);
    this.teamService.invite(this.username(), this.email.value.trim(), this.role()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.sending.set(false);
        this.message.set({ ok: true, text: tr('Invitation sent to {email}.', { email: this.email.value.trim() }) });
        this.email.reset('');
      },
      error: (err: HttpErrorResponse) => {
        this.sending.set(false);
        this.message.set({ ok: false, text: err.error?.message ?? tr('Could not send the invitation.') });
      },
    });
  }

  copyLink() {
    this.withLink((link) =>
      navigator.clipboard.writeText(link).then(() => this.message.set({ ok: true, text: tr('Invite link copied.') })),
    );
  }

  share() {
    this.withLink((link) =>
      typeof navigator.share === 'function'
        ? navigator.share({ title: this.teamName(), text: tr('Join {name} on JetKarir', { name: this.teamName() }), url: link }).catch(() => undefined)
        : navigator.clipboard.writeText(link).then(() => this.message.set({ ok: true, text: tr('Invite link copied.') })),
    );
  }

  private withLink(action: (link: string) => Promise<unknown>) {
    this.teamService.inviteToken(this.username()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (token) => void action(`${location.origin}/teams/invite/${token}`),
      error: (err: HttpErrorResponse) => this.message.set({ ok: false, text: err.error?.message ?? tr('Could not create the link.') }),
    });
  }
}
