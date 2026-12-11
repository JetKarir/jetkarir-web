import { PublicProfile } from '../../core/models/interface/profile.interface';

/** One block of a CV section: a heading line, a line under it, dates on the right and free text. */
export interface ResumeEntry {
  title: string;
  subtitle: string;
  period: string;
  details: string;
}

export interface ResumeSection {
  title: string;
  /** Running text (summary, skills); empty when the section has entries. */
  text: string;
  entries: ResumeEntry[];
}

export interface Resume {
  name: string;
  headline: string;
  contact: string[];
  sections: ResumeSection[];
}

const LEVELS: Record<string, string> = {
  ELEMENTARY: 'Elementary',
  LIMITED_WORKING: 'Limited working',
  PROFESSIONAL_WORKING: 'Professional working',
  FULL_PROFESSIONAL: 'Full professional',
  NATIVE: 'Native',
};

// The CV is written in English, whatever the language of the screen.
function month(date: string | null): string {
  if (!date) return '';
  const [year, m] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(new Date(year, m - 1, 1));
}

function period(start: string | null, end: string | null, current: boolean): string {
  return [month(start), current ? 'Present' : month(end)].filter(Boolean).join(' - ');
}

const join = (separator: string, ...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(separator);

/** The CV of a profile. Sections without content are left out. */
export function buildResume(p: PublicProfile, accountEmail = ''): Resume {
  const contact = (type: 'email' | 'phone') => p.contacts.find((c) => c.type === type)?.value;
  const entry = (title: string, subtitle = '', when = '', details: string | null = ''): ResumeEntry => ({
    title,
    subtitle,
    period: when,
    details: details?.trim() ?? '',
  });
  const text = (title: string, value: string): ResumeSection => ({ title, text: value.trim(), entries: [] });
  const list = (title: string, entries: ResumeEntry[]): ResumeSection => ({ title, text: '', entries });

  const sections = [
    text('Professional Summary', p.summary ?? ''),
    list('Professional Experience', p.experiences.map((e) =>
      entry(e.position, join(', ', e.companyName, e.location), period(e.startDate, e.endDate, e.isCurrent), e.description))),
    list('Education', p.educations.map((e) =>
      entry(e.institution, join(' | ', join(', ', e.degree, e.fieldOfStudy), e.grade && `Grade: ${e.grade}`, e.location),
        period(e.startDate, e.endDate, e.isCurrent), e.description))),
    text('Core Skills', p.skills.map((s) => s.customName || s.name).join('  |  ')),
    list('Certifications', p.certifications.map((c) =>
      entry(c.name, join(' | ', c.issuer, c.credentialId && `ID: ${c.credentialId}`), month(c.issueDate), c.description))),
    list('Projects', p.projects.map((pr) =>
      entry(pr.title, join(' | ', pr.role, pr.url), period(pr.startDate, pr.endDate, pr.isCurrent), pr.description))),
    text('Languages', p.languages.map((l) => join(' - ', l.name, l.proficiency && LEVELS[l.proficiency])).join('  |  ')),
  ].filter((s) => s.text || s.entries.length);

  return {
    name: p.fullName,
    headline: p.headline ?? '',
    contact: [join(', ', p.city, p.countryName), contact('email') || accountEmail, contact('phone'), p.website].filter((v): v is string => !!v),
    sections,
  };
}

/** The PDF's built-in font only has Latin-1: swap common typography, drop the rest (emoji). */
export function latin(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[•●▪]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\n\x20-\x7e\xa0-\xff]/g, '');
}

/** Saves the CV as a real-text A4 PDF, one column, so applicant tracking systems can read it. */
export async function downloadResume(resume: Resume): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 18;
  const width = 210 - margin * 2;
  let y = 20;

  const room = (height: number) => {
    if (y + height > 280) {
      doc.addPage();
      y = 20;
    }
  };
  const style = (size: number, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
  };
  // line by line, so a long text flows over to the next page
  const write = (text: string, size: number, bold = false, center = false, max = width) => {
    style(size, bold);
    const height = size * 0.48;
    for (const line of doc.splitTextToSize(latin(text), max) as string[]) {
      room(height);
      if (center) doc.text(line, 105, y, { align: 'center' });
      else doc.text(line, margin, y);
      y += height;
    }
  };

  doc.setTextColor(16, 24, 40);
  doc.setDrawColor(23, 32, 51);
  write(resume.name.toUpperCase(), 20, true, true);
  if (resume.headline) write(resume.headline, 11, false, true);
  write(resume.contact.join('  |  '), 8.5, false, true);

  for (const section of resume.sections) {
    room(18); // keep a heading together with its first lines
    y += 3;
    doc.line(margin, y, 210 - margin, y);
    y += 5;
    write(section.title.toUpperCase(), 10, true);
    y += 1;
    if (section.text) write(section.text, 9);
    for (const item of section.entries) {
      room(14);
      style(8.5, true);
      const when = latin(item.period);
      const gap = when ? doc.getTextWidth(when) + 5 : 0;
      if (when) doc.text(when, 210 - margin, y, { align: 'right' });
      write(item.title, 10, true, false, width - gap);
      if (item.subtitle) write(item.subtitle, 9);
      if (item.details) write(item.details, 8.5);
      y += 2;
    }
  }

  doc.save(`CV-ATS-${latin(resume.name).trim().replace(/\s+/g, '-') || 'resume'}.pdf`);
}
