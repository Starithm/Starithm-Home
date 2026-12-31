import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FollowButton, SaveButton } from '@shared/components/events/EventActions';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Copy, Check, ExternalLink, Share2 } from 'lucide-react';
import { API_ENDPOINTS } from '@shared/lib/config';
import { imageUrls, noticeAssets } from '@novatrace/lib/eventAssets';
import { StarithmLoaderBlock } from '@shared/components/StarithmLoader';
import { CommentThread } from '@shared/components/CommentThread';
import { SignInButton, useAuth } from '@clerk/react';
import { StarithmUserButton } from '@shared/components/StarithmUserButton';
import { WatchNudge } from '@shared/components/watch/WatchNudge';
import { isWatchKind, kindSingular } from '@shared/components/watch/watch';
import { saveReturnUrl } from '@shared/lib/auth';
import {
  Page, TopBar, Crumbs, BrandMark, TopActions, GhostButton,
  Shell, Rail, RailHead, RailLink, RailCount, RailFoot, RailFootHead, RailPrompt,
  RailPromptCta, RailNote, Content,
  MetaRow, SigPill, Kind, Headline, SubMeta,
  OriginNote,
  SectionHead, SectionNote, Card, Prose,
  FieldGrid, Field, FieldLabel, FieldValue, FieldHint,
  Muted,
  Row, Stack, Topic, Phase, PayloadWrap, PayloadTable,
  Tabs, Tab, CircCard, CircHead, Chip, CircBody,
  MeasureTable, TableWrap, Table, RawText, InlineActions,
  Cite, CiteLabel, Empty, Figures, Figure,
  UrlList, UrlLink, MiniLabel, CircFacility,
  MetaLine, TableHead, Disclaimer, SIGNIFICANCE, LocBlock, LocRow, LocStar,
  RedshiftPill, RedshiftNote, TriggerCards, TriggerName,
  KindTag, TimeGrid, CircTagLine, CircChips, CircSummaryCell, ValuesButton, ValuesPopup, HeadlineLede, Media, MediaPanel,
} from '../styled_pages/EventRecord.styled';
import { eventRedshifts, needsLabel, readRedshift, withoutRuledOut } from '../utils/redshift';
import { EventCounterparts, counterpartsCount, type Counterparts, type Reported } from '../components/EventCounterparts';
import { eventLocalisations, bestLocalisation, instrumentsSeen, type Localisation, type PositionRow, type PositionSource } from '../utils/localisations';
import { RecordSection, SectionToggle, SectionsProvider, useSections } from '../components/RecordSection';
import { EventObservations } from '../components/EventObservations';
import { EventLightCurve, type LightCurve } from '../components/EventLightCurve';
import { EventOpticalLightCurve, type OpticalCurve } from '../components/EventOpticalLightCurve';
import { AskAfterglow, type AfterglowFit } from '../components/AskAfterglow';
import { EventIceCat } from '../components/EventIceCat';
import { EventBurstProperties } from '../components/EventBurstProperties';
import { EventSourceProperties } from '../components/EventSourceProperties';
import { EventKeyFacts } from '../components/EventKeyFacts';
import { EventAsk } from '../components/EventAsk';
import { SkyCutoutFigure } from '../components/SkyCutout';
import { SKY_CUTOUT_MAX_ERR_DEG } from '@novatrace/lib/skyCutouts';
import { keyFacts, type Energetics } from '../utils/keyFacts';
import { circularLabel, photometryPoints, shownObservations, burstProperties, type CatalogValues, type ObservationRow } from '../utils/observations';
import { swiftLinks } from '../utils/swift';
import { utcLong } from '@shared/utils/time';

/* Types mirror GET /api/public/events/:canonicalId exactly — no fields beyond it. */
interface Notice {
  id: string; topic: string; sourceName?: string | null; phase: string | null; t0: string | null;
  producedAt: string | null; raDeg: number | null; decDeg: number | null;
  posErrorDeg: number | { radius?: number; type?: string } | null;
  classification: Record<string, number> | null;
  links: Record<string, any> | null; payload: Record<string, any> | null;
}
interface Circular {
  alertKey: string; event: string; summary: string; date: string;
  data?: {
    authors?: { authors?: string[]; institutions?: string[] };
    basic_data?: Record<string, any>;
    measurements?: Record<string, any>;
    telescopes?: { facilities?: string[]; telescopes?: string[]; instruments?: string[] };
    raw?: string;
    urls?: string[];
    positions?: { version: number; rows: PositionRow[] };
    observations?: { version: number | null; rows?: ObservationRow[] };
  };
  tags?: string[];
}
interface PublicEvent {
  canonicalId: string; alertKind: string; sourceName: string | null; t0: string | null;
  /* Absent until the API with circular positions (NovaTrace #105) is deployed. */
  primaryName?: string | null;
  /** The standard name (GRB 261017A), else a name-like alias, else the id (NovaTrace #140). */
  name?: string;
  raDeg: number | null; decDeg: number | null;
  posErrorDeg: number | { radius?: number; type?: string } | null;
  /* Where the event engine took the position from (notice or circular); null before re-materialising. */
  positionSource?: PositionSource | null;
  /* E_iso / redshift / rest-frame Epeak chosen per event (NovaTrace #116); absent before that API. */
  energetics?: Energetics | null;
  /** Not from space, per GBM's class of the trigger (NovaTrace event_engine/lib/origin.ts); null otherwise. */
  origin?: Origin | null;
  originEvidence?: { notice: string; topic: string | null; class: string; prob: number | null }
    | { circular: string; subject: string } | null;
  /* The burst's own values from burst catalogues (GBM; NovaTrace #122); absent before that API. */
  catalogValues?: CatalogValues[];
  lightCurves?: LightCurve[];
  noticeCount: number; circularCount: number;
  aiSummary: { headline: string; significance: string; details: string; generatedAt: string } | null;
  notices: Notice[];
  circulars: Circular[];
  /* Absent until the API with counterparts is deployed. */
  crossMatch?: Counterparts['crossMatch'];
  optical?: Counterparts['optical'];
  catalog?: Counterparts['catalog'];
  /* One page per burst (cross-match group). On the group's main event: every matched trigger and
     all their notices, oldest first. On another member: the main event. Absent before that API. */
  group?: { triggers: GroupTrigger[]; notices: (Notice & { canonicalId: string })[] } | null;
  /** The id asked for, when that trigger was merged into this record (the URL then moves here). */
  mergedFrom?: string | null;
  /** 'retracted' when its team withdrew it (a GW Retraction notice, or a circular saying the trigger is not real);
      the page stays, lists leave it out. retraction names the circular when one did it (NovaTrace retraction.ts). */
  status?: 'active' | 'retracted' | 'superseded' | null;
  retraction?: { alertKey: string; subject: string } | null;
  /** The address was one of the event's names, not its id (API alias lookup). */
  requestedAs?: string | null;
  /** A counterpart's more precise position (e.g. an optical afterglow candidate), kept beside the event's own
   *  (event engine selectCounterpartPosition). Absent before that API. */
  /** What the circulars reported, one entry per object (NovaTrace event engine counterparts.ts). */
  reportedCounterparts?: Reported | null;
  counterpartPosition?: { raDeg: number; decDeg: number; radius: number; status: 'candidate' | 'reported';
    instrument: string | null; alertKey: string; quote: string | null; separationDeg: number | null; reports: number } | null;
  partOf?: { canonicalId: string; name: string; noticeCount: number; circularCount: number; instruments: string[] } | null;
}

