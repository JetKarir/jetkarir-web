import { TeamSectionKey } from '../../../core/models/interface/team.interface';

/** Display name of each team profile section. */
export const TEAM_SECTION_LABELS: Record<string, string> = {
  about: 'About',
  award: 'Award',
  facility: 'Facility',
};

/** Icon and one-line description of each section (Add Section dialog). */
export const TEAM_SECTION_META: Record<string, { icon: string; description: string }> = {
  about: { icon: 'matApartmentOutline', description: 'Team story, mission, culture, and impact.' },
  award: { icon: 'matWorkspacePremiumOutline', description: 'Recognition, achievements, and company awards.' },
  facility: { icon: 'matStorefrontOutline', description: 'Office spaces, tools, benefits, and workplace amenities.' },
};

/** The sections of a new team: About and Award shown, Facility to add. */
export const DEFAULT_TEAM_SECTIONS: { key: TeamSectionKey; visible: boolean }[] = [
  { key: 'about', visible: true },
  { key: 'award', visible: true },
  { key: 'facility', visible: false },
];

/** Per section: how its dialog asks for the content. */
export const TEAM_SECTION_DIALOGS: Record<
  TeamSectionKey,
  { title: string; subtitle: string; label: string; placeholder: string; saveLabel: string }
> = {
  about: {
    title: 'Edit About Team',
    subtitle: 'Describe the team, mission, culture, and impact.',
    label: 'About team / summary',
    placeholder: 'Tell people what your team does and what it stands for',
    saveLabel: 'Save About',
  },
  award: {
    title: 'Edit Awards',
    subtitle: 'Add one team award per line.',
    label: 'Award list',
    placeholder: 'Best Workplace Indonesia · 2025',
    saveLabel: 'Save Awards',
  },
  facility: {
    title: 'Edit Facilities',
    subtitle: 'Add one facility or benefit per line.',
    label: 'Facility list',
    placeholder: 'Free lunch\nGym membership',
    saveLabel: 'Save Facilities',
  },
};
