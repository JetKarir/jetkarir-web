import { MyProfile } from '../../core/models/interface/profile.interface';
import { planCv } from './cv-merge';

const empty = { contacts: [], skills: [], experiences: [], educations: [], certifications: [], projects: [], languages: [] };
const profile = (over: object) => ({ ...empty, ...over }) as unknown as MyProfile;
const job = { companyName: 'PT ABC', position: 'Developer', startDate: '2022-01-01', endDate: '', isCurrent: true };

describe('planCv', () => {
  it('fills only empty text fields', () => {
    const plan = planCv(profile({ headline: 'Mine' }), profile({ headline: 'From CV', city: 'Bandung' }));
    expect(plan.patch).toEqual({ city: 'Bandung' });
  });

  it('appends new items and skips duplicates and incomplete ones', () => {
    const current = profile({ experiences: [{ ...job, id: 'a' }] });
    const parsed = profile({ experiences: [job, { ...job, position: 'Lead' }, { ...job, startDate: null }] });
    const plan = planCv(current, parsed);
    expect(plan.lists.experiences?.map((e) => e.position)).toEqual(['Developer', 'Lead']);
    expect(plan.lists.experiences?.[1].endDate).toBeNull();
    expect(plan.groups).toEqual([
      jasmine.objectContaining({ part: 'experiences', lines: ['Lead · PT ABC'], incomplete: 1 }),
    ]);
  });

  it('keeps existing contacts and leaves unticked parts alone', () => {
    const current = profile({ contacts: [{ type: 'email', value: 'a@b.co' }] });
    const parsed = profile({ contacts: [{ type: 'email', value: 'A@B.co' }, { type: 'phone', value: '+628123' }], skills: [{ skillId: 1, name: 'Go' }] });
    const plan = planCv(current, parsed, new Set(['contacts']));
    expect(plan.patch.contacts?.length).toBe(2);
    expect(plan.lists.skills).toBeUndefined();
  });

  it('describes each new item with title, second line and period for the review screen', () => {
    const plan = planCv(profile({}), profile({ experiences: [job], skills: [{ skillId: 1, name: 'Go' }] }));
    const rows = Object.fromEntries(plan.groups.map((g) => [g.part, g.rows]));
    expect(rows['skills']).toEqual([{ title: 'Go' }]);
    expect(rows['experiences'][0].title).toBe('Developer');
    expect(rows['experiences'][0].sub).toBe('PT ABC');
    expect(rows['experiences'][0].meta).toContain('2022');
  });
});
