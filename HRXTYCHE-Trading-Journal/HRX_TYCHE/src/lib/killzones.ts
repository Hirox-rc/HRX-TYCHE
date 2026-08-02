import type { SessionDefinition } from '@/types';

/**
 * True if the whole-hour bucket [hour, hour+1) overlaps the range [start, end),
 * wrapping past midnight when end <= start. Works with fractional start/end
 * (e.g. 13.5 = 13:30) — a bucket counts as "in range" if the killzone covers
 * any part of that hour, since the heatmap grid can only highlight whole columns.
 */
export function hourInRange(hour: number, start: number, end: number): boolean {
  if (start === end) return true; // full day
  const bucketEnd = hour + 1;
  if (start < end) {
    return hour < end && bucketEnd > start;
  }
  // wraps midnight, e.g. 23 -> 2
  return bucketEnd > start || hour < end;
}

export function sessionsForHour(hour: number, defs: SessionDefinition[]): SessionDefinition[] {
  return defs.filter((d) => hourInRange(hour, d.start_hour, d.end_hour));
}

export function primarySessionForHour(hour: number, defs: SessionDefinition[]): SessionDefinition | undefined {
  const sessions = defs.filter((d) => d.kind === 'session' && hourInRange(hour, d.start_hour, d.end_hour));
  return sessions[0];
}

export function killzonesForHour(hour: number, defs: SessionDefinition[]): SessionDefinition[] {
  return defs.filter((d) => d.kind === 'killzone' && hourInRange(hour, d.start_hour, d.end_hour));
}

export function formatHourRange(start: number, end: number): string {
  const s = String(start).padStart(2, '0');
  const e = String(end).padStart(2, '0');
  return `${s}-${e}`;
}

/** Formats a possibly-fractional hour (13.5) as "13:30". */
export function decimalHourToTime(h: number): string {
  const wholeHour = Math.floor(h) % 24;
  const minutes = Math.round((h - Math.floor(h)) * 60);
  return `${String(wholeHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** Parses "13:30" into 13.5. */
export function timeToDecimalHour(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h + (m || 0) / 60;
}