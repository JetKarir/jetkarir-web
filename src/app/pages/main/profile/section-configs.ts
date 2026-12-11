import { Observable } from 'rxjs';
import { ProfileService } from '../../../core/services/main/profile/profile.service';
import {
  AiTarget,
  Certification,
  Education,
  Experience,
  Language,
  Project,
} from '../../../core/models/interface/profile.interface';
import {
  EMPLOYMENT_TYPES,
  LANGUAGE_LEVELS,
  formatMonth,
  formatPeriod,
} from '../../../shared/utils/profile-format';

export type Item = Record<string, string | boolean | null | undefined>;

export interface FieldDef {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'month';
  required?: boolean;
  max?: number;
  /** Two fields with half=true that follow each other share one row. */
  half?: boolean;
  options?: { value: string; label: string }[];
  /** The "Generate with AI" button is shown on this field. */
  ai?: boolean;
  placeholder?: string;
  /** Helper text under the field. */
  hint?: string;
}

/** Everything the generic list dialog needs to edit one section. */
export interface SectionConfig {
  title: string;
  /** Dialog subtitle, header icon and the texts of the add/save buttons. */
  subtitle: string;
  icon: string;
  addLabel: string;
  saveLabel: string;
  /** Key of the section list in the profile form sent to the AI. */
  listKey: string;
  aiTarget?: AiTarget;
  fields: FieldDef[];
  /** Start/end date keys with the "still ongoing" checkbox that hides the end date. */
  period?: { start: string; end: string; current: string; currentLabel: string; endRequired: boolean };
  blank: () => Item;
  titleOf: (item: Item) => string;
  subtitleOf: (item: Item) => string;
  save: (svc: ProfileService, items: Item[]) => Observable<Item[]>;
}

const cast = <T>(items: Item[]) => items as unknown as T[];
const castBack = (obs: Observable<unknown[]>) => obs as unknown as Observable<Item[]>;
const options = (map: Record<string, string>) =>
  Object.entries(map).map(([value, label]) => ({ value, label }));
const join = (...parts: (string | boolean | null | undefined)[]) =>
  parts.filter((p) => typeof p === 'string' && p).join(' · ');

export const EXPERIENCE_CONFIG: SectionConfig = {
  title: 'Experience',
  subtitle: 'Tambah atau perbarui riwayat pekerjaanmu untuk menunjukkan perjalanan kariermu.',
  icon: 'matWorkOutline',
  addLabel: 'Tambah pengalaman lain',
  saveLabel: 'Simpan pengalaman',
  listKey: 'experiences',
  aiTarget: 'experience',
  fields: [
    { key: 'position', label: 'Posisi', type: 'text', required: true, max: 150, placeholder: 'mis. Product Designer' },
    { key: 'companyName', label: 'Perusahaan', type: 'text', required: true, max: 200, placeholder: 'mis. PT Maju Bersama' },
    { key: 'employmentType', label: 'Tipe pekerjaan', type: 'select', options: options(EMPLOYMENT_TYPES), half: true },
    { key: 'location', label: 'Lokasi', type: 'text', max: 200, half: true, placeholder: 'mis. Jakarta, Indonesia' },
    { key: 'startDate', label: 'Mulai', type: 'month', required: true, half: true },
    { key: 'endDate', label: 'Selesai', type: 'month', half: true },
    { key: 'description', label: 'Deskripsi', type: 'textarea', max: 5000, ai: true, placeholder: 'Ceritakan peran, tanggung jawab, dan pencapaianmu', hint: 'mis. Tambahkan dampak terukur, kepemimpinan, proyek, dan pencapaian.' },
  ],
  period: { start: 'startDate', end: 'endDate', current: 'isCurrent', currentLabel: 'Saya masih bekerja di sini', endRequired: true },
  blank: () => ({ position: '', companyName: '', employmentType: null, location: null, startDate: null, endDate: null, isCurrent: false, description: null }),
  titleOf: (i) => (i['position'] as string) || 'Pengalaman baru',
  subtitleOf: (i) =>
    join(i['companyName'], i['employmentType'] ? EMPLOYMENT_TYPES[i['employmentType'] as string] : '') ||
    formatPeriod(i['startDate'] as string, i['endDate'] as string, !!i['isCurrent']),
  save: (svc, items) => castBack(svc.saveExperiences(cast<Experience>(items))),
};

export const EDUCATION_CONFIG: SectionConfig = {
  title: 'Education',
  subtitle: 'Tambah atau perbarui latar belakang akademik, gelar, dan pencapaianmu untuk menonjolkan fondasimu.',
  icon: 'matSchoolOutline',
  addLabel: 'Tambah pendidikan lain',
  saveLabel: 'Simpan pendidikan',
  listKey: 'educations',
  aiTarget: 'education',
  fields: [
    { key: 'institution', label: 'Institusi', type: 'text', required: true, max: 200, placeholder: 'mis. Universitas Indonesia' },
    { key: 'degree', label: 'Gelar', type: 'text', max: 100, half: true, placeholder: 'mis. Sarjana (S1)' },
    { key: 'fieldOfStudy', label: 'Bidang studi', type: 'text', max: 150, half: true, placeholder: 'mis. Teknik Informatika' },
    { key: 'location', label: 'Lokasi', type: 'text', max: 200, half: true, placeholder: 'mis. Jakarta, Indonesia' },
    { key: 'grade', label: 'Nilai / IPK', type: 'text', max: 30, half: true, placeholder: 'mis. 3,75' },
    { key: 'startDate', label: 'Mulai', type: 'month', half: true },
    { key: 'endDate', label: 'Selesai', type: 'month', half: true },
    { key: 'description', label: 'Aktivitas, organisasi, dan pencapaian', type: 'textarea', max: 5000, ai: true, hint: 'mis. Tambahkan dampak terukur, kepemimpinan, proyek, dan pencapaian.' },
  ],
  period: { start: 'startDate', end: 'endDate', current: 'isCurrent', currentLabel: 'Saya masih menempuh pendidikan di sini', endRequired: false },
  blank: () => ({ institution: '', degree: null, fieldOfStudy: null, location: null, grade: null, startDate: null, endDate: null, isCurrent: false, description: null }),
  titleOf: (i) => (i['institution'] as string) || 'Pendidikan baru',
  subtitleOf: (i) => join(i['degree'], i['fieldOfStudy']),
  save: (svc, items) => castBack(svc.saveEducations(cast<Education>(items))),
};

