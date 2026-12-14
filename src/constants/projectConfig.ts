// One place for everything that shapes a project: its statuses, tool presets
// and the optional fields it can fill in. The forms, cards and details page
// all read from here.

// ── Statuses ────────────────────────────────────────────────────────────────

export const PROJECT_STATUSES = ['planning', 'active', 'on-hold', 'completed', 'cancelled'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planning: 'Planning',
  active: 'Active',
  'on-hold': 'On Hold',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

/** Statuses that mean the project is finished (not "open"). */
export const CLOSED_PROJECT_STATUSES: readonly ProjectStatus[] = ['completed', 'cancelled'];

/**
 * Convert any stored status to one of the five. Older data used In Progress,
 * On Track and Blocked: the first two are Active, Blocked is On Hold.
 */
export function normalizeProjectStatus(status: string | undefined | null): ProjectStatus {
  switch (status) {
    case 'planning':
    case 'active':
    case 'on-hold':
    case 'completed':
    case 'cancelled':
      return status;
    case 'in-progress':
    case 'on-track':
      return 'active';
    case 'blocked':
      return 'on-hold';
    default:
      return 'planning';
  }
}

/** Project slugs: lowercase letters, numbers and single hyphens (e.g. mobile-app). */
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** End date may equal the start date but not come before it. */
export function validateProjectDates(startDate: string, endDate: string): string | null {
  if (!startDate || !endDate) return null;
  return endDate < startDate ? "End date can't be before the start date." : null;
}

// ── Departments (legacy) ──
// Projects no longer have a department in the app. The field stays in stored
// data so older projects still load; nothing shows it or asks for it.

export const DEPARTMENTS = ['engineering', 'design', 'media', 'operations', 'marketing', 'other'] as const;
export type Department = (typeof DEPARTMENTS)[number];

export interface ExtraFieldDef {
  key: string;
  label: string;
  type: 'text' | 'url' | 'number';
  placeholder?: string;
}

export interface DepartmentConfig {
  label: string;
  /** Tools offered as one-tap tags. Users can still add any other tool. */
  toolPresets: string[];
  /** Optional fields that only make sense for this kind of team. */
  extraFields: ExtraFieldDef[];
}

export const DEPARTMENT_CONFIG: Record<Department, DepartmentConfig> = {
  engineering: {
    label: 'Engineering',
    toolPresets: ['Vercel', 'Cloudflare', 'Supabase', 'GitHub', 'Figma', 'Firebase', 'AWS', 'Docker'],
    extraFields: [
      { key: 'repositoryUrl', label: 'Repository link', type: 'url', placeholder: 'https://github.com/org/repo' },
      { key: 'liveUrl', label: 'Live site link', type: 'url', placeholder: 'https://example.com' },
    ],
  },
  design: {
    label: 'Design',
    toolPresets: ['Figma', 'Adobe Illustrator', 'Adobe Photoshop', 'Canva', 'Miro', 'Framer'],
    extraFields: [
      { key: 'designFileUrl', label: 'Design file link', type: 'url', placeholder: 'https://figma.com/file/...' },
      { key: 'brandGuidelinesUrl', label: 'Brand guidelines link', type: 'url', placeholder: 'https://...' },
    ],
  },
  media: {
    label: 'Media',
    toolPresets: ['Adobe Premiere Pro', 'Adobe After Effects', 'DaVinci Resolve', 'Canva', 'Frame.io', 'YouTube Studio'],
    extraFields: [
      { key: 'publishingPlatform', label: 'Publishing platform', type: 'text', placeholder: 'e.g. YouTube, Instagram' },
      { key: 'deliverableFormat', label: 'Deliverable format', type: 'text', placeholder: 'e.g. 1080p video, podcast episode' },
    ],
  },
  operations: {
    label: 'Operations',
    toolPresets: ['Google Workspace', 'Notion', 'Slack', 'Trello', 'Airtable', 'Zapier'],
    extraFields: [
      { key: 'budget', label: 'Budget', type: 'number', placeholder: 'e.g. 50000' },
      { key: 'location', label: 'Location', type: 'text', placeholder: 'e.g. Chennai campus' },
    ],
  },
  marketing: {
    label: 'Marketing',
    toolPresets: ['HubSpot', 'Mailchimp', 'Google Analytics', 'Canva', 'Buffer', 'Meta Business Suite'],
    extraFields: [
      { key: 'campaignChannel', label: 'Campaign channel', type: 'text', placeholder: 'e.g. Email, Instagram' },
      { key: 'targetAudience', label: 'Target audience', type: 'text', placeholder: 'e.g. First-year students' },
    ],
  },
  other: {
    label: 'Other',
    toolPresets: ['Google Workspace', 'Notion', 'Slack', 'Canva'],
    extraFields: [],
  },
};

export function normalizeDepartment(value: string | undefined | null): Department {
  return (DEPARTMENTS as readonly string[]).includes(value ?? '') ? (value as Department) : 'other';
}

// ── Tools and optional fields (one list for every project) ──

const uniqueBy = <T,>(items: T[], key: (t: T) => string) => {
  const seen = new Set<string>();
  return items.filter((t) => {
    const k = key(t).toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

/** The tools shown first; the rest appear under "Show all tools". */
export const COMMON_TOOLS = ['GitHub', 'Figma', 'Google Workspace', 'Notion', 'Slack', 'Canva', 'Vercel', 'Supabase'];

/** Every tool offered as a one-tap tag, common ones first. Users can still add any other tool. */
export const TOOL_PRESETS: string[] = uniqueBy(
  [...COMMON_TOOLS, ...Object.values(DEPARTMENT_CONFIG).flatMap((d) => d.toolPresets)],
  (t) => t
);

/** Every optional project field (repository link, budget, campaign channel...). */
export const PROJECT_EXTRA_FIELDS: ExtraFieldDef[] = uniqueBy(
  Object.values(DEPARTMENT_CONFIG).flatMap((d) => d.extraFields),
  (f) => f.key
);

/** Keep only known optional fields, trimmed and non-empty. */
export function cleanExtraFields(values: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of PROJECT_EXTRA_FIELDS) {
    const v = values?.[field.key]?.trim();
    if (v) out[field.key] = v;
  }
  return out;
}

/** De-duplicate tools (case-insensitive), trim, drop empties, keep the first spelling. */
export function cleanTools(tools: string[] | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tools ?? []) {
    const t = raw.trim();
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
  }
  return out;
}
