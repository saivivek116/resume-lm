import type { WorkExperience } from '@/lib/types';

const MONTH_NAMES: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

const ONGOING_KEYWORDS = new Set(['present', 'current', 'currently', 'ongoing', 'now']);

function toMonthIndex(year: number, month: number): number {
  return year * 12 + month;
}

/**
 * Parses a single point in time out of free text, e.g. "Jan 2023", "January 2023",
 * "2023", "01/2023", "2023-01". Returns a month index (year*12 + month, 0-indexed
 * month) or null if it can't be confidently parsed.
 */
function parseMonthPoint(raw: string): number | null {
  const text = raw.trim();
  if (!text) return null;

  // "YYYY-MM" or "YYYY/MM"
  let match = text.match(/^(\d{4})[-/](\d{1,2})$/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    if (month >= 0 && month <= 11) return toMonthIndex(year, month);
  }

  // "MM/YYYY" or "MM-YYYY"
  match = text.match(/^(\d{1,2})[-/](\d{4})$/);
  if (match) {
    const month = Number(match[1]) - 1;
    const year = Number(match[2]);
    if (month >= 0 && month <= 11) return toMonthIndex(year, month);
  }

  // "Month YYYY" / "Mon YYYY" / "Mon. YYYY"
  match = text.match(/^([a-zA-Z]+)\.?\s+(\d{4})$/);
  if (match) {
    const month = MONTH_NAMES[match[1].toLowerCase()];
    const year = Number(match[2]);
    if (month !== undefined) return toMonthIndex(year, month);
  }

  // "YYYY Month" / "YYYY Mon"
  match = text.match(/^(\d{4})\s+([a-zA-Z]+)\.?$/);
  if (match) {
    const month = MONTH_NAMES[match[2].toLowerCase()];
    const year = Number(match[1]);
    if (month !== undefined) return toMonthIndex(year, month);
  }

  // Bare "YYYY"
  match = text.match(/^(\d{4})$/);
  if (match) {
    return toMonthIndex(Number(match[1]), 0);
  }

  return null;
}

interface ParsedInterval {
  start: number;
  end: number;
}

/**
 * Parses a free-text date range like "Jan 2023 - Present" or "2020 - 2022" into
 * a [start, end] month-index interval. Returns null if the range can't be
 * confidently parsed (unrecognized format, or end before start).
 */
function parseDateRange(raw: string, asOf: Date): ParsedInterval | null {
  const text = raw.trim();
  if (!text) return null;

  const parts = text.split(/\s*(?:-|–|—|to)\s*/i).filter(Boolean);
  if (parts.length === 0) return null;

  const startRaw = parts[0];
  // A single bare point (no range separator found) is treated as a one-month entry.
  const endRaw = parts.length > 1 ? parts[parts.length - 1] : parts[0];

  const start = parseMonthPoint(startRaw);
  if (start === null) return null;

  let end: number | null;
  if (ONGOING_KEYWORDS.has(endRaw.trim().toLowerCase())) {
    end = toMonthIndex(asOf.getFullYear(), asOf.getMonth());
  } else {
    end = parseMonthPoint(endRaw);
  }
  if (end === null) return null;
  if (end < start) return null;

  return { start, end };
}

/**
 * Deterministically computes a candidate's total years of professional
 * experience from free-text work_experience date ranges. Overlapping or
 * directly-adjacent roles are merged so concurrent/overlapping employment
 * isn't double-counted, and gaps between roles are not counted as experience.
 *
 * Entries whose `date` field can't be confidently parsed are skipped rather
 * than throwing, since this field is unconstrained free text.
 */
export function calculateTotalYearsOfExperience(
  workExperience: Pick<WorkExperience, 'date'>[],
  asOf: Date = new Date()
): number {
  const intervals = workExperience
    .map((entry) => parseDateRange(entry.date, asOf))
    .filter((interval): interval is ParsedInterval => interval !== null)
    .sort((a, b) => a.start - b.start);

  if (intervals.length === 0) return 0;

  const merged: ParsedInterval[] = [];
  for (const interval of intervals) {
    const last = merged[merged.length - 1];
    if (last && interval.start <= last.end + 1) {
      last.end = Math.max(last.end, interval.end);
    } else {
      merged.push({ ...interval });
    }
  }

  const totalMonths = merged.reduce((sum, { start, end }) => sum + (end - start + 1), 0);
  return Math.floor(totalMonths / 12);
}