export const CERTIFICATION_CONFIG: SectionConfig = {
  title: 'Certification',
  subtitle: 'Tambah atau perbarui sertifikasi untuk menunjukkan keahlian yang sudah tervalidasi.',
  icon: 'matWorkspacePremiumOutline',
  addLabel: 'Tambah sertifikasi lain',
  saveLabel: 'Simpan sertifikasi',
  listKey: 'certifications',
  aiTarget: 'certification',
  fields: [
    { key: 'name', label: 'Nama sertifikasi', type: 'text', required: true, max: 200, placeholder: 'mis. AWS Certified Developer' },
    { key: 'issuer', label: 'Penerbit', type: 'text', max: 200, placeholder: 'mis. Google, AWS' },
    { key: 'issueDate', label: 'Tanggal terbit', type: 'month', half: true },
    { key: 'expiryDate', label: 'Tanggal kedaluwarsa', type: 'month', half: true },
    { key: 'credentialId', label: 'ID kredensial', type: 'text', max: 100, half: true, placeholder: 'mis. ABC-123456' },
    { key: 'credentialUrl', label: 'URL kredensial', type: 'text', max: 500, half: true, placeholder: 'https://…' },
    { key: 'description', label: 'Deskripsi', type: 'textarea', max: 5000, ai: true, placeholder: 'Ceritakan peran, tanggung jawab, dan pencapaianmu', hint: 'mis. Tambahkan dampak terukur, kepemimpinan, proyek, dan pencapaian.' },
  ],
  blank: () => ({ name: '', issuer: null, issueDate: null, expiryDate: null, credentialId: null, credentialUrl: null, description: null }),
  titleOf: (i) => (i['name'] as string) || 'Sertifikasi baru',
  subtitleOf: (i) => join(i['issuer'], i['issueDate'] ? formatMonth(i['issueDate'] as string) : ''),
  save: (svc, items) => castBack(svc.saveCertifications(cast<Certification>(items))),
};

export const PROJECT_CONFIG: SectionConfig = {
  title: 'Project',
  subtitle: 'Tambah atau perbarui proyek untuk memamerkan hasil karyamu.',
  icon: 'matFolderOutline',
  addLabel: 'Tambah proyek lain',
  saveLabel: 'Simpan proyek',
  listKey: 'projects',
  aiTarget: 'project',
  fields: [
    { key: 'title', label: 'Nama proyek', type: 'text', required: true, max: 200, placeholder: 'mis. Aplikasi Manajemen Tugas' },
    { key: 'role', label: 'Peran', type: 'text', max: 150, half: true, placeholder: 'mis. Frontend Developer' },
    { key: 'url', label: 'URL proyek', type: 'text', max: 500, half: true, placeholder: 'https://…' },
    { key: 'startDate', label: 'Mulai', type: 'month', half: true },
    { key: 'endDate', label: 'Selesai', type: 'month', half: true },
    { key: 'description', label: 'Deskripsi', type: 'textarea', max: 5000, ai: true, placeholder: 'Ceritakan peran, tanggung jawab, dan pencapaianmu', hint: 'mis. Tambahkan dampak terukur, kepemimpinan, proyek, dan pencapaian.' },
  ],
  period: { start: 'startDate', end: 'endDate', current: 'isCurrent', currentLabel: 'Proyek ini masih berjalan', endRequired: false },
  blank: () => ({ title: '', role: null, url: null, startDate: null, endDate: null, isCurrent: false, description: null }),
  titleOf: (i) => (i['title'] as string) || 'Proyek baru',
  subtitleOf: (i) => join(i['role']),
  save: (svc, items) => castBack(svc.saveProjects(cast<Project>(items))),
};

export const LANGUAGE_CONFIG: SectionConfig = {
  title: 'Language',
  subtitle: 'Tambah atau perbarui bahasa yang kamu kuasai.',
  icon: 'matTranslateOutline',
  addLabel: 'Tambah bahasa lain',
  saveLabel: 'Simpan bahasa',
  listKey: 'languages',
  fields: [
    { key: 'name', label: 'Bahasa', type: 'text', required: true, max: 100, half: true, placeholder: 'mis. Inggris' },
    { key: 'proficiency', label: 'Tingkat kemampuan', type: 'select', options: options(LANGUAGE_LEVELS), half: true },
  ],
  blank: () => ({ name: '', proficiency: null }),
  titleOf: (i) => (i['name'] as string) || 'Bahasa baru',
  subtitleOf: (i) => (i['proficiency'] ? LANGUAGE_LEVELS[i['proficiency'] as string] : ''),
  save: (svc, items) => castBack(svc.saveLanguages(cast<Language>(items))),
};
