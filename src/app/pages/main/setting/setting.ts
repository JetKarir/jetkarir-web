import { Skeleton } from '../../../shared/reusables/skeleton/skeleton';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matAccessibilityOutline, matNotificationsOutline, matNotificationsActiveOutline, matWorkOutline, matBugReportOutline, matCallOutline, matChatOutline, matCheckOutline, matChevronRightOutline, matScheduleOutline, matDarkModeOutline, matDatabaseOutline, matVisibilityOutline, matPublicOutline, matHeadsetMicOutline, matInfoOutline, matKeyboardOutline, matComputerOutline, matTranslateOutline, matLockOutline, matMailOutline, matBrushOutline, matPersonOutline, matPersonOffOutline, matHelpOutline, matSearchOutline, matSettingsOutline, matVerifiedUserOutline, matShieldLockOutline, matTextFieldsOutline, matFormatSizeOutline } from '@ng-icons/material-symbols/outline';
import { MessageService } from 'primeng/api';
import { TPipe } from '../../../core/i18n/t.pipe';
import { I18nService, LANGUAGES, Lang, tr } from '../../../core/i18n/i18n.service';
import { AuthService } from '../../../core/services/auth/login/login-service';
import { ForgotPasswordService } from '../../../core/services/auth/forgot-password/forgot-password-service';
import { AppSettings, BlockedUser, DeviceSession, Account, EmailChange, ProfileVisibility, TextSize, ThemeMode, TwoFactorSetup, TwoFactorStatus } from '../../../core/models/interface/settings.interface';
import { SettingsService } from '../../../core/services/main/settings/settings.service';
import { AccountService } from '../../../core/services/main/settings/account.service';
import { ProfileService } from '../../../core/services/main/profile/profile.service';
import { Modal } from '../../../shared/reusables/modal/modal';

type BoolKey = {
  [K in keyof AppSettings]: AppSettings[K] extends boolean ? K : never;
}[keyof AppSettings];

interface SettingItem {
  id: string;
  icon: string;
  title: string;
  /** Static description; `sub()` overrides it where the value is dynamic. */
  desc: string;
  danger?: boolean;
}

interface SettingCategory {
  id: string;
  label: string;
  icon: string;
  items: SettingItem[];
}

interface ToggleDef {
  key: BoolKey;
  label: string;
  desc: string;
}

