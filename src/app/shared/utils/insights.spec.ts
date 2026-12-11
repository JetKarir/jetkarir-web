import { jobInsights, postInsights, teamInsights } from './insights';

const days = [
  { date: '2026-12-10', views: 4, applications: 1 },
  { date: '2026-12-11', views: 2, applications: 3 },
];

describe('insights', () => {
  it('says nothing about a team nobody applied to', () => {
    expect(teamInsights(days, [])).toEqual([]);
  });

  it('names the leading job only when there is one', () => {
    const a = (jobTitle: string, matchScore?: number) => ({ jobTitle, matchScore });
    const led = teamInsights(days, [a('A', 90), a('A', 50), a('B')]);
    expect(led.map((i) => i.params)).toEqual([{ n: 4, top: 3 }, { job: 'A', n: 2, total: 3 }, { n: 1, total: 2, min: 80 }]);
    expect(teamInsights(days, [a('A'), a('B')]).length).toBe(1);
  });

  it('leaves out the apply rate when there are fewer views than applications', () => {
    const stats = { views: 1, applied: 2, shortlisted: 1, days, suite: true };
    expect(jobInsights(stats, []).map((i) => i.params)).toEqual([{ n: 1, total: 2 }]);
    expect(jobInsights({ ...stats, views: 8 }, [])[0].params).toEqual({ p: 25, n: 2, total: 8 });
  });

  it('has nothing to say about an unseen post', () => {
    expect(postInsights({ impressions: 0, likes: 0, comments: 0, days: [], people: [], suite: true })).toEqual([]);
  });
});
