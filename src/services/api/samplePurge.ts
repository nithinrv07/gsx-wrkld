// The app used to ship sample projects, sprints, pods and tickets, and copied
// them into each visitor's browser storage. They have been removed. This runs
// once per browser and deletes only those sample records from saved data;
// anything people created themselves is kept.

export const SAMPLE_PURGED_KEY = 'wrkld_sample_data_removed';

const SAMPLE_PROJECT_IDS = new Set(['prj-101', 'prj-102', 'prj-103', 'prj-104', 'prj-105', 'prj-106']);
const SAMPLE_SPRINT_IDS = new Set(['sp-101', 'sp-102', 'sp-103', 'sp-201', 'sp-202', 'sp-301', 'sp-302']);
const SAMPLE_SLUGS = new Set([
  'wrkld',
  'wrkld-core',
  'kanban-sync',
  'telemetry-engine',
  'design-system-v2',
  'mobile-pwa',
  'auth-security',
]);

type Rec = Record<string, unknown>;

function rewrite(storage: Storage, key: string, fn: (value: unknown) => unknown): void {
  const raw = storage.getItem(key);
  if (raw === null) return;
  try {
    storage.setItem(key, JSON.stringify(fn(JSON.parse(raw))));
  } catch {
    storage.removeItem(key); // unreadable: drop it rather than keep half-sample data
  }
}

const keepList = (value: unknown, keep: (item: Rec) => boolean) =>
  Array.isArray(value) ? value.filter((item) => item && typeof item === 'object' && keep(item as Rec)) : [];

let done = false;

/** Remove the old sample records from this browser's saved data, once. */
export function purgeSampleData(): void {
  if (done || typeof window === 'undefined') return;
  done = true;
  try {
    const s = window.localStorage;
    if (s.getItem(SAMPLE_PURGED_KEY)) return;
    // Projects were created with slugs that the samples already used, so a
    // project that reuses a sample slug can only be a sample.
    rewrite(s, 'wrkld_mock_projects', (v) =>
      keepList(v, (p) => !SAMPLE_PROJECT_IDS.has(String(p.id)) && !SAMPLE_SLUGS.has(String(p.slug)))
    );
    rewrite(s, 'wrkld_mock_sprints', (v) =>
      keepList(v, (sp) => !SAMPLE_SPRINT_IDS.has(String(sp.id)) && !SAMPLE_SLUGS.has(String(sp.projectId)))
    );
    rewrite(s, 'wrkld_local_tickets', (v) => keepList(v, (p) => !SAMPLE_SLUGS.has(String(p.projectSlug))));
    rewrite(s, 'wrkld_mock_pods', (v) => keepList(v, (p) => !SAMPLE_SLUGS.has(String(p.projectSlug))));
    rewrite(s, 'wrkld_mock_pod_members', (v) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(Object.entries(v as Rec).filter(([k]) => !SAMPLE_SLUGS.has(k.split('/')[0])))
        : {}
    );
    s.setItem(SAMPLE_PURGED_KEY, '1');
  } catch {
    // Storage blocked: nothing saved, so nothing to clean.
  }
}

/** Tests: run the purge again in a fresh browser state. */
export function resetSamplePurgeForTests(): void {
  done = false;
}
