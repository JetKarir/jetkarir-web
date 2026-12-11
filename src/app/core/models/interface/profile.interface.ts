import type { ProfileVisibility } from './settings.interface';
export type ContactType = 'email' | 'phone' | 'social';

export interface Contact {
  type: ContactType;
  value: string;
  label?: string;
}

export type SectionKey =
  | 'about'
  | 'experiences'
  | 'educations'
  | 'skills'
  | 'certifications'
  | 'projects'
  | 'languages'
  | 'recommendations';

export interface SectionPreference {
  key: SectionKey;
  visible: boolean;
  order?: number;
}

export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'FREELANCE' | 'INTERNSHIP';
export type LanguageProficiency =
  | 'ELEMENTARY'
  | 'LIMITED_WORKING'
  | 'PROFESSIONAL_WORKING'
  | 'FULL_PROFESSIONAL'
  | 'NATIVE';

export interface Experience {
  id?: string | null;
  companyName: string;
  position: string;
  employmentType: EmploymentType | null;
  location: string | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  description: string | null;
}

export interface Education {
  id?: string | null;
  institution: string;
  degree: string | null;
  fieldOfStudy: string | null;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  isCurrent: boolean;
  grade: string | null;
  description: string | null;
}

export interface Certification {
  id?: string | null;
  name: string;
  issuer: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  credentialId: string | null;
  credentialUrl: string | null;
  description: string | null;
}

export interface Project {
  id?: string | null;
  title: string;
  role: string | null;
  description: string | null;
  url: string | null;
  startDate: string | null;
  endDate: string | null;
  isCurrent: boolean;
}

export interface Language {
  id?: string | null;
  name: string;
  proficiency: LanguageProficiency | null;
}

export interface Skill {
  skillId: number;
  name: string;
  customName?: string | null;
  proficiencyLevel?: string | null;
  yearsExperience?: number | null;
}

/** Data shared by the owner's profile (GET /me/profile) and a public profile. */
interface ProfileSections {
  skills: Skill[];
  experiences: Experience[];
  educations: Education[];
  languages: Language[];
  projects: Project[];
  certifications: Certification[];
  sections: SectionPreference[];
}

/** GET /me/profile */
export interface MyProfile extends ProfileSections {
  id: string;
  email: string;
  username: string | null;
  fullName: string;
  dateOfBirth: string | null;
  countryCode: string | null;
  countryName: string | null;
  headline: string | null;
  summary: string | null;
  city: string | null;
  province: string | null;
  website: string | null;
  contacts: Contact[];
  avatarUrl: string | null;
  coverUrl: string | null;
  profileVisibility: string | null;
}

/** GET /profiles/{username} */
export interface PublicProfile extends ProfileSections {
  userId: string;
  username: string;
  fullName: string;
  headline: string | null;
  summary: string | null;
  city: string | null;
  province: string | null;
  countryName: string | null;
  website: string | null;
  avatarUrl: string | null;
  coverUrl: string | null;
  contacts: Contact[];
  followersCount: number;
  followingCount: number;
  isOwner: boolean;
  isFollowing: boolean;
  followsMe: boolean;
  /** Who may see this profile; search engines get PUBLIC ones only. */
  visibility?: ProfileVisibility;
}

/** PATCH /me/profile: only the fields that are sent change; '' clears a text field. */
export interface ProfilePatch {
  username?: string;
  fullName?: string;
  headline?: string;
  summary?: string;
  dateOfBirth?: string;
  countryCode?: string;
  city?: string;
  province?: string;
  website?: string;
  contacts?: Contact[];
  /** PUBLIC, LIMITED (header only) or PRIVATE (owner only). */
  profileVisibility?: 'PUBLIC' | 'LIMITED' | 'PRIVATE';
}

export interface Country {
  id: number;
  code: string;
  name: string;
}

export interface SkillSearchResult {
  id: number;
  name: string;
  isVerified: boolean;
}

export type AiTarget = 'about' | 'experience' | 'education' | 'project' | 'certification' | 'skills';
