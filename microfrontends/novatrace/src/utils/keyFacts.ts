/* The handful of numbers a researcher looks for first, beside the model-written summary.
 *
 * Every fact is a value already on the page, taken from structured data, never from the summary text:
 * burst properties (observations v3, object "prompt"), the event's best position, and its energetics
 * (E_iso / redshift chosen per event, NovaTrace event_engine/lib/energetics.ts). Each keeps the
 * circular it came from.
 *
 * A GRB always shows the same rows, in the order Pawan Tiwari asked for (2026-11-09): trigger time,
 * position, redshift, T90, fluence, peak flux, each with its energy band; a value nobody reported
 * reads "not reported" instead of disappearing. Epeak and E_iso follow when reported. Other kinds
 * show trigger time and position always, the rest when reported.
 */
import { burstProperties, CATALOG_LABEL, fmtNormalised, fmtObservationValue, type CatalogValues, type Observation, type ObservationRow } from './observations';
import type { RedshiftReport, RuledOutValue } from './redshift';
import { utcSecond } from '@shared/utils/time';

export interface KeyFact {
  id: string;
  label: string;
  value: string;
  /** Who reported it ("BAT", "Swift-XRT"), shown muted after the value. */
  by?: string | null;
  /** The circular to open for it. */
  alertKey?: string | null;
  /** How many other values the event's circulars report for it (Burst properties lists them all). */
  more?: number;
  /** Long values (a position) take a whole row in the phone grid. */
  wide?: boolean;
  /** Energy band or filter the value is for ("10-1000 keV"): GBM and BAT fluences differ by band. */
  band?: string | null;
  /** Nobody reported it; the row stays so its absence is explicit. */
  missing?: boolean;
}

/** Chosen per event by the event engine; absent until the API with energetics is deployed. */
export interface Energetics {
  eiso: { value: number; log10: number; alertKey: string; instrument: string | null; assumedRedshift: number | null } | null;
  redshift: { value: number; kind: string; alertKey: string; instrument: string | null; method: string | null; tentative?: boolean | null } | null;
  epeakRest: { value: number; alertKey: string; instrument: string | null; derived?: string } | null;
  /** Values set aside: not the event's (a ruled-out candidate's host redshift, an E_iso computed at it). */
  ruledOut?: RuledOutValue[];
  /** A line under the value naming another circular's value it conflicts with, muted, with that circular's link. */
  note?: { text: string; alertKey: string } | null;
  /** Bounds and photometric estimates ("5 < z < 6", "z ≈ 5"), never the event's redshift; absent on older records. */
  redshiftConstraints?: RedshiftConstraint[];
}

/** NovaTrace event_engine/lib/associations.ts redshiftConstraints. */
export interface RedshiftConstraint {
  text: string;
  kind: 'range' | 'lower_limit' | 'upper_limit' | 'estimate';
  lower: number | null; upper: number | null; value: number | null;
  of: 'event' | 'counterpart' | 'host';
  method: string | null; origin: string | null;
  alertKey: string; quotes: string[];
  /** A spectroscopic redshift from a later circular that this constraint excludes (GRB 070508: z > 3.5 in GCN 6389,
   *  z = 0.82 in GCN 6398 a day later). Absent on older records. */
  contradictedBy?: SpectroscopicZ;
  /** The same from an earlier circular: the two disagree. */
  conflictsWith?: SpectroscopicZ;
}

export interface SpectroscopicZ { value: number; alertKey: string; method: string; date: string; tentative: boolean }

/** A muted line under a constraint, with the circular to open: "contradicted by z = 0.82 (spectroscopic, tentative),
 *  9 May 2007". Null when the constraint carries neither label, or a malformed one. */
export function constraintNote(k: Pick<RedshiftConstraint, 'contradictedBy' | 'conflictsWith'>): { text: string; alertKey: string } | null {
  const s = k.contradictedBy ?? k.conflictsWith;
  if (!s || typeof s.value !== 'number' || typeof s.alertKey !== 'string') return null;
  const how = ['spectroscopic', s.tentative ? 'tentative' : null].filter(Boolean).join(', ');
  const d = Date.parse(s.date ?? '');
  const when = Number.isFinite(d) ? `, ${new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}` : '';
  return { text: `${k.contradictedBy ? 'contradicted by' : 'disagrees with'} z = ${s.value} (${how})${when}`, alertKey: s.alertKey };
}

const CONSTRAINT_METHOD: Record<string, string> = {
  photometric: 'photometric', catalog_photz: 'catalogue photo-z', catalog_specz: 'catalogue spec-z',
  spectroscopic_fine_structure: 'spectroscopic', spectroscopic_absorption: 'spectroscopic', spectroscopic_emission: 'spectroscopic',
  spectroscopic_dropout: 'spectroscopic', spectroscopic_unspecified: 'spectroscopic',
};

/** "tentative, photometric": how firm a constraint is, for the muted line under it. */
export const constraintBy = (k: Pick<RedshiftConstraint, 'method'>) =>
  ['tentative', k.method ? CONSTRAINT_METHOD[k.method] : null].filter(Boolean).join(', ');

/** The record's constraints, tolerating records without the field or with stray entries. */
export const redshiftConstraintsOf = (e: { redshiftConstraints?: unknown } | null | undefined): RedshiftConstraint[] =>
  (Array.isArray(e?.redshiftConstraints) ? e!.redshiftConstraints as RedshiftConstraint[] : [])
    .filter((k) => k && typeof k.text === 'string' && typeof k.alertKey === 'string');

interface CircularLike { alertKey: string; date: string; data?: { observations?: { rows?: ObservationRow[] } } }

