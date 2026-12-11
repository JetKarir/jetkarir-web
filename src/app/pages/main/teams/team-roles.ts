import { TeamRole } from '../../../core/models/interface/team.interface';

/** Roles a member can have, as dropdown options. */
export const TEAM_ROLE_OPTIONS: { value: TeamRole; label: string }[] = [
  { value: 'MEMBER', label: 'Member' },
  { value: 'RECRUITER', label: 'Recruiter' },
  { value: 'ADMIN', label: 'Admin' },
];

export const TEAM_ROLE_LABELS: Record<TeamRole, string> = {
  ADMIN: 'Admin',
  RECRUITER: 'Recruiter',
  MEMBER: 'Member',
};
