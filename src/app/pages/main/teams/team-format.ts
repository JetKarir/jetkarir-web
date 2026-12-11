import { TeamSummary } from '../../../core/models/interface/team.interface';

/** "Teknologi · Jakarta": the tagline and the city, whichever the team has. */
export function teamSubtitle(team: Pick<TeamSummary, 'tagline' | 'city'>): string {
  return [team.tagline, team.city].filter(Boolean).join(' · ');
}
