import { JobStats } from '../../core/models/interface/job.interface';
import { PostStats } from '../../core/models/interface/post.interface';

/** One sentence of an insight: a translation key and what goes into it. */
export interface Insight {
  key: string;
  params: Record<string, string | number>;
}

/** What counts as a strong match. */
const STRONG = 80;

type Scored = { matchScore?: number };

/** All of a team's hiring: pace, the job that draws the most, and strong matches. */
export function teamInsights(days: JobStats['days'], applicants: (Scored & { jobTitle: string })[]): Insight[] {
  if (!applicants.length) return [];
  const out = [pace(days.map((d) => d.applications), 'applications')];

  const perJob = new Map<string, number>();
  for (const a of applicants) perJob.set(a.jobTitle, (perJob.get(a.jobTitle) ?? 0) + 1);
  const [first, second] = [...perJob].sort((a, b) => b[1] - a[1]);
  // a tie has no leader
  if (second && first[1] > second[1]) {
    out.push({ key: '“{job}” draws the most: {n} of {total} applications.', params: { job: first[0], n: first[1], total: applicants.length } });
  }
  return [...out, ...strong(applicants)];
}

/** One job: how many who opened it applied, how far they got, and strong matches. */
export function jobInsights(stats: JobStats, applicants: Scored[] = []): Insight[] {
  const out: Insight[] = [];
  // views are only counted since they were recorded, so an old job can have fewer than applications
  if (stats.views > 0 && stats.applied <= stats.views) {
    out.push({ key: '{p}% of those who opened this job applied ({n} of {total}).', params: { p: percent(stats.applied, stats.views), n: stats.applied, total: stats.views } });
  }
  if (stats.applied > 0) {
    out.push({ key: '{n} of {total} applications have moved past the first stage.', params: { n: stats.shortlisted, total: stats.applied } });
  }
  // the server counts them all; a list handed in is only used when it does not
  if (stats.scored != null && stats.strong != null) {
    if (stats.scored) out.push({ key: '{n} of {total} scored applicants match at {min}% or higher.', params: { n: stats.strong, total: stats.scored, min: STRONG } });
    return out;
  }
  return [...out, ...strong(applicants)];
}

/** One post: how often being seen led to a response, the pace, and who likes it. */
export function postInsights(stats: PostStats): Insight[] {
  const out: Insight[] = [];
  const responses = stats.likes + stats.comments;
  if (stats.impressions > 0 && responses <= stats.impressions) {
    out.push({ key: '{p} likes and comments for every 100 impressions.', params: { p: percent(responses, stats.impressions) } });
  }
  const views = stats.days.map((d) => d.views);
  if (views.some((v) => v > 0)) out.push(pace(views, 'views'));

  const headlines = new Map<string, number>();
  for (const p of stats.people) if (p.headline) headlines.set(p.headline, (headlines.get(p.headline) ?? 0) + 1);
  const top = [...headlines].sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] > 1) {
    out.push({ key: '{n} of those who liked it describe themselves as “{headline}”.', params: { n: top[1], headline: top[0] } });
  }
  return out;
}

function pace(perDay: number[], what: 'applications' | 'views'): Insight {
  const total = perDay.reduce((a, b) => a + b, 0);
  const key =
    what === 'views'
      ? '{n} views in the last 7 days; the busiest day had {top}.'
      : '{n} applications in the last 7 days; the busiest day had {top}.';
  return { key, params: { n: total, top: Math.max(0, ...perDay) } };
}

function strong(applicants: Scored[]): Insight[] {
  const scored = applicants.filter((a) => a.matchScore != null);
  if (!scored.length) return [];
  const n = scored.filter((a) => a.matchScore! >= STRONG).length;
  return [{ key: '{n} of {total} scored applicants match at {min}% or higher.', params: { n, total: scored.length, min: STRONG } }];
}

function percent(part: number, whole: number) {
  return Math.round((part / whole) * 100);
}
