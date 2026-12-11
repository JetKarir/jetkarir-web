import { PublicProfile } from '../../core/models/interface/profile.interface';
import { buildResume, latin } from './resume';

const profile = {
  fullName: 'Rafi Ananda',
  headline: 'Product Designer',
  summary: '',
  city: 'Jakarta',
  countryName: 'Indonesia',
  website: null,
  contacts: [{ type: 'phone', value: '+62 812' }],
  skills: [{ skillId: 1, name: 'Figma', customName: null }],
  experiences: [{ position: 'Designer', companyName: 'Acme', location: null, startDate: '2021-03-01', endDate: null, isCurrent: true, description: null }],
  educations: [],
  certifications: [],
  projects: [],
  languages: [],
} as unknown as PublicProfile;

describe('resume', () => {
  it('leaves empty sections out and falls back to the account email', () => {
    const cv = buildResume(profile, 'rafi@example.com');
    expect(cv.sections.map((s) => s.title)).toEqual(['Professional Experience', 'Core Skills']);
    expect(cv.sections[0].entries[0].period).toBe('Mar 2021 - Present');
    expect(cv.contact).toEqual(['Jakarta, Indonesia', 'rafi@example.com', '+62 812']);
  });

  it('keeps only what the PDF font can print', () => {
    expect(latin('“Lead” – café • 🚀')).toBe('"Lead" - café - ');
  });
});