const CATEGORIES: SettingCategory[] = [
  {
    id: 'account',
    label: 'Account',
    icon: 'matPersonOutline',
    items: [
      { id: 'email', icon: 'matMailOutline', title: 'Email Address', desc: '' },
      { id: 'phone', icon: 'matCallOutline', title: 'Phone Number', desc: '' },
      { id: 'password', icon: 'matLockOutline', title: 'Password Management', desc: 'Change your password' },
      { id: 'deactivate', icon: 'matPersonOffOutline', title: 'Account Deactivation', desc: 'Temporarily disable or delete your account', danger: true },
    ],
  },
  {
    id: 'privacy',
    label: 'Privacy & Security',
    icon: 'matVerifiedUserOutline',
    items: [
      { id: 'profile-privacy', icon: 'matVisibilityOutline', title: 'Profile privacy', desc: 'Control who can view your profile' },
      { id: 'login-activity', icon: 'matComputerOutline', title: 'Login activity', desc: 'Review devices signed into your account' },
      { id: 'two-step', icon: 'matShieldLockOutline', title: 'Two-step verification', desc: 'Add an extra layer of security' },
      { id: 'blocked', icon: 'matPersonOffOutline', title: 'Blocked accounts', desc: 'Manage people you have blocked' },
      { id: 'data', icon: 'matDatabaseOutline', title: 'Data and permissions', desc: 'Control how your information is used' },
    ],
  },
  {
    id: 'notifications',
    label: 'Notifications',
    icon: 'matNotificationsOutline',
    items: [
      { id: 'push', icon: 'matNotificationsActiveOutline', title: 'Push notifications', desc: 'Choose alerts shown on your devices' },
      { id: 'email-notif', icon: 'matMailOutline', title: 'Email notifications', desc: 'Control updates sent to your inbox' },
      { id: 'messages', icon: 'matChatOutline', title: 'Messages', desc: 'Choose when chat alerts appear' },
      { id: 'job-alerts', icon: 'matWorkOutline', title: 'Job alerts', desc: 'Manage recommendations and job updates' },
    ],
  },
  {
    id: 'appearance',
    label: 'Appearance',
    icon: 'matBrushOutline',
    items: [
      { id: 'theme', icon: 'matDarkModeOutline', title: 'Theme', desc: 'Choose light, dark, or system appearance' },
      { id: 'text-size', icon: 'matFormatSizeOutline', title: 'Text size', desc: 'Adjust the size of text throughout the app' },
      { id: 'motion', icon: 'matTextFieldsOutline', title: 'Reduce motion', desc: 'Limit interface animations and effects' },
    ],
  },
  {
    id: 'language',
    label: 'Language & Region',
    icon: 'matPublicOutline',
    items: [
      { id: 'app-language', icon: 'matTranslateOutline', title: 'App language', desc: '' },
      { id: 'region', icon: 'matPublicOutline', title: 'Region', desc: '' },
      { id: 'datetime', icon: 'matScheduleOutline', title: 'Date and time', desc: 'Use your local format and time zone' },
    ],
  },
  {
    id: 'accessibility',
    label: 'Accessibility',
    icon: 'matAccessibilityOutline',
    items: [
      { id: 'screen-reader', icon: 'matAccessibilityOutline', title: 'Screen reader support', desc: 'Improve labels and navigation assistance' },
      { id: 'contrast', icon: 'matDarkModeOutline', title: 'High contrast', desc: 'Increase contrast between interface elements' },
      { id: 'keyboard', icon: 'matKeyboardOutline', title: 'Keyboard navigation', desc: 'Manage focus and keyboard shortcuts' },
    ],
  },
  {
    id: 'help',
    label: 'Help & Support',
    icon: 'matHelpOutline',
    items: [
      { id: 'help-center', icon: 'matHelpOutline', title: 'Help center', desc: 'Find answers to common questions' },
      { id: 'report', icon: 'matBugReportOutline', title: 'Report a problem', desc: 'Tell us when something is not working' },
      { id: 'contact', icon: 'matHeadsetMicOutline', title: 'Contact support', desc: 'Get help from the JetKarir support team' },
      { id: 'about', icon: 'matInfoOutline', title: 'About JetKarir', desc: 'App information and legal documents' },
    ],
  },
];

const TOGGLES: Record<string, ToggleDef[]> = {
  'profile-privacy-extra': [
    { key: 'showOnlineStatus', label: 'Show online status', desc: 'Let people see when you are active' },
    { key: 'showInSearch', label: 'Appear in search', desc: 'Allow recruiters to find you by name and skills' },
  ],
  data: [
    { key: 'personalizedJobs', label: 'Personalized recommendations', desc: 'Use your profile and activity to suggest jobs and people' },
    { key: 'analytics', label: 'Usage analytics', desc: 'Share anonymous usage data to help us improve JetKarir' },
  ],
  push: [
    { key: 'pushEnabled', label: 'Push notifications', desc: 'Allow alerts on this device' },
    { key: 'pushApplications', label: 'Application updates', desc: 'Status changes on jobs you applied to' },
    { key: 'pushInterviews', label: 'Interview invitations', desc: 'Invitations and schedule changes' },
  ],
  'email-notif': [
    { key: 'emailEnabled', label: 'Email notifications', desc: 'Receive important updates by email' },
    { key: 'emailDigest', label: 'Weekly digest', desc: 'A weekly summary of activity and opportunities' },
    { key: 'emailProduct', label: 'Product news and tips', desc: 'Occasional news about new JetKarir features' },
  ],
  messages: [
    { key: 'messageAlerts', label: 'New message alerts', desc: 'Show an alert when someone sends you a message' },
    { key: 'messageSound', label: 'Message sound', desc: 'Play a sound for incoming messages' },
  ],
  'job-alerts': [{ key: 'jobAlerts', label: 'Job recommendations', desc: 'Get alerts for jobs that match your profile' }],
  motion: [{ key: 'reduceMotion', label: 'Reduce motion', desc: 'Turn off animations and transitions across the app' }],
  contrast: [{ key: 'highContrast', label: 'High contrast', desc: 'Stronger borders and text colors for better legibility' }],
  'screen-reader': [{ key: 'screenReader', label: 'Screen reader support', desc: 'Show extra labels and a skip-to-content link' }],
  keyboard: [{ key: 'keyboardNav', label: 'Always show focus outlines', desc: 'Make the focused element clearly visible when using the keyboard' }],
};

