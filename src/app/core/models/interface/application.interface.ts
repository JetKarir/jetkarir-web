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
  appliedAt: string;
  updatedAt?: string;
}

export interface ApplyRequest {
  resumeId?: string;
  sourceCode: 'MANUAL' | 'SWIPE' | 'AUTO_APPLY';
  coverLetter?: string;
  consentAiProcessing: boolean;
}

export interface NotificationItem {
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
