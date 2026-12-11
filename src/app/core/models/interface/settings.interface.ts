export type ThemeMode = 'light' | 'dark' | 'system';
export type TextSize = 'small' | 'medium' | 'large';
export type TimeFormat = '24h' | '12h';
export type JobAlertFrequency = 'instant' | 'daily' | 'weekly';
/** Same values as the profile's profileVisibility (PATCH /me/profile). */
export type ProfileVisibility = 'PUBLIC' | 'LIMITED' | 'PRIVATE';

/** GET/PATCH /api/v1/me/settings */
export interface AppSettings {
  theme: ThemeMode;
  textSize: TextSize;
  reduceMotion: boolean;
  language: 'id' | 'en';
  region: string;
  timeZone: string;
  timeFormat: TimeFormat;
  highContrast: boolean;
  screenReader: boolean;
  keyboardNav: boolean;
  pushEnabled: boolean;
  pushApplications: boolean;
  pushInterviews: boolean;
  emailEnabled: boolean;
  emailDigest: boolean;
  emailProduct: boolean;
  messageAlerts: boolean;
  messageSound: boolean;
  jobAlerts: boolean;
  jobAlertFrequency: JobAlertFrequency;
  showOnlineStatus: boolean;
  showInSearch: boolean;
  personalizedJobs: boolean;
  analytics: boolean;
}

export interface SettingsResponse extends AppSettings {
  /** False until the user saves a setting for the first time. */
  saved: boolean;
}

/** GET /api/v1/me/account */
export interface Account {
  email: string;
  emailVerified: boolean;
  phone: string | null;
  hasPassword: boolean;
  providers: string[];
}

/** /api/v1/me/account/email-change: where an email change stands. */
export interface EmailChange {
  pending: boolean;
  newEmail?: string;
  /** "current": code awaited from the current address; "new": from the new one. */
  stage?: 'current' | 'new';
  sentTo?: string;
  expiresAt?: string;
  resendAvailableAt?: string;
  completed?: boolean;
  email?: string;
}

/** GET /api/v1/me/sessions */
export interface DeviceSession {
  id: string;
  device: string;
  ipAddress: string;
  createdAt: string;
  lastActiveAt: string;
  current: boolean;
}

/** GET /api/v1/me/blocked */
export interface BlockedUser {
  userId: string;
  username: string;
  fullName: string;
  blockedAt: string;
}

/** GET /api/v1/me/two-factor */
export interface TwoFactorStatus {
  enabled: boolean;
  enabledAt?: string;
  recoveryCodesLeft: number;
}

/** POST /api/v1/me/two-factor/setup */
export interface TwoFactorSetup {
  secret: string;
  otpauthUrl: string;
}
