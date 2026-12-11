import { MyProfile, ProfilePatch, SectionKey } from '../../core/models/interface/profile.interface';

/**
 * Plans what a parsed CV adds to the saved profile. Nothing already on the profile is
 * replaced: empty text fields are filled and new items are appended to the lists.
 */
export type CvPart = 'basic' | 'contacts' | 'skills' | 'experiences' | 'educations' | 'certifications' | 'projects' | 'languages';
type ListPart = Exclude<CvPart, 'basic' | 'contacts'>;

export interface CvGroup {
  part: CvPart;
  /** What will be added, one line each. */
  lines: string[];
  /** Items of the CV left out because a required field is missing. */
  incomplete: number;
}

const BASIC = ['headline', 'summary', 'city', 'province', 'website', 'dateOfBirth', 'countryCode'] as const;
const MAX_ITEMS = 50;
const MAX_CONTACTS = 20;

const EMPLOYMENT = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'FREELANCE', 'INTERNSHIP'];
const PROFICIENCY = ['ELEMENTARY', 'LIMITED_WORKING', 'PROFESSIONAL_WORKING', 'FULL_PROFESSIONAL', 'NATIVE'];

const key = (...values: unknown[]) => values.map((v) => String(v ?? '').trim().toLowerCase()).join('|');
const has = (value: unknown, min = 1) => String(value ?? '').trim().length >= min;
const orNull = (value: string | null | undefined) => value || null;

interface Rule {
  valid: (item: any) => boolean;
  id: (item: any) => string;
  line: (item: any) => string;
  clean: (item: any) => any;
}

const dated = (item: any) => ({ ...item, id: null, startDate: orNull(item.startDate), endDate: item.isCurrent ? null : orNull(item.endDate), isCurrent: !!item.isCurrent });
const join = (...values: unknown[]) => values.filter(Boolean).join(' · ');

const RULES: Record<ListPart, Rule> = {
  skills: {
    valid: (s) => s.skillId > 0,
    id: (s) => String(s.skillId),
    line: (s) => s.name,
    clean: (s) => s,
  },
  experiences: {
    valid: (e) => has(e.companyName, 2) && has(e.position, 2) && has(e.startDate),
    id: (e) => key(e.companyName, e.position, e.startDate),
    line: (e) => join(e.position, e.companyName),
    clean: (e) => ({ ...dated(e), employmentType: EMPLOYMENT.includes(e.employmentType) ? e.employmentType : null }),
  },
  educations: {
    valid: (e) => has(e.institution, 2),
    id: (e) => key(e.institution, e.degree, e.fieldOfStudy),
    line: (e) => join(e.institution, e.degree, e.fieldOfStudy),
    clean: dated,
  },
  certifications: {
    valid: (c) => has(c.name, 2),
    id: (c) => key(c.name, c.issuer),
    line: (c) => join(c.name, c.issuer),
    clean: (c) => ({ ...c, id: null, issueDate: orNull(c.issueDate), expiryDate: orNull(c.expiryDate) }),
  },
  projects: {
    valid: (p) => has(p.title, 2),
    id: (p) => key(p.title),
    line: (p) => join(p.title, p.role),
    clean: dated,
  },
  languages: {
    valid: (l) => has(l.name, 2),
    id: (l) => key(l.name),
    line: (l) => l.name,
    clean: (l) => ({ ...l, id: null, proficiency: PROFICIENCY.includes(l.proficiency) ? l.proficiency : null }),
  },
};

export interface CvPlan {
  groups: CvGroup[];
  patch: ProfilePatch;
  /** Whole new content of each list that gains items. */
  lists: Partial<Pick<MyProfile, ListPart & SectionKey>>;
}

export function planCv(current: MyProfile, parsed: MyProfile, parts?: ReadonlySet<CvPart>): CvPlan {
  const wanted = (part: CvPart) => !parts || parts.has(part);
  const plan: CvPlan = { groups: [], patch: {}, lists: {} };

  const basic = BASIC.filter((field) => !current[field] && has(parsed[field]));
  if (basic.length) {
    plan.groups.push({ part: 'basic', lines: basic.map((f) => String(parsed[f])), incomplete: 0 });
    if (wanted('basic')) for (const field of basic) plan.patch[field] = parsed[field]!;
  }

  const contacts = [...current.contacts];
  const seen = new Set(contacts.map((c) => key(c.type, c.value)));
  const added = (parsed.contacts ?? []).filter((c) => {
    if (!has(c.value, 3) || seen.has(key(c.type, c.value)) || seen.size >= MAX_CONTACTS) return false;
    seen.add(key(c.type, c.value));
    return true;
  });
  if (added.length) {
    plan.groups.push({ part: 'contacts', lines: added.map((c) => join(c.label, c.value)), incomplete: 0 });
    if (wanted('contacts')) plan.patch.contacts = [...contacts, ...added];
  }

  for (const part of Object.keys(RULES) as ListPart[]) {
    const rule = RULES[part];
    const existing: any[] = current[part];
    const ids = new Set(existing.map(rule.id));
    const fresh: any[] = [];
    let incomplete = 0;
    for (const item of (parsed[part] ?? []) as any[]) {
      if (!rule.valid(item)) incomplete++;
      else if (!ids.has(rule.id(item)) && ids.size < MAX_ITEMS) {
        ids.add(rule.id(item));
        fresh.push(rule.clean(item));
      }
    }
    if (!fresh.length && !incomplete) continue;
    plan.groups.push({ part, lines: fresh.map(rule.line), incomplete });
    if (fresh.length && wanted(part)) (plan.lists as any)[part] = [...existing, ...fresh];
  }
  return plan;
}
