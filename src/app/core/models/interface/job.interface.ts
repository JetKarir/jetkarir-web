export interface MasterItem {
  id: number;
  code: string;
  name: string;
}

export interface JobCompany {
  id: string;
  username?: string;
  name: string;
  logoUrl?: string;
  verificationStatus?: string;
  verified?: boolean;
}

export interface JobListItem {
  id: string;
  title: string;
  companyName?: string;
  company?: JobCompany;
  postingType: 'COMPANY' | 'PERSONAL_HIRING';
  city?: string;
  province?: string;
  salaryMin?: number;
  salaryMax?: number;
  isSalaryVisible: boolean;
  employmentType?: string;
  workMode?: string;
  primaryCategory?: string;
  primaryField?: string;
  careerLevel?: string;
  matchScore?: number;
  publishedAt: string;
  applicationDeadline?: string;
  status: string;
  tags?: string[];
  responsibilities?: string;
  description?: string;
  requirements?: string;
  benefits?: string;
  audience?: 'PUBLIC' | 'CLOSE_FRIENDS';
  promoted?: boolean;
  hiringEnds?: string;
  bannerUrl?: string;
  isSaved?: boolean;
  hasApplied?: boolean;
  ageMin?: number;
  ageMax?: number;
  minimumExperienceYears?: number;
  maximumExperienceYears?: number;
  commentsOff?: boolean;
  comments?: number;
  /** People who shared it. */
  shares?: number;
}

/** A comment under a job or a post. */
export interface JobComment {
  id: string;
  body: string;
  createdAt: string;
  author: { userId: string; username: string; name: string; avatarUrl?: string };
  canDelete: boolean;
}

export interface JobAd {
  id: string;
  days: number;
  amount: number;
  status: 'PENDING' | 'ACTIVE' | 'CANCELLED' | 'ENDED';
  redirectUrl?: string;
  endsAt?: string;
}

/** A province or regency/city of the location master. */
export interface Region {
  code: string;
  name: string;
  /** Empty for a province itself. */
  province: string;
}

export interface JobStats {
  views: number;
  applied: number;
  shortlisted: number;
  /** Applications with a match score, and those at 80% or higher. */
  scored?: number;
  strong?: number;
  days: { date: string; views: number; applications: number }[];
  /** Whether the Enterprise Pro features are open here. */
  suite: boolean;
}

/** A skill of the job the caller has; `from` is the other skill it comes from. */
export interface SkillHit {
  skill: string;
  from?: string;
}

/** The job's skills against the caller's. */
export interface SkillMatch {
  matched: SkillHit[];
  partial: SkillHit[];
  missing: string[];
}

export interface JobDetail extends JobListItem {
  match?: SkillMatch;
  regionCode?: string;
  countryCode?: string;
  ageMin?: number;
  ageMax?: number;
  maximumExperienceYears?: number;
  recruitmentFlow: string[];
  /** Storage key of the banner, sent back when the job is saved again. */
  banner?: string;
  music?: string;
  commentsOff: boolean;
  ad?: JobAd;
  description: string;
  responsibilities?: string;
  requirements?: string;
  benefits?: string;
  minimumExperienceYears?: number;
  minimumEducationLevel?: string;
  salaryPeriod?: string;
  vacancyCount: number;
  skills?: { skillName: string; requirementLevel: string }[];
  postedByUser?: { displayName: string; headline?: string };
  canManage?: boolean;
  /** Only for managers: match score that moves an applicant to the first step by itself. */
  autoAdvanceScore?: number;
  employmentTypeId?: number;
  workModeId?: number;
  careerLevelId?: number;
  categoryId?: number;
  applicantCount?: number;
}