type TimelineItem =
  | { kind: 'notice'; at: string | null; notice: Notice & { canonicalId?: string } }
  | { kind: 'circular'; at: string | null; circular: Circular };

interface GroupTrigger {
  canonicalId: string; name: string; sourceName: string | null; t0: string | null; noticeCount: number;
  match: { method: string | null; confidence: number | null; fap: number | null; viaName: string | null } | null;
}

/* Offset of a trigger from the burst's T0: "T0", "+0.96 s", "−0.10 s". */
function triggerOffset(t0: string | null, at: string | null): string {
  if (!t0 || !at) return '—';
  const s = (new Date(at).getTime() - new Date(t0).getTime()) / 1000;
  if (s === 0) return 'T0';
  const a = Math.abs(s);
  return `${s > 0 ? '+' : '−'}${a < 100 ? a.toFixed(2) : Math.round(a)} s`;
}

function matchLabel(m: GroupTrigger['match']): string {
  if (!m) return 'this record';
  return [m.method, m.confidence != null ? `${Math.round(m.confidence * 100)}%` : null,
    m.fap != null ? `FAP ${(m.fap * 100).toFixed(3)}%` : null, m.viaName ? `via ${m.viaName}` : null]
    .filter(Boolean).join(' · ');
}

/* posErrorDeg is jsonb ({radius,type}); older rows are plain numbers. */
function posErrorRadius(v: unknown): number | null {
  if (v == null) return null;
  const raw = typeof v === 'object' ? (v as any).radius : v;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function fmtCoord(value: number, type: 'ra' | 'dec'): string {
  const v = Number(value);
  if (type === 'ra') {
    const h = Math.floor(v / 15), m = Math.floor((v % 15) * 4), s = ((v % 15) * 4 - m) * 60;
    return `${h}h ${m}m ${s.toFixed(1)}s`;
  }
  const sign = v >= 0 ? '+' : '-', a = Math.abs(v);
  const d = Math.floor(a), m = Math.floor((a % 1) * 60), s = ((a % 1) * 60 - m) * 60;
  return `${sign}${d}° ${m}' ${s.toFixed(1)}"`;
}

/* Titled by its name, as researchers cite it (Pawan Tiwari, 2026-11-09: "GRB 261017A", not a
 * generated headline). Before the API sends `name`, the old order: headline, then primary name. */
const eventTitle = (e: { name?: string; primaryName?: string | null; canonicalId: string; aiSummary: { headline: string } | null }) =>
  e.name || e.primaryName || e.aiSummary?.headline || e.canonicalId;

/** Offset from T0, e.g. "T+2:22:55". */
function tPlus(t0: string | null, at: string | null): string {
  if (!t0 || !at) return '—';
  const ms = new Date(at).getTime() - new Date(t0).getTime();
  if (!Number.isFinite(ms) || ms < 0) return '—';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (h >= 24) return `T+${(h / 24).toFixed(1)} d`;
  return `T+${h}:${String(m).padStart(2, '0')}`;
}

/** Error radius → a plain-language quality label. Derived, not stored. */
function quality(deg: number | null): string {
  if (deg == null) return 'unknown';
  if (deg <= 0.01) return 'precise';
  if (deg <= 0.2) return 'refined';
  if (deg <= 2) return 'coarse';
  return 'wide';
}

const fmtErr = (deg: number) =>
  deg < 0.02 ? `${(deg * 3600).toFixed(1)}″` : deg < 1 ? `${(deg * 60).toFixed(1)}′` : `${deg.toFixed(2)}°`;

/* "gcn.classic.voevent.FERMI_GBM_FIN_POS" → "FERMI_GBM_FIN_POS". */
const noticeTopic = (topic: string) => topic.replace(/^gcn\.(classic\.(voevent|text)\.|notices\.)/, '');

/* Redshift is rendered on its own, in gold — keep it out of the generic chips so
   it is not shown twice. */
const REDSHIFT_KEYS = new Set(['redshift', 'z', 'redshift_z']);

/** Scalar measurements worth surfacing as chips (nulls and tables excluded). */
/**
 * Trim absurd float precision before display. The extractor round-trips through JSON
 * floats, so a declination arrives as "24.192480555555555" — 17 significant figures for
 * a value good to about 5. Left alone it dominates the value column. Only plain decimal
 * numbers are touched; anything non-numeric passes through intact.
 */
function fmtMeasure(v: string): string {
  const t = v.trim();
  if (!/^-?\d*\.?\d+$/.test(t)) return v;
  const n = Number(t);
  if (!Number.isFinite(n)) return v;
  if ((t.split('.')[1] || '').length <= 6) return v;
  return String(Number(n.toFixed(6)));
}


/** A measurement value as text. Extraction sometimes nests objects (an exposure as
 *  [{filter, time}, …]); String() rendered those as "[object Object]". */
function measureText(v: any): string {
  if (v == null) return '';
  if (Array.isArray(v)) return v.map(measureText).filter(Boolean).join('; ');
  if (typeof v === 'object') {
    return Object.entries(v).filter(([, x]) => x != null && x !== '')
      .map(([k, x]) => `${k.replace(/_/g, ' ')} ${measureText(x)}`).join(', ');
  }
  return String(v);
}

function scalarValues(m: Record<string, any> | undefined): Array<[string, string]> {
  if (!m) return [];
  const out: Array<[string, string]> = [];
  for (const [k, v] of Object.entries(m)) {
    if (v == null || v === '' || k === 'tables') continue;
    if (REDSHIFT_KEYS.has(k)) continue;
    if (k === 'other_measurements' && typeof v === 'object') {
      for (const [ok, ov] of Object.entries(v as Record<string, any>)) {
        if (ov == null || ov === '' || REDSHIFT_KEYS.has(ok)) continue;
        const text = measureText(ov);
        if (text) out.push([ok.replace(/_/g, ' '), text]);
      }
      continue;
    }
    if (typeof v === 'object') continue;
    out.push([k.replace(/_/g, ' '), String(v)]);
  }
  return out;
}

/**
 * Every field a notice carries, flattened for display.
 *
 * The previous version dropped anything non-scalar and then took `.slice(0, 12)`,
 * so a Fermi GBM notice showed 12 of its 67 fields with no indication the rest
 * existed. Nested objects are flattened one level (`obs_support_info.moon_distance`)
 * and arrays joined, so instrument sub-structures are visible too. Nulls stay
 * hidden — "not reported" is the common case and listing them would bury the
 * fields that do carry a value.
 */
/* A notice with no position sends RA 0, Dec 0, error 0 (Fermi GBM_ALERT: Coords_String
   "unavailable/inappropriate", GRB 261007A). Printed as is, it read as a position at 0, 0. */
const PLACEHOLDER_POSITION_KEYS = /^(ra|dec|ra_dec_error|error_radius|ra_deg|dec_deg)$/i;
const hasPlaceholderPosition = (p: Record<string, any>) => Number(p.ra) === 0 && Number(p.dec) === 0;

function payloadFields(payload: Record<string, any> | null | undefined): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const placeholder = hasPlaceholderPosition(payload || {});
  if (placeholder) out.push(['position', 'none in this notice (sent as RA 0, Dec 0)']);
  for (const [k, v] of Object.entries(payload || {})) {
    if (v == null || v === '') continue;
    if (placeholder && PLACEHOLDER_POSITION_KEYS.test(k)) continue;
    if (Array.isArray(v)) {
      if (v.length) out.push([k, v.map(x => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(', ')]);
      continue;
    }
    if (typeof v === 'object') {
      for (const [ik, iv] of Object.entries(v as Record<string, any>)) {
        if (iv == null || iv === '' || typeof iv === 'object') continue;
        out.push([`${k}.${ik}`, String(iv)]);
      }
      continue;
    }
    out.push([k, String(v)]);
  }
  // Embedded binaries (an LVK notice's base64 skymap is ~100 KB) are summarised, not
  // printed: on a phone the blob filled the whole payload table.
  return out.map(([k, v]) => (v.length > 300 && /^[A-Za-z0-9+/=\s]+$/.test(v)
    ? [k, `binary data, ${Math.round((v.length * 3) / 4 / 1024)} KB (not shown)`]
    : [k, v]));
}

const fileName = (u: string) => u.split('/').pop()?.split('?')[0] || u;

const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

const toCsv = (rows: Array<Record<string, any>>) => {
  const cols = Array.from(new Set(rows.flatMap(r => Object.keys(r))));
  const esc = (s: any) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  return [cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\n');
};

/* What a trigger was when it is not a burst (NovaTrace event_engine/lib/origin.ts). GBM classifies
   every trigger, and some are not from space: their GBM "position" points at nothing, so the record
   shows no sky position or counterparts, and says why. A stellar flare is in the sky (the star is its
   counterpart), so it keeps both; its circulars said what it was. */
type Origin = 'terrestrial' | 'solar' | 'particles' | 'stellar';
const ORIGIN: Record<Origin, { kind: string; what: string; sky: boolean }> = {
  terrestrial: { kind: 'TGF', what: 'a terrestrial gamma-ray flash: gamma rays from a thunderstorm in Earth\'s atmosphere', sky: false },
  solar: { kind: 'Solar flare', what: 'a solar flare', sky: false },
  particles: { kind: 'Particles', what: 'charged particles around the spacecraft', sky: false },
  stellar: { kind: 'Stellar flare', what: 'a flare from a star', sky: true },
};

/* The extraction-accuracy article. Later measurements are published as new parts; point this at the newest. */
const ACCURACY_URL = '/blog/posts/how-accurate-is-starithm-extraction-part-2';

/* The record's order (user, 2026-12-19). A section that has nothing to show renders no element, and the
   rail lists only the ones on the page (`present`, read from the DOM once the record has rendered). */
const SECTIONS = [
  { id: 'sky', label: 'Sky and key metrics' },
  { id: 'summary', label: 'Summary' },
  { id: 'position', label: 'Position' },
  { id: 'observations', label: 'Observations' },
  { id: 'counterparts', label: 'Counterparts' },
  { id: 'afterglow', label: 'Afterglow' },
  { id: 'related', label: 'Related events' },
  { id: 'burst', label: 'Burst properties' },
  { id: 'source', label: 'Source properties' },
  { id: 'lightcurve', label: 'X-ray light curve' },
  { id: 'optical-lightcurve', label: 'Optical light curve' },
  { id: 'icecat', label: 'IceCube' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'cite', label: 'Cite' },
];

/** The event's year for its citation: from t0, else from the date in its name ("GRB 241030A" → 2024).
 *  Events built from circulars alone have no t0, and the current year was cited instead. */
function citeYear(event: { t0?: string | null; canonicalId: string }): number {
  if (event.t0) return new Date(event.t0).getUTCFullYear();
  const m = event.canonicalId.match(/(?<!\d)(\d{2})(\d{2})(\d{2})(?!\d)/);
  if (m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) return 2000 + +m[1];
  return new Date().getUTCFullYear();
}

export default function EventRecordPage(props: { canonicalId?: string }) {
  return <SectionsProvider><EventRecord {...props} /></SectionsProvider>;
}

function EventRecord({ canonicalId }: { canonicalId?: string }) {
  const { expand } = useSections();
  // The record is dark whatever the site theme; the page's own scrollbar belongs to <html>, which
  // follows the theme, so it would be a light bar beside a dark page. Restored on leaving.
  useEffect(() => {
    const root = document.documentElement;
    const before = root.style.colorScheme;
    root.style.colorScheme = 'dark';
    return () => { root.style.colorScheme = before; };
  }, []);
  const { isSignedIn } = useAuth();
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);
  const [active, setActive] = useState('summary');
  const [openNotice, setOpenNotice] = useState<Set<string>>(new Set());
  /* Figures whose image failed to load (Konus's GIFs are 404 at GCN): dropped with their count. */
  const [deadImages, setDeadImages] = useState<Set<string>>(new Set());
  const [openCirc, setOpenCirc] = useState<Set<string>>(new Set());
  const [circView, setCircView] = useState<Record<string, 'raw' | 'files'>>({});
  /* The circular whose extracted values are shown in the small popup, if any. */
  const [valuesOf, setValuesOf] = useState<string | null>(null);
  /* Sections that rendered (some have nothing to show for an event): the rail lists only these. */
  const [present, setPresent] = useState<Set<string>>(new Set(['summary']));
  const [coordFmt, setCoordFmt] = useState<'hms' | 'deg'>('hms');
  const contentRef = useRef<HTMLElement>(null);

  const navigate = useNavigate();
  const location = useLocation();
  /* A merged trigger's id (e.g. SVOM sb26102001 → KONUS_2133353561): the API answers with the current record
     and mergedFrom; the URL moves to the current id (replace, so Back skips the old one) and the note says so. */
  const mergedFrom = event?.mergedFrom ?? (location.state as { mergedFrom?: string } | null)?.mergedFrom ?? null;

  useEffect(() => {
    if (!canonicalId) return;
    if (event && event.canonicalId === canonicalId) return; // just redirected here with the record in hand
    // Any non-2xx is "not found", not data: a 500 body is `{error}`, and storing it as the
    // event crashed the `narrowing` memo (`event.notices.map`) and blanked the page.
    fetch(API_ENDPOINTS.publicEvent(canonicalId))
      .then(r => (r.ok ? r.json() : (setNotFound(true), null)))
      .then(d => {
        if (!d) return;
        setEvent(d);
        if (d.canonicalId && d.canonicalId !== canonicalId) {
          // A name (grb261216b, GRB 261216B, EP261216a) opens its event quietly; only a merge gets the note.
          const merged = d.mergedFrom ?? (d.requestedAs ? null : canonicalId);
          navigate(`/novatrace/events/${encodeURIComponent(d.canonicalId)}`, { replace: true, state: merged ? { mergedFrom: merged } : null });
        }
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [canonicalId]);

  /* Opened inside the app (the events feed navigates without a page load, 2026-12-24), the page kept the list's
     scroll position: start at the top for each event, unless the link points at a section (#…). */
  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0);
  }, [canonicalId]);

  useEffect(() => {
    if (!event) return;
    document.title = `${eventTitle(event)} — Starithm`;
  }, [event]);

  /* Rail marker follows whichever section is nearest the top of the viewport. */
  useEffect(() => {
    if (!event) return;
    const io = new IntersectionObserver(
      entries => {
        const visible = entries.filter(e => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) setActive(visible[0].target.id);
      },
      { rootMargin: '-70px 0px -60% 0px' },
    );
    const found = new Set<string>();
    SECTIONS.forEach(s => {
      const el = document.getElementById(s.id);
      if (el) { io.observe(el); found.add(s.id); }
    });
    setPresent(found);
    return () => io.disconnect();
  }, [event]);

  /* The values popup closes on Escape or a click anywhere outside it. */
  useEffect(() => {
    if (!valuesOf) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setValuesOf(null); };
    const click = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest?.('[data-values-popup]')) setValuesOf(null);
    };
    document.addEventListener('keydown', key);
    document.addEventListener('mousedown', click);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('mousedown', click); };
  }, [valuesOf]);

  const toggle = (set: Set<string>, fn: (s: Set<string>) => void) => (id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id); else next.add(id);
    fn(next);
  };

  /* The rail only navigates — the composer lives in the discussion section, so a
     signed-out user lands where the sign-in control already is. */
  const goToDiscussion = () =>
    document.getElementById('discussion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  /* From the localisation table: show that circular's card, open, in place. */
  const openCircular = (alertKey: string) => {
    expand('timeline');
    setOpenCirc(prev => new Set(prev).add(alertKey));
    requestAnimationFrame(() =>
      document.getElementById(`circ-${alertKey}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  /* Phones (and the installed app, which has no address bar) get the share sheet; elsewhere it copies. */
  const canShare = typeof navigator !== 'undefined' && !!navigator.share && window.matchMedia?.('(pointer: coarse)').matches;
  const copyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}`;
    if (canShare) {
      try { await navigator.share({ title: event ? eventTitle(event) : document.title, url }); return; }
      catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  /* Every localisation reported, notices and circulars, oldest first (utils/localisations). */
  const localisations = useMemo(
    () => (event ? eventLocalisations(event.notices, event.circulars) : []),
    [event],
  );
  const seen = useMemo(() => instrumentsSeen(localisations), [localisations]);

  /* Header: the instruments that localised the burst; the summariser's facility list only when
     no circular or notice gave a position. */
  const facilities = useMemo(() => {
    if (!event) return [];
    const localisers = seen.filter(x => x.role === 'event').map(x => x.instrument);
    if (localisers.length) return localisers;
    const s = new Set<string>();
    if (event.sourceName) s.add(event.sourceName);
    event.circulars.forEach(c => (c.data?.telescopes?.facilities || []).forEach(f => s.add(f)));
    return Array.from(s).slice(0, 4);
  }, [event, seen]);
  const afterglow = seen.filter(x => x.role === 'counterpart').map(x => x.instrument);


  /* Redshift is not an event field — it only ever arrives through a Circular.
     More than one entry means the circulars disagree. Values the event engine ruled out (a rejected
     candidate's host, energetics.ruledOut) are not the event's and are left out. */
  const redshifts = useMemo(() => withoutRuledOut(eventRedshifts(event?.circulars || []), event?.energetics?.ruledOut), [event]);

  /* Notices and circulars in one list, newest first (user, 2026-12-19): the burst's story in the order it
     was told. The burst's main page takes every matched trigger's notices. */
  const items = useMemo<TimelineItem[]>(() => {
    if (!event) return [];
    const notices: (Notice & { canonicalId?: string })[] = event.group?.notices ?? event.notices;
    const all: TimelineItem[] = [
      ...notices.map(n => ({ kind: 'notice' as const, at: n.producedAt || n.t0, notice: n })),
      ...event.circulars.map(c => ({ kind: 'circular' as const, at: c.date, circular: c })),
    ];
    const ms = (s: string | null) => (s ? new Date(s).getTime() : -Infinity);
    return all.sort((a, b) => ms(b.at) - ms(a.at));
  }, [event]);

  if (loading) return <Page><StarithmLoaderBlock tone="dark" message="Loading event…" delay={0} fullscreen /></Page>;
  if (notFound || !event) return <Page><Empty style={{ padding: 40, textAlign: 'center' }}>Event not found.</Empty></Page>;

  const err = posErrorRadius(event.posErrorDeg);
  const sig = (event.aiSummary?.significance || 'medium').toLowerCase();
  /* The burst's main page lists every matched trigger's notices, each prefixed with its instrument. */
  const sourceOf = new Map((event.group?.triggers ?? []).map(t => [t.canonicalId, t.sourceName ?? t.name]));
  const groupSource = (n: { canonicalId?: string }) => (n.canonicalId ? sourceOf.get(n.canonicalId) ?? null : null);
  /* One notice and no circulars: no model summary (decided 2026-11-16; the API sends none). */
  const singleNotice = event.notices.length === 1 && event.circulars.length === 0 && !event.group;
  const lastActivity = [...event.circulars.map(c => c.date), ...event.notices.map(n => n.producedAt || '')]
    .filter(Boolean).sort().pop() || null;
  const best = bestLocalisation(localisations, event.positionSource, event.raDeg, event.decDeg);
  /* The table: every circular position, and for notices only each instrument's tightest
     (GBM alone sends ten per burst). */
  const tightest = new Map<string, Localisation>();
  localisations.forEach(l => {
    if (l.from.kind !== 'notice' || l.errorDeg == null) return;
    const cur = tightest.get(l.instrument);
    if (!cur || l.errorDeg < cur.errorDeg!) tightest.set(l.instrument, l);
  });
  const locRows = localisations.filter(l => l.errorDeg != null && (l.from.kind === 'circular' || tightest.get(l.instrument) === l));

  const noticeCount = items.filter(i => i.kind === 'notice').length;
  const observationsCount = shownObservations(event.circulars, event.t0).obs.length;
  const burstCount = burstProperties(event.circulars, event.catalogValues).length;
  const noSky = !!event.origin && !ORIGIN[event.origin]?.sky;
  /* The model's one-line headline under the name, the name itself taken off its front
     ("GRB 261218D detected by…" → "Detected by…"). Model-written, so it never replaces the name. */
  const lede = (() => {
    const h = event.aiSummary?.headline?.trim();
    if (!h || h === eventTitle(event)) return null;
    const names = [event.name, event.primaryName, event.canonicalId].filter(Boolean) as string[];
    let t = h;
    for (const n of names) {
      const re = new RegExp(`^${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*')}[\\s,:;–—-]*`, 'i');
      if (re.test(t)) { t = t.replace(re, ''); break; }
    }
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : null;
  })();
  const showSky = !noSky && event.raDeg != null && event.decDeg != null && err != null && err > 0 && err < SKY_CUTOUT_MAX_ERR_DEG;
  const facts = keyFacts({
    circulars: event.circulars,
    catalogs: event.catalogValues,
    position: !noSky && event.raDeg != null && event.decDeg != null ? {
      text: `${fmtCoord(event.raDeg, 'ra')}  ${fmtCoord(event.decDeg, 'dec')}${err != null ? ` ± ${fmtErr(err)}` : ''}`,
      by: best?.instrument ?? null,
      alertKey: best?.from.kind === 'circular' ? best.from.alertKey : null,
    } : null,
    redshifts,
    energetics: event.energetics,
    t0: event.t0,
    triggeredBy: event.sourceName ?? null,
    kind: event.alertKind,
    sky: !noSky,
  });
  /* Swift's own pages (GRB table, UKSSDC XRT products) when Swift triggered on this burst. */
  const swift = swiftLinks(event.circulars);
  const counterpartsData: Counterparts = { reported: event.reportedCounterparts ?? null, crossMatch: event.crossMatch ?? null, optical: event.optical ?? null, catalog: event.catalog ?? null };
  const counts: Record<string, number | undefined> = {
    timeline: items.length,
    counterparts: counterpartsCount(counterpartsData) || undefined,
    observations: observationsCount || undefined,
    burst: burstCount || undefined,
  };

  return (
    <Page>
      <TopBar>
        <Crumbs>
          <a href="/"><BrandMark src="/logo_without_name.png" alt="Starithm" /></a>
          <a href="/">STARITHM</a>
          <span>/</span>
          <Link to="/novatrace/events">events</Link>
          <span>/</span>
          <strong>{event.canonicalId}</strong>
        </Crumbs>
        <TopActions>
          <FollowButton canonicalId={event.canonicalId} name={eventTitle(event)} small />
          <SaveButton canonicalId={event.canonicalId} size={18} />
          <GhostButton onClick={copyLink}>
            {copied ? <Check size={12} /> : canShare ? <Share2 size={12} /> : <Copy size={12} />}{copied ? 'Copied' : canShare ? 'Share' : 'Copy link'}
          </GhostButton>
          {isSignedIn ? <StarithmUserButton /> : (
            <SignInButton mode="modal" forceRedirectUrl={window.location.href}>
              <GhostButton onClick={saveReturnUrl}>Sign in</GhostButton>
            </SignInButton>
          )}
        </TopActions>
      </TopBar>

      <Shell>
        <Rail>
          <RailHead>On this record</RailHead>
          {/* Counterparts and Burst properties have no section when there is nothing to show, so no rail entry either. */}
          {SECTIONS.filter(s => present.has(s.id)).map(s => (
            <RailLink
              key={s.id}
              $active={active === s.id}
              onClick={() => {
                expand(s.id);
                requestAnimationFrame(() => document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
              }}
            >
              {/* Only catalogued sources: what is known in the region, not candidates (EventCounterparts). */}
              {s.id === 'counterparts' && !counterpartsCount(counterpartsData) ? 'Known sources'
                : s.id === 'sky' && !showSky ? 'Key metrics' : s.label}
              {counts[s.id] != null && <RailCount>{counts[s.id]}</RailCount>}
            </RailLink>
          ))}

          {/* Routes to the discussion; composing happens in the section itself. */}
          <RailFoot>
            <RailFootHead>Discussion</RailFootHead>
            <RailPrompt onClick={goToDiscussion}>
              Add an observation or a correction
              <RailPromptCta>{isSignedIn ? 'Write a comment ↓' : 'Sign in →'}</RailPromptCta>
            </RailPrompt>
          </RailFoot>
          {/* What the values are worth: the article measuring extraction against independent catalogues. */}
          <RailFoot>
            <RailFootHead>Extraction</RailFootHead>
            <RailNote href={ACCURACY_URL}>Values are read from circulars by a model. How accurate is that? <span>Measured →</span></RailNote>
          </RailFoot>
        </Rail>

        <Content ref={contentRef}>
          <header>
            <MetaRow>
              <SigPill $color={SIGNIFICANCE[sig] || '#888'}>{sig}</SigPill>
              <Kind>{event.origin && ORIGIN[event.origin] ? ORIGIN[event.origin].kind : event.alertKind?.toUpperCase()}</Kind>
              {redshifts.length > 0 && (
                <RedshiftPill
                  title={
                    redshifts.length === 1
                      ? `Reported in ${redshifts[0].alertKey}`
                      : `Circulars disagree: ${redshifts.map(r => `${r.display} (${r.alertKey})`).join(', ')}`
                  }
                >
                  {needsLabel(redshifts[0].display) ? <><i>z</i> = {redshifts[0].display}</> : redshifts[0].display}
                  {redshifts.length > 1 && <RedshiftNote>· {redshifts.length - 1} other reported</RedshiftNote>}
                </RedshiftPill>
              )}
              {facilities.length > 0 && <span>· {facilities.join(' · ')}</span>}
            </MetaRow>
            {/* "GRB 261218D: <headline>" (user, 2026-12-19). The name stays mono and first; the model's line follows in
                prose. The tab title and search snippet keep the bare name. */}
            <Headline>{eventTitle(event)}{lede && <HeadlineLede>: {lede}</HeadlineLede>}</Headline>
            {event.status === 'retracted' && (
              <OriginNote>
                <strong>Retracted.</strong>{' '}
                {event.retraction ? (
                  <>
                    {event.retraction.alertKey.replace(/^GCN-/, 'GCN ')} says{' '}
                    <UrlLink href={`https://gcn.nasa.gov/circulars/${event.retraction.alertKey.replace(/^GCN-/, '')}`} target="_blank" rel="noopener noreferrer">
                      “{event.retraction.subject}”
                    </UrlLink>. The record is kept, but it is not listed with real events.
                  </>
                ) : (
                  <>The team that reported it withdrew it. The record is kept, but it is not listed with real events.</>
                )}
              </OriginNote>
            )}
            {mergedFrom && mergedFrom !== event.canonicalId && (
              <OriginNote>
                <strong>{mergedFrom} was merged into this event.</strong> It was the same burst, so its notices are here.
              </OriginNote>
            )}
            {event.partOf && (
              <OriginNote>
                <strong>Part of {event.partOf.name}.</strong> This trigger was matched to the same burst
                {event.partOf.instruments.length > 0 ? ` as ${event.partOf.instruments.join(' and ')}` : ''}. The full record, with all{' '}
                {event.partOf.noticeCount} notices and {event.partOf.circularCount} circulars, is on{' '}
                <UrlLink as={Link} to={`/novatrace/events/${encodeURIComponent(event.partOf.canonicalId)}`}>{event.partOf.name}</UrlLink>.
              </OriginNote>
            )}
            <SubMeta>
              {event.t0 ? `T0 ${utcLong(event.t0)}` : 'T0 unknown'} · {event.noticeCount} notices ·{' '}
              {event.circularCount} circulars
              {lastActivity && ` · last activity ${tPlus(event.t0, lastActivity)}`}
            </SubMeta>
            {afterglow.length > 0 && <SubMeta>afterglow: {afterglow.join(' · ')}</SubMeta>}
            {event.origin && ORIGIN[event.origin] && (event.originEvidence && 'circular' in event.originEvidence ? (
              <OriginNote>
                <strong>Not a burst.</strong> The circulars identify this X-ray transient as {ORIGIN[event.origin].what}:{' '}
                <UrlLink href={`#circ-${event.originEvidence.circular}`} onClick={e => { e.preventDefault(); openCircular((event.originEvidence as { circular: string }).circular); }}>
                  GCN {event.originEvidence.circular.replace(/^GCN-/, '')}
                </UrlLink>, "{event.originEvidence.subject}".
              </OriginNote>
            ) : (
              <OriginNote>
                <strong>Not from space.</strong> Fermi GBM classified this trigger as {ORIGIN[event.origin].what}
                {event.originEvidence && 'class' in event.originEvidence && <> ({event.originEvidence.class.replace(/_/g, ' ')}{event.originEvidence.prob != null ? `, ${event.originEvidence.prob}%` : ''})</>}.
                There is no position on the sky and no counterpart to look for; the notices below are kept as received.
              </OriginNote>
            ))}
          </header>

          {/* The sky at the position and the key metrics beside it, before the summary (user, 2026-12-19, from the
              Skydex comparison). Both exist for nearly every event, unlike an afterglow, which stays by the
              counterparts. The sky only when well localised (lib/skyCutouts.ts, shared with Ask Evren). */}
          {(showSky || facts.length > 0) && (
            <Media id="sky" $two={showSky && facts.length > 0}>
              {showSky && (
                <MediaPanel>
                  <SkyCutoutFigure ra={event.raDeg!} dec={event.decDeg!} errDeg={err} />
                </MediaPanel>
              )}
              {facts.length > 0 && (
                <MediaPanel>
                  <EventKeyFacts facts={facts} onOpenCircular={openCircular} />
                </MediaPanel>
              )}
            </Media>
          )}

          <RecordSection id="summary">
            <SectionHead>
              <SectionToggle>Summary</SectionToggle>
              <SectionNote>{event.aiSummary?.details ? 'Model-generated · unreviewed' : singleNotice ? 'From the notice' : 'Model-generated · unreviewed'}</SectionNote>
            </SectionHead>
            <Card>
              {event.aiSummary?.details
                ? <Prose>{event.aiSummary.details}</Prose>
                : singleNotice
                  ? <Prose>
                      One {event.notices[0]?.sourceName ?? ''} notice and no circulars yet, so there is nothing to summarise beyond
                      what the notice reports, shown here. A summary is written once a circular reports on this event.
                    </Prose>
                  : <Empty>No summary generated for this event yet.</Empty>}
            </Card>
            {/* Named by the event's name, never the model headline eventTitle falls back to. */}
            <EventAsk name={event.name || event.primaryName || event.canonicalId} kind={event.alertKind} />
            {isWatchKind(event.alertKind) && (
              <WatchNudge where="event"
                title={`Get an email when the next ${kindSingular(event.alertKind)}${event.sourceName ? ` from ${event.sourceName}` : ''} arrives`}
                detail="Free. One email per event or a daily digest, with a link to stop it in every email."
                prefill={{ filter: { kinds: [event.alertKind.toLowerCase()], ...(event.sourceName ? { instruments: [event.sourceName] } : {}) } }} />
            )}
          </RecordSection>

          {!noSky && <RecordSection id="position">
            <SectionHead>
              <SectionToggle>Position</SectionToggle>
              {err != null && <SectionNote>{quality(err)} · ± {fmtErr(err)}</SectionNote>}
            </SectionHead>
            <Card>
              {event.raDeg != null && event.decDeg != null ? (
                <div style={{ minWidth: 0 }}>
                  <FieldGrid>
                    <Field>
                      <FieldLabel>RA</FieldLabel>
                      <FieldValue>
                        {coordFmt === 'hms' ? fmtCoord(event.raDeg, 'ra') : `${event.raDeg.toFixed(4)}°`}
                      </FieldValue>
                    </Field>
                    <Field>
                      <FieldLabel>Dec</FieldLabel>
                      <FieldValue>
                        {coordFmt === 'hms' ? fmtCoord(event.decDeg, 'dec') : `${event.decDeg >= 0 ? '+' : ''}${event.decDeg.toFixed(4)}°`}
                      </FieldValue>
                    </Field>
                    <Field>
                      <FieldLabel>Error</FieldLabel>
                      <FieldValue>
                        {err != null ? `± ${err.toFixed(3)}°` : '—'}
                        {err != null && <FieldHint>({fmtErr(err)})</FieldHint>}
                      </FieldValue>
                    </Field>
                    <Field>
                      <FieldLabel>Units</FieldLabel>
                      <Tabs style={{ marginBottom: 0 }}>
                        <Tab $active={coordFmt === 'hms'} onClick={() => setCoordFmt('hms')}>hms</Tab>
                        <Tab $active={coordFmt === 'deg'} onClick={() => setCoordFmt('deg')}>deg</Tab>
                      </Tabs>
                    </Field>
                  </FieldGrid>

                  {event.counterpartPosition && (() => {
                    const cp = event.counterpartPosition;
                    return (
                      <LocBlock title={cp.quote ?? undefined}>
                        <FieldLabel>
                          Counterpart position · {cp.status === 'candidate' ? 'candidate' : 'reported'}{cp.instrument ? ` · ${cp.instrument}` : ''}
                        </FieldLabel>
                        <FieldValue>
                          {coordFmt === 'hms'
                            ? `${fmtCoord(cp.raDeg, 'ra')}  ${fmtCoord(cp.decDeg, 'dec')}`
                            : `${cp.raDeg.toFixed(5)}°  ${cp.decDeg >= 0 ? '+' : ''}${cp.decDeg.toFixed(5)}°`}
                          <FieldHint>± {fmtErr(cp.radius)}</FieldHint>
                        </FieldValue>
                        <Muted>
                          {cp.separationDeg != null && `${fmtErr(cp.separationDeg)} from the event position · `}
                          <UrlLink href={`#circ-${cp.alertKey}`} onClick={ev => { ev.preventDefault(); openCircular(cp.alertKey); }}>
                            GCN {cp.alertKey.replace(/^GCN-/, '')}
                          </UrlLink>
                          {cp.status === 'candidate'
                            ? ' · the circular calls it a candidate, so the event position above stays as it is.'
                            : ' · stated as the counterpart; the event position above stays the burst\'s own.'}
                        </Muted>
                      </LocBlock>
                    );
                  })()}

                  {locRows.length > 0 && (
                    <LocBlock>
                      <FieldLabel>Every localisation reported</FieldLabel>
                      <TableWrap>
                        <Table>
                          <thead>
                            <tr><th>Instrument</th><th>Of</th><th>Error</th><th>Reported</th><th>Source</th></tr>
                          </thead>
                          <tbody>
                            {locRows.map((l, i) => (
                              <LocRow key={i} $best={l === best} $tentative={l.tentative}
                                title={l.quote ?? undefined}>
                                <td>{l === best && <LocStar aria-label="event position">★</LocStar>}{l.instrument}</td>
                                <td>{l.role === 'event' ? 'burst' : 'afterglow'}{l.tentative && ' (tentative)'}</td>
                                <td>{fmtErr(l.errorDeg!)}{l.containment && <FieldHint>{l.containment}</FieldHint>}</td>
                                <td>{event.t0 ? tPlus(event.t0, l.at) : l.at ? utcLong(l.at) : '—'}</td>
                                <td>
                                  {l.from.kind === 'circular'
                                    ? <UrlLink href={`#circ-${l.from.alertKey}`} onClick={ev => { ev.preventDefault(); openCircular((l.from as { alertKey: string }).alertKey); }}>
                                        GCN {l.from.alertKey.replace(/^GCN-/, '')}
                                      </UrlLink>
                                    : <Muted>{noticeTopic(l.from.topic)}</Muted>}
                                </td>
                              </LocRow>
                            ))}
                          </tbody>
                        </Table>
                      </TableWrap>
                    </LocBlock>
                  )}
                </div>
              ) : <Empty>No position reported.</Empty>}

              {swift && (
                <LocBlock>
                  <FieldLabel>Swift data · GRB {swift.name} · trigger {swift.trigger}</FieldLabel>
                  {swift.links.map((l, i) => (
                    <React.Fragment key={l.url}>
                      {i > 0 && <Muted> · </Muted>}
                      <UrlLink href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</UrlLink>
                    </React.Fragment>
                  ))}
                </LocBlock>
              )}
            </Card>
          </RecordSection>}

          <EventObservations circulars={event.circulars} t0={event.t0} onOpenCircular={openCircular} />

          {!noSky && <EventCounterparts data={counterpartsData} t0={event.t0} onOpenCircular={openCircular}
            position={event.raDeg != null && event.decDeg != null ? { raDeg: event.raDeg, decDeg: event.decDeg, errorDeg: err } : null} />}

          {/* The event's magnitudes from its own circulars: the Ask page's Afterglow chart, same component. */}
          <EventAfterglow canonicalId={event.canonicalId} circulars={event.circulars} t0={event.t0} kind={event.alertKind ?? null} onOpenCircular={openCircular} />

          {/* The other instruments' triggers matched to this burst (one page per burst). */}
          {event.group && (
            <RecordSection id="related">
              <SectionHead>
                <SectionToggle>Related events</SectionToggle>
                <SectionNote>{event.group.triggers.length} instruments triggered on this burst</SectionNote>
              </SectionHead>
              <TriggerCards>
                {event.group.triggers.map(t => (
                  <Card key={t.canonicalId} style={{ padding: '12px 14px' }}>
                    <TriggerName>{t.sourceName ?? t.name}</TriggerName>
                    <Muted style={{ display: 'block', marginTop: 4 }}>
                      {t.canonicalId === canonicalId ? t.name
                        : <Link to={`/novatrace/events/${encodeURIComponent(t.canonicalId)}`} style={{ color: 'inherit' }}>{t.name}</Link>}
                      {' · '}{triggerOffset(event.t0, t.t0)}
                    </Muted>
                    <Muted style={{ display: 'block' }}>
                      {t.noticeCount} notice{t.noticeCount === 1 ? '' : 's'} · {matchLabel(t.match)}
                    </Muted>
                  </Card>
                ))}
              </TriggerCards>
            </RecordSection>
          )}

          <EventBurstProperties circulars={event.circulars} catalogs={event.catalogValues} onOpenCircular={openCircular} />
          <EventSourceProperties catalogs={event.catalogValues} />

          <EventLightCurve curves={event.lightCurves} circulars={event.circulars} t0={event.t0} onOpenCircular={openCircular} />

          <EventOpticalLightCurve curves={event.lightCurves as unknown as OpticalCurve[]} t0={event.t0} />

          <EventIceCat name={eventTitle(event)} notices={event.notices} />

          <RecordSection id="timeline">
            <SectionHead>
              <SectionToggle>Timeline</SectionToggle>
              <SectionNote>
                {noticeCount} notice{noticeCount === 1 ? '' : 's'} · {event.circulars.length} circular{event.circulars.length === 1 ? '' : 's'} · newest first
                {event.circulars.length > 0 && ' · circular summaries are model-generated: the authors’ findings, not Starithm’s'}
              </SectionNote>
            </SectionHead>
            <Stack>
              {items.length === 0 && <Empty>No notices or circulars on this record yet.</Empty>}
              {items.map(item => {
                if (item.kind === 'notice') {
                  const n = item.notice;
                  const open = openNotice.has(n.id);
                  const found = noticeAssets(n);
                  const assets = { ...found, images: found.images.filter(([, u]) => !deadImages.has(u)) };
                  const metrics = payloadFields(n.payload);
                  return (
                    <div key={`n-${n.id}`}>
                      <Row onClick={() => toggle(openNotice, setOpenNotice)(n.id)} aria-expanded={open}>
                        <Muted>{tPlus(event.t0, n.producedAt || n.t0)}</Muted>
                        <Topic>
                          <KindTag $kind="notice">Notice</KindTag>
                          {groupSource(n) ? <><Muted>{groupSource(n)} · </Muted>{noticeTopic(n.topic)}</> : noticeTopic(n.topic)}
                        </Topic>
                        <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          {assets.images.length > 0 && <Chip>{assets.images.length} fig</Chip>}
                          {assets.fits.length > 0 && <Chip>fits</Chip>}
                          {n.phase && <Phase $final={n.phase.toLowerCase() === 'final'}>{n.phase}</Phase>}
                        </span>
                      </Row>
                      {/* Figures show without expanding: the light curve is the fastest read on a notice. */}
                      {assets.images.length > 0 && (
                        <Figures style={{ padding: '0 18px' }}>
                          {assets.images.map(([label, u]) => (
                            <Figure key={u} href={u} target="_blank" rel="noopener noreferrer">
                              <img src={u} alt={label} loading="lazy"
                                onError={() => setDeadImages(prev => new Set(prev).add(u))} />
                              <figcaption>{label || fileName(u)}</figcaption>
                            </Figure>
                          ))}
                        </Figures>
                      )}
                      {/* A light curve that is a page, not an image (CALET), shows as a link. */}
                      {assets.pages.length > 0 && (
                        <InlineActions style={{ padding: '0 18px 10px' }}>
                          {assets.pages.map(([label, u]) => (
                            <GhostButton key={u} as="a" href={u} target="_blank" rel="noopener noreferrer">
                              {label} <ExternalLink size={11} />
                            </GhostButton>
                          ))}
                        </InlineActions>
                      )}
                      {open && assets.fits.length > 0 && (
                        <InlineActions style={{ padding: '0 18px 10px' }}>
                          {assets.fits.map(([label, u]) => (
                            <GhostButton key={u} as="a" href={u} target="_blank" rel="noopener noreferrer">
                              {label || 'fits'} <ExternalLink size={11} />
                            </GhostButton>
                          ))}
                        </InlineActions>
                      )}
                      {open && (
                        metrics.length > 0 ? (
                          <PayloadWrap>
                            <PayloadTable>
                              <tbody>
                                {metrics.map(([k, v]) => (
                                  <tr key={k}>
                                    <td>{k.replace(/_/g, ' ')}</td>
                                    <td>{/^https?:\/\//i.test(v) ? <a href={v} target="_blank" rel="noopener noreferrer">{v}</a> : v}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </PayloadTable>
                          </PayloadWrap>
                        ) : <PayloadWrap><Empty>No payload fields.</Empty></PayloadWrap>
                      )}
                    </div>
                  );
                }

                const c = item.circular;
                const open = openCirc.has(c.alertKey);
                const view = circView[c.alertKey] || 'raw';
                const vals = scalarValues(c.data?.measurements);
                const z = readRedshift(c.data?.measurements);
                const tables: Array<Record<string, any>> = Array.isArray(c.data?.measurements?.tables) ? c.data!.measurements!.tables : [];
                const nValues = vals.length + (z ? 1 : 0) + tables.length;
                const author = c.data?.basic_data?.author;
                const figs = imageUrls(c.data?.urls);
                const urls = (c.data?.urls || []).filter(u => typeof u === 'string' && /^https?:\/\//i.test(u));
                const cols = Array.from(new Set(tables.flatMap(r => Object.keys(r))));
                return (
                  <CircCard key={`c-${c.alertKey}`} id={`circ-${c.alertKey}`} $open={open}>
                    <CircHead onClick={() => toggle(openCirc, setOpenCirc)(c.alertKey)} aria-expanded={open}>
                      <TimeGrid $pad={nValues > 0}>
                        <Muted>{tPlus(event.t0, c.date)}</Muted>
                        {/* Room on the right for the Values button: this first row only, so the summary below
                            keeps the full width (phone screenshot, 30 Dec). */}
                        <CircTagLine $pad={nValues > 0}>
                          <KindTag $kind="circular">{circularLabel(c.alertKey)}</KindTag>
                          <CircFacility>{(c.data?.telescopes?.facilities || [])[0] || ''}</CircFacility>
                        </CircTagLine>
                        <CircChips>
                          {(c.tags || []).slice(0, 2).map(tg => <Chip key={tg}>{tg}</Chip>)}
                          {figs.length > 0 && <Chip>{figs.length} fig</Chip>}
                        </CircChips>
                        <CircSummaryCell>{c.summary}</CircSummaryCell>
                      </TimeGrid>
                    </CircHead>

                    {/* The values read from the circular: a small popup, not part of the card (user, 2026-12-19). */}
                    {nValues > 0 && (
                      <ValuesButton type="button" data-values-popup aria-expanded={valuesOf === c.alertKey}
                        onClick={() => setValuesOf(v => (v === c.alertKey ? null : c.alertKey))}>
                        Values · {vals.length + (z ? 1 : 0) + (tables.length ? 1 : 0)}
                      </ValuesButton>
                    )}
                    {valuesOf === c.alertKey && (
                      <ValuesPopup data-values-popup role="dialog" aria-label={`Values extracted from ${circularLabel(c.alertKey)}`}>
                        {(vals.length > 0 || z) && (
                          <MeasureTable>
                            <tbody>
                              {z && <tr className="z"><td className="k">redshift</td><td className="v">{z.display}</td></tr>}
                              {vals.map(([k, v]) => <tr key={k}><td className="k">{k}</td><td className="v">{fmtMeasure(v)}</td></tr>)}
                            </tbody>
                          </MeasureTable>
                        )}
                        {tables.length > 0 && (
                          <div>
                            <TableHead>
                              <span>{tables.length} rows</span>
                              <GhostButton onClick={() => navigator.clipboard?.writeText(toCsv(tables))}>Copy CSV</GhostButton>
                            </TableHead>
                            <TableWrap style={{ marginTop: 0 }}>
                              <Table>
                                <thead><tr>{cols.map(col => <th key={col}>{col}</th>)}</tr></thead>
                                <tbody>{tables.map((r, i) => <tr key={i}>{cols.map(col => <td key={col}>{String(r[col] ?? '')}</td>)}</tr>)}</tbody>
                              </Table>
                            </TableWrap>
                          </div>
                        )}
                        <Disclaimer>Read from the circular by a model: check against the text before use.</Disclaimer>
                      </ValuesPopup>
                    )}

                    {figs.length > 0 && (
                      <div style={{ padding: '0 18px 14px' }}>
                        <Figures style={{ margin: 0 }}>
                          {figs.map(u => (
                            <Figure key={u} href={u} target="_blank" rel="noopener noreferrer">
                              <img src={u} alt="" loading="lazy" />
                              <figcaption>{fileName(u)}</figcaption>
                            </Figure>
                          ))}
                        </Figures>
                      </div>
                    )}
                    {open && (
                      <CircBody>
                        <InlineActions>
                          <Tab $active={view === 'raw'} onClick={() => setCircView(s => ({ ...s, [c.alertKey]: 'raw' }))}>Text</Tab>
                          {urls.length > 0 && (
                            <Tab $active={view === 'files'} onClick={() => setCircView(s => ({ ...s, [c.alertKey]: 'files' }))}>
                              URLs · {urls.length}
                            </Tab>
                          )}
                          <UrlLink href={`https://gcn.nasa.gov/circulars/${c.alertKey.replace(/^GCN-/, '')}`} target="_blank" rel="noopener noreferrer"
                            style={{ marginLeft: 'auto' }}>
                            on gcn.nasa.gov <ExternalLink size={11} />
                          </UrlLink>
                        </InlineActions>
                        {view === 'files' ? (
                          <UrlList>
                            {urls.map((u, i) => (
                              <React.Fragment key={u}>
                                <UrlLink href={u} target="_blank" rel="noopener noreferrer" title={u}>{fileName(u) || hostOf(u)}</UrlLink>
                                {i < urls.length - 1 && ', '}
                              </React.Fragment>
                            ))}
                          </UrlList>
                        ) : c.data?.raw ? <RawText>{c.data.raw}</RawText> : <Empty>Text not stored for this circular.</Empty>}
                        {author?.name && (
                          <MetaLine>
                            <MiniLabel style={{ margin: 0 }}>Authors</MiniLabel>
                            <span>{author.name}{author.institution && <em> — {author.institution}</em>}</span>
                          </MetaLine>
                        )}
                      </CircBody>
                    )}
                  </CircCard>
                );
              })}
            </Stack>
          </RecordSection>

          <RecordSection id="cite">
            <SectionHead>
              <SectionToggle>Cite this event</SectionToggle>
              <SectionNote>Website reference · not a primary source</SectionNote>
            </SectionHead>
            <Cite>{`@misc{starithm_${event.canonicalId.toLowerCase().replace(/[^a-z0-9]/g, '_')},
  title   = {${eventTitle(event)}},
  author  = {{Starithm Platform}},
  year    = {${citeYear(event)}},
  url     = {https://starithm.ai/novatrace/events/${event.canonicalId}},
  urldate = {${new Date().toISOString().slice(0, 10)}},
  note    = {Real-time astronomical event monitoring, Starithm}
}`}</Cite>
            {/* The record keeps changing for weeks, so the entry carries the date it was read (urldate).
                Most papers credit a platform with one pasted sentence in the acknowledgements. */}
            <CiteLabel>Acknowledgement</CiteLabel>
            <Cite>This work made use of the Starithm platform (https://starithm.ai).</Cite>
          </RecordSection>

          <RecordSection id="discussion">
            <SectionHead>
              <SectionToggle>Discussion</SectionToggle>
            </SectionHead>
            <CommentThread canonicalId={event.canonicalId} />
          </RecordSection>
        </Content>
      </Shell>
    </Page>
  );
}

/** The Afterglow chart (components/AskAfterglow) fed from the page's own circular rows. No magnitudes, no section. */
function EventAfterglow({ canonicalId, circulars, t0, kind, onOpenCircular }: {
  canonicalId: string; circulars: Parameters<typeof photometryPoints>[0]; t0: string | null; kind: string | null; onOpenCircular: (alertKey: string) => void;
}) {
  const points = useMemo(() => photometryPoints(circulars, t0), [circulars, t0]);
  // The power-law / broken power-law fit drawn over the points (asked for by an SVOM researcher, 2026-12-31). Same
  // fit as the MCP fit_light_curve. Only with enough detections; no fit, the chart as before.
  const [fit, setFit] = useState<AfterglowFit | null>(null);
  const detections = points.filter((p) => !p.limit).length;
  useEffect(() => {
    setFit(null);
    if (detections < 3) return;
    let live = true;
    fetch(API_ENDPOINTS.publicLightCurveFit(canonicalId)).then((r) => (r.ok ? r.json() : null))
      .then((b) => { if (live && b?.fit) setFit(b); }).catch(() => {});
    return () => { live = false; };
  }, [canonicalId, detections]);
  if (!points.length) return null;
  return <RecordSection id="afterglow"><AskAfterglow points={points} kind={kind} onOpen={onOpenCircular} fit={fit} /></RecordSection>;
}
