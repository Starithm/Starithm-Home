// Time since the event's t0 for an extracted observation, measured from the RECORD's t0.
//
// Why: each circular counts "time since trigger" from the trigger it knows. For GRB 261007A KAIT, LCO
// and Palomar counted from the ECLAIRs image trigger (05:42:03), MASTER from the old ECLAIRs window
// start (05:37:58), Xinglong from EP-WXT (06:47:00), and the record's t0 is GRM / GBM's 05:39:49.7, so a
// light curve built from the reported times had points up to ~4 min apart (KAIT's 15.1 mag "+112 s" is
// ~245 s after the burst), and ZTF's rows, which give only a UTC time, had no time at all.
//
// So, in order:
// 1. When a row states an absolute time (ISO, "HH:MM:SS UT on October 8 2026", MJD, a bare clock time on the
//    burst's day, or a range: its MID-point), the time since t0 is computed from it, unless it is more than an
//    hour from the reported value (a wrong date) and that gap is not another trigger's offset (Xinglong's
//    UTC is 4,038 s from its EP-relative figure: EP-WXT triggered 4,030 s after t0, so the UTC is right).
// 2. Otherwise the reported value, shifted to the record's t0 when the circular's reference trigger is known:
//    the trigger it names ("1.21 hr after the SVOM trigger") or, failing that, the trigger of the first
//    circular it cites that announced one ("triggered by SVOM/ECLAIRs (Goto et al., GCN 45824)").
//    Trigger times come from the event's circulars ("At 2026-10-07T05:42:03 UTC (T0), SVOM/ECLAIRs triggered").
// 3. A start (or end) time of an exposure or stack moves to its middle by half the exposure, when extraction (v11)
//    says which it is (time_refers_to) and gives the exposure.
// Checked case by case on GRB 261007A (docs/research/extraction-cases.md, 2026-12-09).
// Copy of NovaTrace novatrace_microservice/service/obs-time.ts (MCP, crawler page, Ask digest): keep in step.

const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const DAY = 86_400_000;

function clock(h: string, m: string, s?: string) { return ((+h * 60 + +m) * 60 + (s ? parseFloat(s) : 0)) * 1000; }

