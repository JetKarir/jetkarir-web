import { JobListItem } from '../../../core/models/interface/job.interface';
import { Post } from '../../../core/models/interface/post.interface';

/** One card of the home feed: a job or a post, either of which may be a running ad. */
export interface FeedItem {
  key: string;
  job?: JobListItem;
  post?: Post;
}

export const isAd = (item: FeedItem) => !!(item.job?.promoted || item.post?.promoted);

/** Who is behind a card, as shown beside the title and in the comments. */
export function owner({ job, post }: FeedItem) {
  if (job) {
    return { name: job.companyName ?? job.company?.name ?? '', username: job.company?.username ?? '', avatar: job.company?.logoUrl, verified: !!job.company?.verified };
  }
  const by = post!.team ?? post!.author;
  return { name: by.name, username: by.username, avatar: by.avatarUrl, verified: !!by.verified };
}

/** "IDR 15M - 25M", the short form the cards use. */
export function salary(job: JobListItem): string {
  if (!job.isSalaryVisible) return '';
  const short = (n: number) => (n >= 1e9 ? `${+(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(0)}K` : String(n));
  const values = [job.salaryMin, job.salaryMax].filter((n): n is number => !!n).map(short);
  return values.length ? `IDR ${[...new Set(values)].join(' - ')}` : '';
}
