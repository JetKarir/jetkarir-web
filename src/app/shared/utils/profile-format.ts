import { tr } from '../../core/i18n/i18n.service';
import { SectionPreference } from '../../core/models/interface/profile.interface';

const isEnglish = () => typeof document !== 'undefined' && document.documentElement.lang === 'en';

/** What the section pickers need of a section: profile and team sections both fit. */
export interface OrderedSection {
  key: string;
  visible: boolean;
  order?: number;
}

export interface Option {
  value: string;
  label: string;
}

/** Short month names in the current language, values '01'..'12'. */
export function monthOptions(): Option[] {
  const fmt = new Intl.DateTimeFormat(isEnglish() ? 'en-US' : 'id-ID', { month: 'short' });
  return Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1).padStart(2, '0'), label: fmt.format(new Date(2000, i, 1)) }));
}

/** Years from `to` down to `from`, newest first. */
export function yearOptions(from: number, to: number): Option[] {
  return Array.from({ length: to - from + 1 }, (_, i) => ({ value: String(to - i), label: String(to - i) }));
}

/** 1..max with padded values, for a day picker. */
export function dayOptions(max = 31): Option[] {
  return Array.from({ length: max }, (_, i) => ({ value: String(i + 1).padStart(2, '0'), label: String(i + 1) }));
}

/** 'YYYY-MM-DD' -> 'Jan 2021' / 'Mei 2021' (empty for null). */
export function formatMonth(date: string | null | undefined): string {
  if (!date) return '';
  const [year, month] = date.split('-').map(Number);
  return new Intl.DateTimeFormat(isEnglish() ? 'en-US' : 'id-ID', { month: 'short', year: 'numeric' }).format(
    new Date(year, month - 1, 1),
  );
}

/** Length of a period as '3 thn 4 bln'; an open period runs until today. */
export function formatDuration(start: string | null, end: string | null): string {
  if (!start) return '';
  const from = new Date(start);
  const to = end ? new Date(end) : new Date();
  // Inclusive of both months, so Jan 2021 - Jan 2021 is 1 month.
  const months = (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth() + 1;
  if (months < 1) return '';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years ? `${years} ${tr('thn')}` : '', rest ? `${rest} ${tr('bln')}` : ''].filter(Boolean).join(' ');
}

/** 'Jan 2021 - Sekarang · 3 thn 4 bln' */
export function formatPeriod(start: string | null, end: string | null, isCurrent: boolean): string {
  if (!start && !end) return '';
  const range = `${formatMonth(start)} - ${isCurrent ? tr('Sekarang') : formatMonth(end)}`;
  const duration = formatDuration(start, isCurrent ? null : end);
  return duration ? `${range} · ${duration}` : range;
}

export const EMPLOYMENT_TYPES: Record<string, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  CONTRACT: 'Kontrak',
  FREELANCE: 'Freelance',
  INTERNSHIP: 'Magang',
};

export const LANGUAGE_LEVELS: Record<string, string> = {
  ELEMENTARY: 'Dasar',
  LIMITED_WORKING: 'Terbatas',
  PROFESSIONAL_WORKING: 'Profesional',
  FULL_PROFESSIONAL: 'Profesional penuh',
  NATIVE: 'Bahasa ibu',
};

export const SECTION_LABELS: Record<string, string> = {
  about: 'About',
  experiences: 'Experience',
  educations: 'Education',
  skills: 'Skills',
  certifications: 'Certification',
  projects: 'Project',
  languages: 'Language',
  recommendations: 'Recommendation',
};

/** Icon and one-line description of each profile section (Add Section dialog). */
export const SECTION_META: Record<string, { icon: string; description: string }> = {
  about: { icon: 'matPersonOutline', description: 'Ringkasan profesional, tujuan karier, dan bio.' },
  experiences: { icon: 'matWorkOutline', description: 'Riwayat kerja, peran, dampak, dan pencapaian.' },
  educations: { icon: 'matSchoolOutline', description: 'Gelar, latar belakang kuliah, dan penghargaan akademik.' },
  skills: { icon: 'matPsychologyOutline', description: 'Keahlian teknis, penguasaan tools, dan soft skill.' },
  certifications: { icon: 'matWorkspacePremiumOutline', description: 'Lisensi, kredensial, dan lembaga penerbitnya.' },
  projects: { icon: 'matFolderOutline', description: 'Portofolio, proyek pribadi, atau studi kasus.' },
  languages: { icon: 'matTranslateOutline', description: 'Bahasa lisan dan tulisan beserta tingkat kefasihannya.' },
  recommendations: { icon: 'matRecordVoiceOverOutline', description: 'Rekomendasi dari rekan kerja dan atasan.' },
};

/** Show or hide one section; shown sections keep their order and a newly shown one goes last. */
export function setSectionVisible<T extends OrderedSection>(sections: T[], section: T, visible: boolean): T[] {
  const shown = sections.filter((s) => s.visible && s !== section);
  const hidden = sections.filter((s) => !s.visible && s !== section);
  const updated = { ...section, visible };
  return visible ? [...shown, updated, ...hidden] : [...shown, ...hidden, updated];
}
