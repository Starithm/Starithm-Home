// Time since the event's t0 for an extracted observation, measured from the RECORD's t0.
//
// Why: each circular counts "time since trigger" from the trigger it knows. For GRB 261007A KAIT, LCO
// and Palomar counted from the ECLAIRs image trigger (05:42:03), MASTER from the old ECLAIRs window
// start (05:37:58), and the record's t0 is now GBM's 05:39:49.7, so a light curve built from the
// reported times had points up to ~4 min apart (KAIT's 15.1 mag "+112 s" is ~245 s after the burst),
// and ZTF's rows, which give only a UTC time, had no time at all (re-check through MCP, 2026-12-01).
//
// So: when a row states an absolute time (ISO, "HH:MM:SS UT on October 8 2026", MJD, a range, or a
// bare clock time on the burst's day; a range's start), the time since t0 is computed from it. Otherwise the reported
// value stands. A parse more than an hour from the reported value is not trusted (a wrong date).
// Copy of NovaTrace novatrace_microservice/service/obs-time.ts (MCP, crawler page, Ask digest): keep in step.

const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const DAY = 86_400_000;

function clock(h: string, m: string, s?: string) { return ((+h * 60 + +m) * 60 + (s ? parseFloat(s) : 0)) * 1000; }

/** One absolute instant from text, or null. `nearMs`: the burst time, to date a bare clock time. */
function instant(text: string, nearMs: number | null): number | null {
  const t = text.trim();
  let m = t.match(/(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?/);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]) + clock(m[4], m[5], m[6]);
  m = t.match(/(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?\s*(?:\(?UTC?\)?)?\s*(?:on\s+)?([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (m && MONTHS[m[4].toLowerCase()] != null) return Date.UTC(+m[6], MONTHS[m[4].toLowerCase()], +m[5]) + clock(m[1], m[2], m[3]);
  m = t.match(/(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?\s*(?:\(?UTC?\)?)?\s*(?:on\s+)?(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})/);
  if (m && MONTHS[m[5].toLowerCase()] != null) return Date.UTC(+m[6], MONTHS[m[5].toLowerCase()], +m[4]) + clock(m[1], m[2], m[3]);
  m = t.match(/^(?:MJD\s*)?([5-6]\d{4}(?:\.\d+)?)$/i);
  if (m) return (parseFloat(m[1]) - 40587) * DAY;
  m = t.match(/^(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?\s*(?:\(?UTC?\)?)?$/);
  if (m && nearMs != null) {
    const day = Math.floor(nearMs / DAY) * DAY, c = clock(m[1], m[2], m[3]);
    return [day - DAY + c, day + c, day + DAY + c].reduce((a, b) => (Math.abs(b - nearMs) < Math.abs(a - nearMs) ? b : a));
  }
  return null;
}

/** The instant a row's `time` names: a range ("A to B", "A - B") gives its START, as
 *  time_since_trigger_s does (the end is time_since_trigger_end_s). */
export function absoluteTime(time: string | null | undefined, nearMs: number | null): number | null {
  if (!time || typeof time !== 'string') return null;
  const parts = time.split(/\s+(?:to|until|-|–)\s+/);
  if (parts.length === 2) {
    const a = instant(parts[0], nearMs);
    if (a != null) return a;
  }
  return instant(time, nearMs);
}

/** Beyond this, a disagreement with the reported time is a wrong date (in the row's time or in the
 *  reported figure, which can't be told apart), not another trigger: 232 rows over 1 h on 2026-12-01,
 *  e.g. EP260210a "2026-02-11 14:49:07" for a figure of +4.5 h. Those keep the reported value. */
const MAX_REFERENCE_SHIFT_S = 3600;

export interface SinceT0 { s: number | null; reported: number | null; basis: 'utc' | 'reported' | null }

/** Seconds from the record's t0, from the row's absolute time when it has one; else as reported. */
export function sinceT0(row: { time?: string | null; time_since_trigger_s?: number | null }, t0: string | null | undefined): SinceT0 {
  const reported = typeof row.time_since_trigger_s === 'number' ? row.time_since_trigger_s : null;
  const t0ms = t0 ? Date.parse(t0) : NaN;
  if (Number.isFinite(t0ms)) {
    const abs = absoluteTime(row.time ?? null, t0ms);
    if (abs != null) {
      const s = Math.round((abs - t0ms) / 100) / 10;
      // With nothing reported to compare, a time more than 30 d before t0 or a year after is a typo
      // (GRB 260310A: "2025-03-13" for a March 2026 burst); pre-event reference images are days before.
      const plausible = reported != null ? Math.abs(s - reported) <= MAX_REFERENCE_SHIFT_S : s >= -30 * 86400 && s <= 365 * 86400;
      if (plausible) return { s, reported, basis: 'utc' };
    }
  }
  return { s: reported, reported, basis: reported != null ? 'reported' : null };
}
