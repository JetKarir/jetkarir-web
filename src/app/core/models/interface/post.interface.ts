export interface PostImage {
  key: string;
  url: string;
}

export type Audience = 'PUBLIC' | 'CLOSE_FRIENDS';
export type PostStatus = 'DRAFT' | 'PUBLISHED';
export type ReactionKind = 'LIKE' | 'SAVE' | 'SKIP' | 'SHARE';

export interface PostAttachment {
  key: string;
  name: string;
  kind: 'VIDEO' | 'FILE';
  url?: string;
}

export interface Post {
  id: string;
  title: string;
  body: string;
  hashtags: string[];
  images: PostImage[];
  banner?: PostImage;
  attachments: PostAttachment[];
  music: string;
  buttonLabel: string;
  buttonUrl: string;
  linkLabel: string;
  linkUrl: string;
  commentsOff: boolean;
  audience: Audience;
  status: PostStatus;
  expiresAt?: string;
  publishedAt?: string;
  createdAt: string;
  author: { userId: string; username: string; name: string; avatarUrl?: string; verified?: boolean };
  /** Set when posted in a team's name. */
  team?: { username: string; name: string; avatarUrl?: string; verified?: boolean };
  mine: boolean;
  likes: number;
  comments: number;
  liked: boolean;
  saved: boolean;
  /** Shown because of a running ad. */
  promoted: boolean;
  /** People who shared it. */
  shares?: number;
}

export interface PostInput {
  title: string;
  body: string;
  hashtags: string[];
  images: string[];
  banner: string;
  attachments: PostAttachment[];
  music: string;
  teamUsername: string;
  buttonLabel: string;
  buttonUrl: string;
  linkLabel: string;
  linkUrl: string;
  commentsOff: boolean;
  audience: Audience;
  status: PostStatus;
  expiresAt?: string;
}

export interface PostComment {
  id: string;
  body: string;
  createdAt: string;
  author: { userId: string; username: string; name: string; avatarUrl?: string };
  canDelete: boolean;
}

export interface CloseFriend {
  userId: string;
  username: string;
  name: string;
  avatarUrl?: string;
  close: boolean;
}

export interface AdConfig {
  available: boolean;
  pricePerDay: number;
  maxDays: number;
}

export type AdMethod = 'QRIS' | 'VA' | 'CARD';

export interface AdInput {
  days: number;
  location: string;
  ageMin: number;
  ageMax: number;
  gender: 'ALL' | 'MEN' | 'WOMEN';
  industry: string;
  jobLevel: string;
  interests: string;
  method: AdMethod;
}

export interface Ad {
  id: string;
  postId: string;
  days: number;
  amount: number;
  status: 'PENDING' | 'ACTIVE' | 'CANCELLED' | 'ENDED';
  redirectUrl?: string;
  endsAt?: string;
}

export interface PostStats {
  impressions: number;
  likes: number;
  comments: number;
  days: { date: string; views: number; likes: number; comments: number }[];
  people: { userId: string; username: string; name: string; avatarUrl?: string; headline: string; likedAt: string }[];
  ad?: Ad;
  suite: boolean;
}