const REGIONS: { code: string; name: string }[] = [
  { code: 'ID', name: 'Indonesia' },
  { code: 'MY', name: 'Malaysia' },
  { code: 'SG', name: 'Singapore' },
  { code: 'TH', name: 'Thailand' },
  { code: 'PH', name: 'Philippines' },
  { code: 'VN', name: 'Vietnam' },
  { code: 'AU', name: 'Australia' },
  { code: 'US', name: 'United States' },
  { code: 'GB', name: 'United Kingdom' },
];

const TIME_ZONES = [
  'Asia/Jakarta',
  'Asia/Makassar',
  'Asia/Jayapura',
  'Asia/Singapore',
  'Asia/Kuala_Lumpur',
  'Asia/Bangkok',
  'Australia/Sydney',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'UTC',
];

@Component({
  selector: 'app-setting',
  imports: [Skeleton, TPipe, NgIcon, Modal, RouterLink, NgTemplateOutlet, DatePipe],
  providers: [
    provideIcons({ matAccessibilityOutline, matNotificationsOutline, matNotificationsActiveOutline, matWorkOutline, matBugReportOutline, matCallOutline, matChatOutline, matCheckOutline, matChevronRightOutline, matScheduleOutline, matDarkModeOutline, matDatabaseOutline, matVisibilityOutline, matPublicOutline, matHeadsetMicOutline, matInfoOutline, matKeyboardOutline, matComputerOutline, matTranslateOutline, matLockOutline, matMailOutline, matBrushOutline, matPersonOutline, matPersonOffOutline, matHelpOutline, matSearchOutline, matSettingsOutline, matVerifiedUserOutline, matShieldLockOutline, matTextFieldsOutline, matFormatSizeOutline }),
  ],
  templateUrl: './setting.html',
  styleUrl: './setting.scss',
})
export class SettingPage implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private auth = inject(AuthService);
  private forgot = inject(ForgotPasswordService);
  private accountApi = inject(AccountService);
  private profileApi = inject(ProfileService);
  private messages = inject(MessageService);
  private i18n = inject(I18nService);
  readonly store = inject(SettingsService);

  readonly toggles = TOGGLES;
  readonly languages = LANGUAGES;
  readonly regions = REGIONS;
  readonly timeZones = TIME_ZONES;
  readonly supportEmail = 'support@jetkarir.com';

  readonly themes: { value: ThemeMode; label: string; desc: string }[] = [
    { value: 'light', label: 'Light', desc: 'Bright surfaces, the JetKarir default' },
    { value: 'dark', label: 'Dark', desc: 'Easier on the eyes in low light' },
    { value: 'system', label: 'System', desc: 'Match your device setting' },
  ];
  readonly textSizes: { value: TextSize; label: string }[] = [
    { value: 'small', label: 'Small' },
    { value: 'medium', label: 'Medium' },
    { value: 'large', label: 'Large' },
  ];
  readonly visibilities: { value: ProfileVisibility; label: string; desc: string }[] = [
    { value: 'PUBLIC', label: 'Public', desc: 'Anyone on JetKarir can view your profile' },
    { value: 'LIMITED', label: 'Limited', desc: 'Others only see your name, headline and location' },
    { value: 'PRIVATE', label: 'Only me', desc: 'Your profile is hidden from everyone else' },
  ];
  readonly frequencies: { value: AppSettings['jobAlertFrequency']; label: string }[] = [
    { value: 'instant', label: 'Instantly' },
    { value: 'daily', label: 'Daily' },
    { value: 'weekly', label: 'Weekly' },
  ];
  readonly shortcuts = [
    { keys: 'Tab / Shift + Tab', desc: 'Move to the next / previous element' },
    { keys: 'Enter / Space', desc: 'Activate the focused button or link' },
    { keys: 'Esc', desc: 'Close a dialog' },
  ];

  currentLang = this.i18n.lang;
  user = this.auth.currentUser;
  s = this.store.settings;

  /** Current category from the URL (/setting/:category); unknown values fall back to account. */
  private param = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  categoryId = computed(() => {
    const id = this.param().get('category');
    return CATEGORIES.some((c) => c.id === id) ? id! : 'account';
  });
  category = computed(() => CATEGORIES.find((c) => c.id === this.categoryId())!);

  query = signal('');
  /** Categories (and the items inside them) that match the search box. */
  filteredCategories = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return CATEGORIES;
    const hit = (text: string) => tr(text).toLowerCase().includes(q) || text.toLowerCase().includes(q);
    return CATEGORIES.filter((c) => hit(c.label) || c.items.some((i) => hit(i.title) || hit(i.desc)));
  });

  items = computed(() => this.category().items);

  openId = signal<string | null>(null);
  openItem = computed(() => {
    const id = this.openId();
    return id ? (CATEGORIES.flatMap((c) => c.items).find((i) => i.id === id) ?? null) : null;
  });

  account = signal<Account | null>(null);
  visibility = signal<ProfileVisibility>('PUBLIC');
  sessions = signal<DeviceSession[]>([]);
  blocked = signal<BlockedUser[]>([]);
  listLoading = signal(false);
  twoFactor = signal<TwoFactorStatus | null>(null);
  twoFactorSetup = signal<TwoFactorSetup | null>(null);
  recoveryCodes = signal<string[] | null>(null);
  twoFactorCode = signal('');

  busy = signal(false);
  formError = signal('');

  // form fields (one dialog is open at a time)
  emailDraft = signal('');
  emailCode = signal('');
  /** A pending email change, if any (restored when the dialog opens). */
  emailChange = signal<EmailChange | null>(null);
  phoneDraft = signal('');
  currentPassword = signal('');
  newPassword = signal('');
  confirmPassword = signal('');
  deleteWord = signal('');
  blockDraft = signal('');
  resetSent = signal(false);
  reportText = signal('');
  now = signal(new Date());

  ngOnInit() {
    this.loadAccount();
    this.loadTwoFactor();
  }

  private loadTwoFactor() {
    this.accountApi.twoFactorStatus().subscribe({ next: (t) => this.twoFactor.set(t), error: () => undefined });
  }

  private loadAccount() {
    this.accountApi.getAccount().subscribe({ next: (a) => this.account.set(a), error: () => undefined });
  }

  /** Dynamic row descriptions; everything else uses the static text of the item. */
  sub(item: SettingItem): string {
    switch (item.id) {
      case 'email':
        return this.account()?.email ?? this.user()?.email ?? '—';
      case 'phone':
        return this.account()?.phone ? this.maskPhone(this.account()!.phone!) : tr('Not set');
      case 'app-language':
        return LANGUAGES.find((l) => l.code === this.i18n.lang())?.name ?? '';
      case 'region':
        return REGIONS.find((r) => r.code === this.s().region)?.name ?? '';
      case 'theme':
        return tr(this.themes.find((t) => t.value === this.s().theme)!.label);
      case 'text-size':
        return tr(this.textSizes.find((t) => t.value === this.s().textSize)!.label);
      case 'two-step':
        return this.twoFactor() ? tr(this.twoFactor()!.enabled ? 'On' : 'Off') : tr(item.desc);
      case 'password':
        return this.account() && !this.account()!.hasPassword ? tr('Set a password for your account') : tr(item.desc);
      case 'datetime':
        return `${this.s().timeZone} · ${this.s().timeFormat === '24h' ? '24' : '12'}h`;
      default:
        return tr(item.desc);
    }
  }

  selectCategory(id: string) {
    this.router.navigate(['/setting', id]);
  }

  open(id: string) {
    if (id === 'help-center') {
      this.router.navigate(['/help']);
      return;
    }
    this.formError.set('');
    this.busy.set(false);
    this.currentPassword.set('');
    this.newPassword.set('');
    this.confirmPassword.set('');
    this.deleteWord.set('');
    this.resetSent.set(false);
    switch (id) {
      case 'email':
        this.emailDraft.set('');
        this.emailCode.set('');
        this.emailChange.set(null);
        this.accountApi.emailChangeStatus().subscribe({
          next: (c) => this.emailChange.set(c.pending ? c : null),
          error: () => undefined,
        });
        break;
      case 'phone':
        this.phoneDraft.set(this.account()?.phone ?? '');
        break;
      case 'datetime':
        this.now.set(new Date());
        break;
      case 'report':
        this.reportText.set('');
        break;
      case 'login-activity':
        this.loadSessions();
        break;
      case 'two-step':
        this.twoFactorSetup.set(null);
        this.recoveryCodes.set(null);
        this.twoFactorCode.set('');
        this.loadTwoFactor();
        break;
      case 'blocked':
        this.blockDraft.set('');
        this.loadBlocked();
        break;
      case 'profile-privacy':
        this.profileApi.getMine().subscribe({
          next: (p) => this.visibility.set((p.profileVisibility as ProfileVisibility) ?? 'PUBLIC'),
          error: () => undefined,
        });
        break;
    }
    this.openId.set(id);
  }

  close() {
    this.openId.set(null);
  }

  flag(key: BoolKey): boolean {
    return this.s()[key];
  }

  setFlag(key: BoolKey, value: boolean) {
    this.store.update(key, value);
  }

  setLang(code: Lang) {
    this.i18n.setLang(code);
  }

  /** Runs a save: shows the busy state, and the server's message when it fails. */
  private run<T>(request: import('rxjs').Observable<T>, done: (result: T) => void) {
    this.busy.set(true);
    this.formError.set('');
    request.subscribe({
      next: (result) => {
        this.busy.set(false);
        done(result);
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.formError.set(err.error?.message ?? tr('Something went wrong. Please try again.'));
      },
    });
  }

  /** The password field is only needed when the account has a password. */
  needsPassword = computed(() => this.account()?.hasPassword ?? true);

  // ── Account ──
  /** Step 1: asks for a code to the current email. */
  saveEmail() {
    const email = this.emailDraft().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.formError.set(tr('Enter a valid email address.'));
      return;
    }
    this.run(this.accountApi.requestEmailChange(email, this.currentPassword()), (c) => {
      this.emailCode.set('');
      this.emailChange.set(c);
    });
  }

  /** Steps 2 and 3: checks the code; the change finishes after the new email's code. */
  verifyEmailCode() {
    const code = this.emailCode().trim();
    if (!/^\d{6}$/.test(code)) {
      this.formError.set(tr('Enter the 6-digit code.'));
      return;
    }
    this.run(this.accountApi.verifyEmailChange(code), (c) => {
      this.emailCode.set('');
      if (c.completed) {
        this.accountApi.getAccount().subscribe({ next: (a) => this.account.set(a), error: () => undefined });
        this.auth.getMe().subscribe({ error: () => undefined });
        this.toast(tr('Email updated.'));
        this.close();
      } else {
        this.emailChange.set(c);
      }
    });
  }

  resendEmailCode() {
    this.run(this.accountApi.resendEmailChange(), (c) => {
      this.emailChange.set(c);
      this.toast(tr('A new code was sent.'));
    });
  }

  cancelEmailChange() {
    this.run(this.accountApi.cancelEmailChange(), () => {
      this.emailChange.set(null);
      this.emailCode.set('');
    });
  }

  savePhone() {
    const value = this.phoneDraft().trim();
    this.run(this.accountApi.updatePhone(value || null), (a) => {
      this.account.set(a);
      this.toast(value ? tr('Phone number saved.') : tr('Phone number removed.'));
      this.close();
    });
  }

  savePassword() {
    if (this.newPassword().length < 8) {
      this.formError.set(tr('The new password must be at least 8 characters.'));
      return;
    }
    if (this.newPassword() !== this.confirmPassword()) {
      this.formError.set(tr('The passwords do not match.'));
      return;
    }
    this.run(this.accountApi.changePassword(this.currentPassword(), this.newPassword()), () => {
      this.loadAccount();
      this.toast(tr('Password updated. Other devices were signed out.'));
      this.close();
    });
  }

  sendResetLink() {
    const email = this.account()?.email ?? this.user()?.email;
    if (!email) return;
    this.run(this.forgot.forgotPassword(email), () => this.resetSent.set(true));
  }

  deactivate() {
    this.run(this.accountApi.deactivate(this.currentPassword()), () => this.endSession());
  }

  deleteAccount() {
    this.run(this.accountApi.deleteAccount(this.currentPassword(), this.deleteWord().trim()), () => this.endSession());
  }

  private endSession() {
    this.close();
    this.auth.logout('/');
  }

  // ── Privacy & security ──
  setVisibility(value: ProfileVisibility) {
    const before = this.visibility();
    this.visibility.set(value);
    this.profileApi.patch({ profileVisibility: value }).subscribe({
      error: (err: HttpErrorResponse) => {
        this.visibility.set(before);
        this.formError.set(err.error?.message ?? tr('Something went wrong. Please try again.'));
      },
    });
  }

  private loadSessions() {
    this.listLoading.set(true);
    this.accountApi.listSessions().subscribe({
      next: (list) => {
        this.sessions.set(list);
        this.listLoading.set(false);
      },
      error: () => this.listLoading.set(false),
    });
  }

  signOutSession(id: string) {
    this.run(this.accountApi.revokeSession(id), () => this.sessions.update((l) => l.filter((x) => x.id !== id)));
  }

  signOutOthers() {
    this.run(this.accountApi.revokeOtherSessions(), () => {
      this.sessions.update((l) => l.filter((x) => x.current));
      this.toast(tr('Other devices were signed out.'));
    });
  }

  signOutThisDevice() {
    this.endSession();
  }

  private loadBlocked() {
    this.listLoading.set(true);
    this.accountApi.listBlocked().subscribe({
      next: (list) => {
        this.blocked.set(list);
        this.listLoading.set(false);
      },
      error: () => this.listLoading.set(false),
    });
  }

  blockUser() {
    const username = this.blockDraft().trim();
    if (!username) return;
    this.run(this.accountApi.block(username), (u) => {
      this.blocked.update((l) => [u, ...l.filter((x) => x.userId !== u.userId)]);
      this.blockDraft.set('');
    });
  }

  unblock(userId: string) {
    this.run(this.accountApi.unblock(userId), () => this.blocked.update((l) => l.filter((x) => x.userId !== userId)));
  }

  // ── Two-step verification ──
  startTwoFactor() {
    this.run(this.accountApi.twoFactorSetup(), (setup) => this.twoFactorSetup.set(setup));
  }

  enableTwoFactor() {
    this.run(this.accountApi.twoFactorEnable(this.twoFactorCode().trim()), (codes) => {
      this.recoveryCodes.set(codes);
      this.twoFactorSetup.set(null);
      this.twoFactorCode.set('');
      this.currentPassword.set('');
      this.loadTwoFactor();
    });
  }

  disableTwoFactor() {
    this.run(this.accountApi.twoFactorDisable(this.currentPassword(), this.twoFactorCode().trim()), () => {
      this.twoFactorCode.set('');
      this.currentPassword.set('');
      this.loadTwoFactor();
      this.toast(tr('Two-step verification is off.'));
    });
  }

  /** The key in groups of four, easier to type into an authenticator app. */
  groupedSecret(secret: string): string {
    return secret.replace(/(.{4})/g, '$1 ').trim();
  }

  copy(text: string) {
    navigator.clipboard?.writeText(text).then(() => this.toast(tr('Copied.')), () => undefined);
  }

  // ── Help ──
  sendReport() {
    const body = this.reportText().trim();
    if (!body) return;
    const subject = encodeURIComponent('JetKarir problem report');
    const text = encodeURIComponent(`${body}\n\n---\n${navigator.userAgent}`);
    window.open(`mailto:${this.supportEmail}?subject=${subject}&body=${text}`, '_self');
    this.close();
  }

  resetAll() {
    this.store.reset();
    this.toast(tr('Preferences restored to default.'));
  }

  formatNow(): string {
    const { timeZone, timeFormat } = this.s();
    try {
      return new Intl.DateTimeFormat(this.i18n.lang() === 'id' ? 'id-ID' : 'en-GB', {
        dateStyle: 'full',
        timeStyle: 'medium',
        hour12: timeFormat === '12h',
        timeZone,
      }).format(this.now());
    } catch {
      return this.now().toLocaleString();
    }
  }

  private toast(detail: string, severity: 'success' | 'error' = 'success') {
    this.messages.add({ severity, detail, life: 3000 });
  }

  private maskPhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    return digits.length <= 4 ? phone : `${phone.slice(0, phone.length - 4).replace(/[0-9]/g, '*')}${phone.slice(-4)}`;
  }
}
