// Date formatting shared by project cards and the details page.
// Dates are YYYY-MM-DD; parse as local dates so they never shift a day.

function parse(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(d.getTime()) ? null : d;
}

export function formatProjectDate(iso: string): string {
  const d = parse(iso);
  return d ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : iso;
}

/** "Aug 1 – Dec 15, 2026", or "Aug 1, 2026 – Jan 20, 2027" across years. */
export function formatProjectDateRange(startIso: string, endIso: string): string {
  const start = parse(startIso);
  const end = parse(endIso);
  if (!start || !end) return [startIso, endIso].filter(Boolean).join(' – ');
  const sameYear = start.getFullYear() === end.getFullYear();
  const startText = start.toLocaleDateString('en-US', sameYear ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
  return `${startText} – ${formatProjectDate(endIso)}`;
}
