import { Contact } from './profile.interface';

export type TeamRole = 'ADMIN' | 'RECRUITER' | 'MEMBER';
export type MemberStatus = 'ACTIVE' | 'PENDING';
export type JoinPolicy = 'OPEN' | 'APPROVAL';
export type TeamSectionKey = 'about' | 'award' | 'facility';

export interface TeamSection {
  key: TeamSectionKey;
  visible: boolean;
  order?: number;
}

export interface Team {
  id: string;
  username: string;
  name: string;
  tagline: string | null;
  countryCode: string | null;
  countryName: string | null;
  city: string | null;
  website: string | null;
  contacts: Contact[];
  joinPolicy: JoinPolicy;
  about: string | null;
  awards: string[];
  facilities: string[];
  sections: TeamSection[];
  avatarUrl: string | null;
  coverUrl: string | null;
  memberCount: number;
  /** The viewer's role when an active member, else null. */
  myRole: TeamRole | null;
  /** PENDING while the viewer's join request waits for an admin. */
  myStatus: MemberStatus | null;
  createdAt: string;
  followerCount: number;
  /** Jobs still open. */
  hiringCount: number;
  isFollowing: boolean;
  foundedYear: number | null;
  companySizeId: number | null;
  companySize: string | null;
  culture: string[];
  tags: string[];
}

/** One row of the team lists. */
export interface TeamSummary {
  id: string;
  username: string;
  name: string;
  tagline: string | null;
  city: string | null;
  countryName: string | null;
  avatarUrl: string | null;
  myRole: TeamRole | null;
  myStatus: MemberStatus | null;
}

export interface TeamMember {
  userId: string;
  username: string | null;
  fullName: string;
  avatarUrl: string | null;
  role: TeamRole;
  status: MemberStatus;
  joinedAt: string;
}

/** Body of create (all of it) and of update (only what changed). */
export interface TeamInput {
  username?: string;
  name?: string;
  tagline?: string;
  countryCode?: string;
  city?: string;
  website?: string;
  contacts?: Contact[];
  joinPolicy?: JoinPolicy;
  about?: string;
  awards?: string[];
  facilities?: string[];
  sections?: { key: TeamSectionKey; visible: boolean }[];
  /** 0 clears the year or the size. */
  foundedYear?: number;
  companySizeId?: number;
  culture?: string[];
  tags?: string[];
}