export interface JobSearchParams {
  q?: string;
  categoryId?: number;
  fieldIds?: number[];
  skillIds?: number[];
  careerLevelIds?: number[];
  employmentTypeIds?: number[];
  workModeIds?: number[];
  city?: string;
  province?: string;
  salaryMin?: number;
  salaryMax?: number;
  sort?: 'relevance' | 'newest' | 'salary' | 'match_score';
  hideActed?: boolean;
  /** Only what people I follow posted. */
  following?: boolean;
  page?: number;
  limit?: number;
}

export interface SavedJob {
  jobId: string;
  savedAt: string;
  job: JobListItem;
}

export interface JobCreateRequest {
  regionCode?: string;
  countryCode?: string;
  /** Left out to hire in your own name. */
  teamUsername?: string;
  title: string;
  description?: string;
  responsibilities?: string;
  requirements?: string;
  benefits?: string;
  categoryId?: number;
  careerLevelId?: number;
  employmentTypeId: number;
  workModeId: number;
  city?: string;
  province?: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryPeriod?: 'HOURLY' | 'DAILY' | 'MONTHLY' | 'YEARLY';
  isSalaryVisible?: boolean;
  minimumExperienceYears?: number;
  vacancyCount?: number;
  skills?: string[];
  applicationDeadline?: string;
  status?: 'DRAFT' | 'PUBLISHED';
  ageMin?: number;
  ageMax?: number;
  maximumExperienceYears?: number;
  hiringEnds?: string;
  recruitmentFlow?: string[];
  /** Enterprise Pro; 0 is off. */
  autoAdvanceScore?: number;
  banner?: string;
  music?: string;
  commentsOff?: boolean;
  audience?: 'PUBLIC' | 'CLOSE_FRIENDS';
}

export type ApplicantStatus = 'APPLIED' | 'PROCESSING' | 'SCREENING' | 'ASSESSMENT' | 'INTERVIEW' | 'OFFERED' | 'HIRED' | 'REJECTED';

export interface ApplicantPage {
  bucket: string;
  items: Applicant[];
  counts: Record<string, number>;
}

export interface Applicant {
  id: string;
  userId: string;
  username?: string;
  fullName: string;
  avatarUrl?: string;
  headline?: string;
  status: ApplicantStatus;
  matchScore?: number;
  coverLetter?: string;
  appliedAt: string;
  offerLetter?: string;
  signedOffer?: string;
  offerDecision?: 'ACCEPTED' | 'DECLINED';
  /** A Premium Pro candidate: listed first among equal scores. */
  priority?: boolean;
  /** Step of the recruitment flow; empty while at Applied. */
  stage?: string;
  age?: number;
  years?: number;
  skills?: string;
}

/** GET /teams/{username}/dashboard */
export interface TeamDashboard {
  /** What the Members tab shows about each active member. */
  memberFacts?: { userId: string; headline?: string; age?: number; years?: number; skills?: string }[];
  activeHiring: number;
  applied: number;
  members: number;
  days: JobStats['days'];
  applicants: (Applicant & { jobId: string; jobTitle: string })[];
  /** Whether the Enterprise Pro features are open here. */
  suite: boolean;
}

/** GET /jobs/{id}/applications/{applicationId}/match */
export interface MatchExplanation {
  /** As stored when they applied. */
  score?: number;
  /** The same sum with their skills as they are now. */
  current?: number;
  matched: string[];
  partial: SkillHit[];
  missing: string[];
  /** The AI's explanation in the asked language; absent when the rules answered. */
  detail?: string;
  source?: 'ai' | 'rules';
}

/** GET /jobs/{id}/insight: sentences the AI wrote; empty when the rules should answer. */
export interface JobInsight {
  insights: string[];
  source: 'ai' | 'rules';
}

export interface FilterCriterion {
  kind: 'age' | 'experience' | 'salary' | 'word';
  min?: number;
  max?: number;
  word?: string;
}

/** Who meets what a filter sentence asks for; nobody is left out. */
export interface CandidateFilter {
  criteria: FilterCriterion[];
  people: { userId: string; met: boolean[]; age?: number; years?: number }[];
}