/** One absolute instant from text, or null. `nearMs`: the burst time, to date a bare clock time. */
function instant(text: string, nearMs: number | null): number | null {
  const t = text.trim();
  let m = t.match(/(\d{4})-(\d{2})-(\d{2})(?:[T ]|\s+at\s+)(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?/);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]) + clock(m[4], m[5], m[6]);
  m = t.match(/(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?\s*(?:\(?UTC?\)?)?\s*(?:on\s+)?([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (m && MONTHS[m[4].toLowerCase()] != null) return Date.UTC(+m[6], MONTHS[m[4].toLowerCase()], +m[5]) + clock(m[1], m[2], m[3]);
  m = t.match(/(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?\s*(?:\(?UTC?\)?)?\s*(?:on\s+)?(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})/);
  if (m && MONTHS[m[5].toLowerCase()] != null) return Date.UTC(+m[6], MONTHS[m[5].toLowerCase()], +m[4]) + clock(m[1], m[2], m[3]);
  // "03:40:13 UT on 2026 October 29", "2026 October 11 at 18:56 UT", "15:07:13 UT on 2026-11-13"
  m = t.match(/(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?\s*(?:\(?UTC?\)?)?\s*(?:on\s+)?(\d{4})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})\b/);
  if (m && MONTHS[m[5].toLowerCase()] != null) return Date.UTC(+m[4], MONTHS[m[5].toLowerCase()], +m[6]) + clock(m[1], m[2], m[3]);
  m = t.match(/(\d{4})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(?:at\s+)?(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?/);
  if (m && MONTHS[m[2].toLowerCase()] != null) return Date.UTC(+m[1], MONTHS[m[2].toLowerCase()], +m[3]) + clock(m[4], m[5], m[6]);
  m = t.match(/(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?\s*(?:\(?UTC?\)?)?\s*on\s+(\d{4})-(\d{2})-(\d{2})/);
  if (m) return Date.UTC(+m[4], +m[5] - 1, +m[6]) + clock(m[1], m[2], m[3]);
  // "03:40:13 UT on 2026 October 29", "2026 October 11 at 18:56 UT", "15:07:13 UT on 2026-11-13"
  m = t.match(/(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?\s*(?:\(?UTC?\)?)?\s*(?:on\s+)?(\d{4})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})\b/);
  if (m && MONTHS[m[5].toLowerCase()] != null) return Date.UTC(+m[4], MONTHS[m[5].toLowerCase()], +m[6]) + clock(m[1], m[2], m[3]);
  m = t.match(/(\d{4})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(?:at\s+)?(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?/);
  if (m && MONTHS[m[2].toLowerCase()] != null) return Date.UTC(+m[1], MONTHS[m[2].toLowerCase()], +m[3]) + clock(m[4], m[5], m[6]);
  m = t.match(/(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?\s*(?:\(?UTC?\)?)?\s*on\s+(\d{4})-(\d{2})-(\d{2})/);
  if (m) return Date.UTC(+m[4], +m[5] - 1, +m[6]) + clock(m[1], m[2], m[3]);
  // "2026 March 6.182 UT", "Jun 4.02 UT": a fractional day (the year from the burst when not given)
  m = t.match(/(?:(\d{4})\s+)?([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}\.\d+)\s*(?:UTC?)?$/);
  if (m && MONTHS[m[2].toLowerCase()] != null && (m[1] || nearMs != null)) {
    const year = m[1] ? +m[1] : new Date(nearMs as number).getUTCFullYear();
    return Date.UTC(year, MONTHS[m[2].toLowerCase()], 1) + (parseFloat(m[3]) - 1) * DAY;
  }
  // "20260808_223518UT" (T193 / OHP)
  m = t.match(/^(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})\s*UTC?$/);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]) + clock(m[4], m[5], m[6]);
  m = t.match(/^(?:MJD\s*)?([5-6]\d{4}(?:\.\d+)?)$/i);
  if (m) return (parseFloat(m[1]) - 40587) * DAY;
  m = t.match(/^(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?\s*(?:\(?UTC?\)?)?$/);
  if (m && nearMs != null) {
    const day = Math.floor(nearMs / DAY) * DAY, c = clock(m[1], m[2], m[3]);
    return [day - DAY + c, day + c, day + DAY + c].reduce((a, b) => (Math.abs(b - nearMs) < Math.abs(a - nearMs) ? b : a));
  }
  return null;
}

/** The interval a row's `time` names: a range ("A to B", "A - B") gives both ends; one instant gives start = end. */
export function absoluteSpan(time: string | null | undefined, nearMs: number | null): { start: number; end: number } | null {
  if (!time || typeof time !== 'string') return null;
  const parts = time.split(/\s+(?:to|until|-|–)\s+/);
  if (parts.length === 2) {
    const a = instant(parts[0], nearMs);
    if (a != null) {
      // "2026-10-08 04:57:06 to 05:41:53 UTC": the end has no date; date it from the start.
      const b = instant(parts[1], a);
      return { start: a, end: b != null && b >= a ? b : a };
    }
  }
  const t = instant(time, nearMs);
  return t == null ? null : { start: t, end: t };
}

/** The instant a row's `time` names; a range gives its START (time_since_trigger_s's convention in extraction). */
export function absoluteTime(time: string | null | undefined, nearMs: number | null): number | null {
  return absoluteSpan(time, nearMs)?.start ?? null;
}

// ── Triggers ───────────────────────────────────────────────────────────────────────────────

/** A trigger time stated in one of the event's circulars. */
export interface Trigger { mission: string; label: string; ms: number; circular: number | null }

/** Instrument words → mission, for "after the SVOM trigger" and for naming who triggered. Order matters: the
 *  first match in a sentence wins, so instruments come before their missions. */
const MISSIONS: Array<[RegExp, string, string]> = [
  [/\bECLAIRs\b/i, 'SVOM', 'SVOM/ECLAIRs'], [/\bGRM\b/, 'SVOM', 'SVOM/GRM'], [/\bSVOM\b/, 'SVOM', 'SVOM'],
  [/\bEP[-/ ]?WXT\b|\bWide-field X-ray Telescope\b/i, 'EP', 'EP-WXT'], [/\bEP[-/ ]?FXT\b/i, 'EP', 'EP-FXT'], [/\bEinstein Probe\b|\bEP\b/, 'EP', 'EP'],
  [/\bGBM\b|Gamma-ray Burst Monitor/i, 'Fermi', 'Fermi/GBM'], [/\bLAT\b/, 'Fermi', 'Fermi/LAT'], [/\bFermi\b/, 'Fermi', 'Fermi'],
  [/\bBAT\b|Burst Alert Telescope/i, 'Swift', 'Swift/BAT'], [/\bSwift\b/, 'Swift', 'Swift'],
  [/\bGECAM/i, 'GECAM', 'GECAM'], [/\bKonus/i, 'Konus', 'Konus-Wind'], [/\bINTEGRAL\b|\bSPI-ACS\b|\bIBIS\b/, 'INTEGRAL', 'INTEGRAL'],
  [/\bMAXI\b/, 'MAXI', 'MAXI'], [/\bNuSTAR\b/, 'NuSTAR', 'NuSTAR'], [/\bAstroSat\b|\bCZTI\b/i, 'AstroSat', 'AstroSat/CZTI'],
  [/\bHXMT\b/i, 'HXMT', 'Insight-HXMT'], [/\bGlowbug\b/i, 'Glowbug', 'Glowbug'], [/\bGRBAlpha\b/i, 'GRBAlpha', 'GRBAlpha'],
];
function missionOf(text: string): { mission: string; label: string } | null {
  // The first instrument named ("SVOM/ECLAIRs" → ECLAIRs, not just SVOM); a bare mission only when no instrument is.
  let best: { at: number; mission: string; label: string; specific: boolean } | null = null;
  for (const [re, mission, label] of MISSIONS) {
    const m = re.exec(text);
    if (!m) continue;
    const specific = label !== mission;
    if (!best || (specific && !best.specific) || (specific === best.specific && m.index < best.at)) best = { at: m.index, mission, label, specific };
  }
  return best && { mission: best.mission, label: best.label };
}

const circularNumber = (alertKey: string | null | undefined): number | null => {
  const m = String(alertKey ?? '').match(/^GCN-(\d+)$/);
  return m ? +m[1] : null;
};
const bodyOf = (raw: string) => raw.replace(/^[\s\S]*?\nFROM:[^\n]*\n/, '').replace(/\s+/g, ' ');

/** The trigger a circular announces, from its first "At <time>, X triggered" / "X triggered ... at <time>" sentence.
 *  "N sec after trigger time at <time>" (MASTER) is an observation time and does not match: it needs "triggered". */
export function triggerOf(raw: string, alertKey: string | null, nearMs: number | null): Trigger | null {
  const body = bodyOf(raw ?? '');
  for (const sentence of body.split(/(?<=\.)\s+(?=[A-Z])/)) {
    if (!/\btriggered\b/i.test(sentence)) continue;
    let when: string | null = null;
    let m = sentence.match(/\bAt\s+([^,;]{4,60}?)\s*(?:\([^)]*\))?\s*,[^.]*?\btriggered\b/);
    if (m) when = m[1];
    else if ((m = sentence.match(/\btriggered\b[^.]{0,120}?\bat\s+(\d{4}-\d{2}-\d{2}[T ]\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?)/i))) when = m[1];
    if (!when) continue;
    const ms = instant(when.replace(/\s*\(?UTC?\)?\s*$/i, ''), nearMs);
    const who = missionOf(sentence);
    if (ms == null || !who) continue;
    return { ...who, ms, circular: circularNumber(alertKey) };
  }
  return null;
}

/** Every trigger the event's circulars announce, at most one per circular, in circular order. */
export function eventTriggers(circulars: Array<{ alertKey: string | null; raw: string | null | undefined }>, t0: string | null | undefined): Trigger[] {
  const near = t0 ? Date.parse(t0) : NaN;
  const out: Trigger[] = [];
  for (const c of circulars) {
    const t = c.raw ? triggerOf(c.raw, c.alertKey, Number.isFinite(near) ? near : null) : null;
    // A "trigger" a day or more from t0 belongs to another event the circular mentions.
    if (t && (!Number.isFinite(near) || Math.abs(t.ms - near) < DAY)) out.push(t);
  }
  return out.sort((a, b) => (a.circular ?? Infinity) - (b.circular ?? Infinity));
}

const NAMED_TRIGGER = /after\s+(?:the\s+)?([A-Za-z][\w/-]*(?:\s+[A-Z][\w/-]*)?)\s+(?:trigger|T0|T_0|detection)\b/gi;

/** The trigger a circular counts from: the one it names ("after the SVOM trigger") among the triggers of the
 *  circulars it cites, else that mission's first announced trigger; with no name, the first cited circular
 *  that announced a trigger (or its own announcement). Null when unknown. `rowText`: the row's time / quote,
 *  checked first (one circular can count from two triggers). */
export function referenceTrigger(raw: string | null | undefined, alertKey: string | null, triggers: Trigger[], rowText = ''): Trigger | null {
  if (!triggers.length) return null;
  const body = bodyOf(raw ?? '');
  const cited = [...body.matchAll(/\bGCN(?:\s+Circ(?:ular)?\.?)?\s*#?\s*(\d{4,6})\b/gi)].map((m) => +m[1]);
  const own = circularNumber(alertKey);
  const byCircular = (n: number) => triggers.find((t) => t.circular === n) ?? null;
  const named = (text: string): string | null => {
    for (const m of text.matchAll(NAMED_TRIGGER)) { const w = missionOf(m[1]); if (w) return w.mission; }
    return null;
  };
  const mission = named(rowText) ?? named(body);
  if (mission) {
    for (const n of cited) { const t = byCircular(n); if (t?.mission === mission) return t; }
    if (own != null) { const t = byCircular(own); if (t?.mission === mission) return t; }
    return triggers.find((t) => t.mission === mission) ?? null;
  }
  if (own != null && byCircular(own)) return byCircular(own);
  for (const n of cited) { const t = byCircular(n); if (t) return t; }
  return null;
}

// ── Time since t0 ──────────────────────────────────────────────────────────────────────────

/** Beyond this, a disagreement with the reported time is a wrong date (in the row's time or in the
 *  reported figure, which can't be told apart), not another trigger: 232 rows over 1 h on 2026-12-01,
 *  e.g. EP260210a "2026-02-11 14:49:07" for a figure of +4.5 h. Those keep the reported value, unless the
 *  gap is one of the event's trigger offsets (see `matchesTrigger`). */
const MAX_REFERENCE_SHIFT_S = 3600;
/** A trigger further than this from t0 is not used to move or accept times: real offsets between an event's
 *  triggers are minutes to ~1 h (EP-WXT 4,030 s after GRM for GRB 261007A); beyond that the record's t0 itself is
 *  suspect (EP260316a: t0 exactly 8 h after EP-WXT's trigger, a Beijing-time t0) and moving rows would spread it. */
const MAX_TRIGGER_OFFSET_S = 3 * 3600;

/** A gap equal to a trigger's offset from t0 (within 1 % of the reported time, at least 60 s: reported figures
 *  are rounded, "4.37 h") means the row counted from that trigger and the UTC time is right. */
function matchesTrigger(gapS: number, reported: number, t0ms: number, triggers: Trigger[]): boolean {
  const tol = Math.max(60, Math.abs(reported) * 0.01);
  return triggers.some((t) => {
    const off = (t.ms - t0ms) / 1000;
    return Math.abs(off) > MAX_REFERENCE_SHIFT_S && Math.abs(off) <= MAX_TRIGGER_OFFSET_S && Math.abs(gapS - off) <= tol;
  });
}

export interface SinceT0 {
  s: number | null; reported: number | null;
  /** utc: from the row's absolute time; reported_shifted: the reported figure moved from the circular's trigger to t0. */
  basis: 'utc' | 'reported' | 'reported_shifted' | null;
  /** The trigger a shifted figure counted from, e.g. "SVOM/ECLAIRs 2026-10-07T05:42:03Z (GCN 45824)". */
  reference?: string;
  /** Seconds added to reach the middle of the exposure: the row's time is its start (+) or end (−). */
  mid_shift_s?: number;
}

/** A row's time fields that matter here. time_refers_to / exposure_s: extraction v11 (start, mid or end of the
 *  exposure); a start or end time moves to the middle by half the exposure (WINTER 45832: a 15×120 s stack whose
 *  start was used; the source faded 0.5 mag within it). */
export interface TimedRow {
  time?: string | null; time_since_trigger_s?: number | null; time_since_trigger_end_s?: number | null;
  time_refers_to?: string | null; exposure_s?: number | null;
}
export interface TimeContext { triggers: Trigger[]; reference: Trigger | null }

const round1 = (x: number) => Math.round(x * 10) / 10;

/** Seconds from the record's t0, from the row's absolute time when it has one; else as reported, moved to t0 when
 *  `ctx.reference` (the circular's trigger, from `referenceTrigger`) is known. */
export function sinceT0(row: TimedRow, t0: string | null | undefined, ctx?: TimeContext | null): SinceT0 {
  const r = clockTime(row, t0, ctx);
  const exp = typeof row.exposure_s === 'number' && row.exposure_s > 0 ? row.exposure_s : null;
  let sign = row.time_refers_to === 'start' ? 1 : row.time_refers_to === 'end' ? -1 : 0;
  // A "mid" label can belong to the other column: MASTER tables give "Tmid-T0" (mid) beside "Date Time" (start), and
  // v11 labelled the start clock time "mid" (GCN 28018: 18:12:39 = T+590 s, Tmid-T0 620, 60 s). When the clock time
  // sits half an exposure before the stated time since trigger, it is the start.
  if (sign === 0 && row.time_refers_to === 'mid' && exp != null && r.basis === 'utc' && r.reported != null && r.s != null) {
    const d = r.reported - r.s;
    if (Math.abs(d - exp / 2) <= Math.max(2, 0.1 * exp)) sign = 1;
  }
  if (r.s == null || exp == null || sign === 0) return r;
  // Only a single instant moves: a range already gives its mid-point (utc), and a reported interval has its end.
  const instant = r.basis === 'utc' ? !/\s(?:to|until|-|–)\s/.test(String(row.time ?? '')) : row.time_since_trigger_end_s == null;
  if (!instant) return r;
  const shift = sign * exp / 2;
  return { ...r, s: round1(r.s + shift), mid_shift_s: shift };
}

function clockTime(row: TimedRow, t0: string | null | undefined, ctx?: TimeContext | null): SinceT0 {
  const reported = typeof row.time_since_trigger_s === 'number' ? row.time_since_trigger_s : null;
  const t0ms = t0 ? Date.parse(t0) : NaN;
  if (!Number.isFinite(t0ms)) return { s: reported, reported, basis: reported != null ? 'reported' : null };
  const span = absoluteSpan(row.time ?? null, t0ms);
  if (span) {
    const startS = (span.start - t0ms) / 1000, endS = (span.end - t0ms) / 1000;
    const s = round1((startS + endS) / 2); // a range's mid-point (COLIBRÍ 45848: 04:57:06-05:41:53)
    // The reported figure may be the range's start, mid or end; any of them within the hour agrees.
    const gap = reported == null ? 0 : reported < startS ? startS - reported : reported > endS ? reported - endS : 0;
    const plausible = reported != null
      ? gap <= MAX_REFERENCE_SHIFT_S || matchesTrigger(s - reported, reported, t0ms, ctx?.triggers ?? [])
      // With nothing reported to compare, a time more than 30 d before t0 or a year after is a typo
      // (GRB 260310A: "2025-03-13" for a March 2026 burst); pre-event reference images are days before.
      : s >= -30 * 86400 && s <= 365 * 86400;
    if (plausible) return { s, reported, basis: 'utc' };
  }
  const ref = ctx?.reference;
  if (reported != null && ref) {
    const shift = (ref.ms - t0ms) / 1000;
    // Under 10 s is a trigger time rounded to the second against t0's fraction: not worth moving a reported figure.
    if (Math.abs(shift) >= 10 && Math.abs(shift) <= MAX_TRIGGER_OFFSET_S) {
      return { s: round1(reported + shift), reported, basis: 'reported_shifted',
        reference: `${ref.label} ${new Date(ref.ms).toISOString().replace('.000Z', 'Z')}${ref.circular ? ` (GCN ${ref.circular})` : ''}` };
    }
  }
  return { s: reported, reported, basis: reported != null ? 'reported' : null };
}

/** For one event: a function giving each row's time since t0 with its circular's trigger context.
 *  `circulars`: the event's circulars (alertKey + raw text). */
export function eventTimes(t0: string | null | undefined, circulars: Array<{ alertKey: string | null; raw: string | null | undefined }>) {
  const triggers = eventTriggers(circulars, t0);
  const raws = new Map(circulars.map((c) => [c.alertKey, c.raw ?? '']));
  const refs = new Map<string | null, Trigger | null>();
  return (row: TimedRow & { quote?: string | null }, alertKey: string | null): SinceT0 => {
    const rowText = `${row.time ?? ''} ${row.quote ?? ''}`;
    // A row naming its own trigger gets it; otherwise the circular's (cached).
    let reference: Trigger | null;
    if ([...rowText.matchAll(NAMED_TRIGGER)].some((m) => missionOf(m[1]))) reference = referenceTrigger(raws.get(alertKey), alertKey, triggers, rowText);
    else {
      if (!refs.has(alertKey)) refs.set(alertKey, referenceTrigger(raws.get(alertKey), alertKey, triggers));
      reference = refs.get(alertKey) ?? null;
    }
    return sinceT0(row, t0, { triggers, reference });
  };
}

// ── Limits a detection contradicts ─────────────────────────────────────────────────────────

/** A band's letter for same-band comparison: "SDSS r'", "r-SDSS", "VT_R", "Rc" → "r"; unfiltered / clear / C / CR /
 *  L(uminance) count as r (CCDs peak near R: MASTER's C limits beside KAIT's "clear (roughly R)", GRB 261007A);
 *  unknown → null. */
function bandLetter(band: string | null | undefined): string | null {
  const raw = String(band ?? '').trim().toLowerCase();
  if (/^(?:c|cr|l|lum|luminance|clear|unfiltered|open|none)\b|^clear\b|unfiltered/.test(raw)) return 'r';
  const b = raw.replace(/sdss|pan-?starrs|ps1|ztf|vt_|-|_|'|′|\s/g, '');
  const m = b.match(/^([ugrizyjhkbv])(?:c|s)?$/);
  return m ? m[1] : null;
}
/** UV bands: a UV limit far fainter than an optical detection can be real (dust, or Lyman absorption at high z). */
const UV_BAND = /^(?:uvw[12]|uvm2|w[12]|m2|u|uvot\s*u|white)$/i;

/** Upper limits (magnitudes) fainter than a detection of the source at a comparable time: a limit can't be fainter
 *  than what was seen, so these are the frame's depth, not a limit on the source (MASTER GCN 45835: "upper limits"
 *  to 21.4 mag at 05:54 from frames centred ~19′ away, while KAIT / ZTF measured 16.5-17.2; and tables whose
 *  "lim" column, the frame depth, was stored as a limit next to the detection in the same row, e.g. AZT-33IK).
 *  Contradicted when limit > detection + 1 mag (same band; 2.5 across bands) + 6.25 |log10(t_limit / t_detection)|
 *  (decay up to F ∝ t^-2.5 between the two times, at most a factor 10 apart; a later detection only within a
 *  factor 2, the source may have been rising), both after t0, same named object. UV limits are not judged. Returns the indices of such limits,
 *  with the detection that contradicts each. Checked on 206 events (2026-12-10). */
export function contradictedLimits(rows: Array<{ quantity?: string | null; kind?: string | null; value?: number | null; s: number | null; band?: string | null; object_name?: string | null; label?: string }>):
  Map<number, { detection: number; mag: number; label?: string }> {
  const out = new Map<number, { detection: number; mag: number; label?: string }>();
  // An apparent magnitude: an absolute one (-22.7) or a redshift stored as a magnitude (0.6) is not a detection to judge by.
  const apparent = (v: unknown): v is number => typeof v === 'number' && v >= 5 && v <= 30;
  const dets = rows.map((r, i) => ({ r, i })).filter(({ r }) => r.quantity === 'magnitude' && r.kind === 'detection' && apparent(r.value) && r.s != null && r.s > 0);
  rows.forEach((r, i) => {
    if (r.quantity !== 'magnitude' || r.kind !== 'upper_limit' || !apparent(r.value) || r.s == null || r.s <= 0) return;
    if (UV_BAND.test(String(r.band ?? '').trim())) return;
    const near = dets.filter(({ r: d }) => {
      const span = Math.abs(Math.log10((r.s as number) / (d.s as number)));
      // Same object when both name one (a GW event has many candidates); times within a factor of 10.
      if (span > 1 || (r.object_name && d.object_name && r.object_name !== d.object_name)) return false;
      // A detection after the limit says less: the source may have been rising (EP260321a: i 16.4 at 6.5 d after
      // limits of 23.8 at 0.7 d). Only within a factor of 2 in time.
      if ((d.s as number) > (r.s as number) && span > Math.log10(2)) return false;
      // 1 mag within one band; 2.5 across bands (a red or high-z afterglow is much fainter in the blue: GRB 260208B
      // VT_B > 23.5 beside VT_R 22.3 is a real limit).
      const same = bandLetter(r.band) != null && bandLetter(r.band) === bandLetter(d.band);
      return (r.value as number) > (d.value as number) + (same ? 1 : 2.5) + 6.25 * span;
    });
    if (!near.length) return;
    const brightest = near.reduce((a, b) => ((b.r.value as number) < (a.r.value as number) ? b : a));
    out.set(i, { detection: brightest.i, mag: brightest.r.value as number, label: brightest.r.label });
  });
  return out;
}
