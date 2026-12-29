import { canonicalCompany, canonicalTitle, wordPairs } from "../../agent/src/job-intake.js";

type Job = Record<string, unknown>;

/** Share of the shorter opening's word pairs that the longer one must repeat. */
const SAME_OPENING_THRESHOLD = 0.8;
const MIN_OPENING_LENGTH = 100;

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** A row the reader already works with stays visible whatever it repeats. */
function hasReaderState(job: Job): boolean {
  const status = text(job.status);
  return Boolean((status && status !== "NEW") || job.analysis || job.draft || job.resume || job.resumePdf);
}

/** A stored text that itself ends with "…" is a board's teaser; a longer text is marked incomplete here. */
function isTeaser(job: Job): boolean {
  return job.descriptionComplete !== false && text(job.description).trimEnd().endsWith("…");
}

function sameOpening(left: string, right: string): boolean {
  const [shorter, longer] = left.length <= right.length ? [left, right] : [right, left];
  if (shorter.length < MIN_OPENING_LENGTH) return false;
  const pairs = wordPairs(shorter);
  const other = wordPairs(longer);
  let repeated = 0;
  for (const pair of pairs) if (other.has(pair)) repeated += 1;
  return repeated / pairs.size >= SAME_OPENING_THRESHOLD;
}

function isRepeat(left: Job, right: Job): boolean {
  // One board listing a role in two cities publishes two vacancies.
  if (text(left.source) === text(right.source) && text(left.location) !== text(right.location)) return false;
  return sameOpening(text(left.description), text(right.description));
}

function repeatKey(job: Job): string | null {
  const company = canonicalCompany(text(job.company));
  const title = canonicalTitle(text(job.title));
  return company && title ? `${company}\n${title}` : null;
}

/** The full text matters most, then a stated salary; otherwise the row listed first stays. */
function isMoreInformative(job: Job, current: Job): boolean {
  if (isTeaser(job) !== isTeaser(current)) return isTeaser(current);
  return Boolean(job.salaryText) && !current.salaryText;
}

/** Adds the job to the rows kept for its company and title. Returns the row this hides, if any. */
function keepOrFold(group: Job[], job: Job): Job | null {
  const index = group.findIndex((candidate) => isRepeat(candidate, job));
  const current = group[index];
  if (!current || (hasReaderState(job) && hasReaderState(current))) {
    group.push(job);
    return null;
  }
  if (hasReaderState(job) || (!hasReaderState(current) && isMoreInformative(job, current))) {
    group[index] = job;
    return current;
  }
  return job;
}

/**
 * Shows a vacancy once when several stored rows describe it: boards are imported
 * separately, and an employer can repost the same text. This only decides what
 * the list shows. No row is changed, and each stays reachable by its own id.
 *
 * Rows are compared only within one company and title, so the cost stays linear
 * in the size of the list.
 */
export function withoutRepeatedVacancies<T>(jobs: T[]): T[] {
  const kept = new Map<string, Job[]>();
  const hidden = new Set<unknown>();

  for (const entry of jobs) {
    const job = entry && typeof entry === "object" ? entry as Job : null;
    const key = job && repeatKey(job);
    if (!job || !key) continue;
    const group = kept.get(key) ?? [];
    kept.set(key, group);

    const folded = keepOrFold(group, job);
    if (folded) hidden.add(folded);
  }

  return hidden.size === 0 ? jobs : jobs.filter((job) => !hidden.has(job));
}

export function withoutRepeatedDashboardVacancies<T extends { jobs?: unknown }>(payload: T): T {
  return Array.isArray(payload.jobs) ? { ...payload, jobs: withoutRepeatedVacancies(payload.jobs) } : payload;
}