const PROMPT_FACTS: { id: string; label: string; grb: boolean }[] = [
  { id: 'duration', label: 'T90', grb: true },
  { id: 'fluence', label: 'Fluence', grb: true },
  { id: 'peak_flux', label: 'Peak flux', grb: true },
  { id: 'epeak', label: 'Epeak', grb: false },
];

const missing = (id: string, label: string, wide = false): KeyFact => ({ id, label, value: 'not reported', missing: true, wide });

/** "2026-10-17 16:05:05 UTC". */
const fmtTrigger = (iso: string) => `${utcSecond(iso)} UTC`;

/** A unit that carries its own power of ten ("1e-07 erg/cm^2") reads better normalised ("5.10 × 10⁻⁷ erg/cm2");
 *  otherwise the value as reported, with its error. */
const factValue = (o: Observation) =>
  (/\d\s*e[-+]?\d|10\s*\^/i.test(o.unit ?? '') && fmtNormalised(o)) || fmtObservationValue(o);

/** One value per property: a burst catalogue's (measured the same way for every burst) over a
 *  circular's, a detection over a limit, a refined analysis over a first look, then the latest. */
function pickProperty(rows: Observation[]): Observation | null {
  const score = (o: Observation) => (o.source === 'catalog' ? 4 : 0) + (o.kind === 'detection' ? 2 : 0) + (o.analysis === 'refined' ? 1 : 0);
  return rows.reduce<Observation | null>((best, o) =>
    !best || score(o) > score(best) || (score(o) === score(best) && Date.parse(o.date) >= Date.parse(best.date)) ? o : best, null);
}

const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
const sci = (v: number) => {
  const e = Math.floor(Math.log10(Math.abs(v)));
  return `${(v / 10 ** e).toFixed(2)} × 10${String(e).replace(/./g, c => SUP[c] ?? c)}`;
};

export function keyFacts({ circulars, catalogs, position, redshifts, energetics, t0, triggeredBy, kind, sky }: {
  circulars: CircularLike[];
  catalogs?: CatalogValues[];
  position: { text: string; by: string | null; alertKey: string | null } | null;
  redshifts: RedshiftReport[];
  energetics: Energetics | null | undefined;
  t0: string | null;
  triggeredBy: string | null;
  kind: string;
  /** False for triggers not from the sky (TGF, particles): no position to report. */
  sky: boolean;
}): KeyFact[] {
  const grb = kind === 'grb';
  const facts: KeyFact[] = [];
  facts.push(t0 ? { id: 't0', label: 'Trigger time', value: fmtTrigger(t0), by: triggeredBy, wide: true } : missing('t0', 'Trigger time', true));
  if (position) facts.push({ id: 'position', label: 'Position (J2000)', value: position.text, by: position.by, alertKey: position.alertKey, wide: true });
  else if (sky) facts.push(missing('position', 'Position (J2000)', true));

  const z = energetics?.redshift;
  const zRuledOut = (energetics?.ruledOut ?? []).filter((r) => !r.quantity || r.quantity === 'redshift');
  if (z) {
    const value = `${z.kind === 'upper_limit' ? '< ' : z.kind === 'lower_limit' ? '> ' : ''}${z.value}${z.tentative ? ' (tentative)' : ''}`;
    facts.push({ id: 'redshift', label: 'Redshift', value, by: z.method === 'spectroscopic' ? 'spectroscopic' : z.method === 'photometric' ? 'photometric' : null, alertKey: z.alertKey });
  } else if (redshifts.length) {
    facts.push({ id: 'redshift', label: 'Redshift', value: redshifts[0].display, alertKey: redshifts[0].alertKey, more: redshifts.length - 1 });
  } else if (zRuledOut.length) {
    // Every reported value was set aside (GRB 260607A: 0.126 and 0.111 are the host of AT2026ong, ruled out in GCN 44876).
    const last = zRuledOut[zRuledOut.length - 1];
    facts.push({ id: 'redshift', label: 'Redshift', value: `none: ${[...new Set(zRuledOut.map((r) => r.value))].join(', ')} ruled out`, by: last.reason, alertKey: last.alertKey });
  } else if (grb) {
    facts.push(missing('redshift', 'Redshift'));
  }
  // Beside the redshift, never as it: what the circulars bound or estimate ("5 < z < 6", GCN 46557).
  for (const [i, k] of redshiftConstraintsOf(energetics).slice(0, 2).entries()) {
    facts.push({ id: `redshift-constraint-${i}`, label: 'Redshift constraint', value: k.text, by: constraintBy(k), alertKey: k.alertKey, note: constraintNote(k) });
  }

  const props = burstProperties(circulars, catalogs);
  for (const p of PROMPT_FACTS) {
    // Epeak in the burst's rest frame is a different number; the observed one is what the instruments report.
    const rows = props.filter(o => o.quantity === p.id && (o as { frame?: string | null }).frame !== 'rest');
    const o = pickProperty(rows);
    if (o) facts.push({
      id: p.id, label: p.label, value: factValue(o), band: o.band,
      by: o.source === 'catalog' ? CATALOG_LABEL[o.catalog ?? ''] ?? o.catalog : o.instrument || o.telescope,
      alertKey: o.source === 'catalog' ? null : o.alertKey, more: rows.length - 1,
    });
    else if (grb && p.grb) facts.push(missing(p.id, p.label));
  }

  const e = energetics?.eiso;
  if (e) {
    facts.push({ id: 'eiso', label: 'E_iso', value: `${sci(e.value)} erg`, by: e.instrument, alertKey: e.alertKey });
  }
  return facts;
}
