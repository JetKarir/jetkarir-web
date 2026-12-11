import { JobListItem } from './job.interface';
export type ApplicationStatus =
  | 'APPLIED'
  | 'PROCESSING'
  | 'SCREENING'
  | 'ASSESSMENT'
  | 'INTERVIEW'
  | 'OFFERED'
  | 'HIRED'
  | 'REJECTED'
  | 'WITHDRAWN';

export interface ApplicationStage {
  id: string;
  name: string;
  status: 'PENDING' | 'STARTED' | 'COMPLETED' | 'SKIPPED';
  dueAt?: string;
  completedAt?: string;
  decision?: string;
}

export interface Application {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  companyLogoUrl?: string;
  workMode?: string;
  city?: string;
  status: ApplicationStatus;
  currentStage?: ApplicationStage;
  stages?: ApplicationStage[];
  matchScore?: number;
  /** What the hiring team wrote when they did not take the candidate. */
  rejectionMessage?: string;
  /** File names of the offering letter and of the signed copy. */
  offerLetter?: string;
  signedOffer?: string;
  offerDecision?: 'ACCEPTED' | 'DECLINED';
  source?: string;
  appliedAt: string;
  updatedAt?: string;
}

/** GET /me/applications/{id}/feedback */
export interface ApplicationFeedback {
  /** Needs Premium Pro. */
  locked: boolean;
  /** The step they reached; absent when turned down at application review. */
  stage?: string;
  matched: string[];
  missing: string[];
}

export interface ApplyRequest {
  resumeId?: string;
  sourceCode: 'MANUAL' | 'SWIPE' | 'AUTO_APPLY';
  coverLetter?: string;
  consentAiProcessing: boolean;
}

export interface AutoApply {
  /** Needs Premium Pro. */
  locked: boolean;
  enabled: boolean;
  mode: 'ASK' | 'AUTO';
  criteria: string;
  usedToday: number;
  dailyLimit: number;
  needsSkills: boolean;
  suggestions: JobListItem[];
}

export interface NotificationItem {
  /** Photo of the person it is about. */
  avatarUrl?: string;
  id: string;
  type: string;
  title: string;
  message: string;
  channel: string;
  referenceType?: string;
  referenceId?: string;
  data?: Record<string, string>;
  isRead: boolean;
  sentAt: string;
  createdAt: string;
}
