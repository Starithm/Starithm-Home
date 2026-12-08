import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Navbar } from '@novatrace/components/Navbar';
import { API_BASE_URL } from '@shared/lib/config';
import { kindColor, kindLabel } from '@shared/utils/eventColors';
import { formatSeparation } from '../utils/sky';
import * as S from '../styled_pages/Position.styled';

/* /novatrace/position?ra&dec&t&before&after&r&src&oid — what Starithm holds at a sky position around a time.
 * Made for ALeRCE's object explorer to link to (src=alerce&oid=ZTF…); open to anyone, no sign-in, noindex.
 * Answers from our own data (novatrace GET /api/position: service/position-page.ts): events whose error
 * region reaches the position in the window, GW sky maps, stored optical candidates, TNS objects.
 * Settings changes replace the URL (no history entry), so Back from an event returns to the last search
 * and Back from here returns to where the visitor came from. */

const DEF = { before: 14, after: 1, r: 10 };
// Error regions wider than this (Fermi GBM-scale) cover most of the sky in any fortnight: listed apart, collapsed.
const COARSE_DEG = 1;
const SOURCES: Record<string, { label: string; objectUrl: (oid: string) => string }> = {
  alerce: { label: 'ALeRCE', objectUrl: (oid) => `https://alerce.online/object/${encodeURIComponent(oid)}` },
};

interface EventRow {
  id: string; name: string; kind: string | null; instrument: string | null; t0: string | null;
  error_radius_deg: number | null; separation_deg: number | null; inside_error?: number;
  notices: number | null; circulars: number | null; credible_level?: number;
  distance_at_position_mpc?: { mu: number; sigma: number | null };
}
interface Answer {
  searched: { from: string; to: string; t: string | null; radius_arcsec: number };
  covering_events: EventRow[];
  gw_events_covering: EventRow[];
  gw_events_outside_90pct: number;
  optical_candidates: Array<{ object: string | null; separation_arcsec: number; first_seen: string | null; found_by: string[]; event: string; link: string | null }>;
  tns_objects: Array<{ name: string; class: string | null; separation_arcsec: number; discovery_date: string | null; reporting_group: string | null; url: string }>;
}

const pad = (n: number, w = 2) => String(Math.floor(n)).padStart(w, '0');
/** Sexagesimal from rounded units, so 59.996 s carries into the minutes (not "…:23:60.0"). */
function hms(raDeg: number) {
  const cs = Math.round((raDeg / 15) * 360000) % (24 * 360000);   // hundredths of a second of time
  const h = Math.floor(cs / 360000), m = Math.floor((cs % 360000) / 6000), sec = (cs % 6000) / 100;
  return `${pad(h)}:${pad(m)}:${sec.toFixed(2).padStart(5, '0')}`;
}
function dms(decDeg: number) {
  const ds = Math.round(Math.abs(decDeg) * 36000);                 // tenths of an arcsecond
  const d = Math.floor(ds / 36000), m = Math.floor((ds % 36000) / 600), sec = (ds % 600) / 10;
  return `${decDeg < 0 ? '−' : '+'}${pad(d)}:${pad(m)}:${sec.toFixed(1).padStart(4, '0')}`;
}
const utc = (iso: string | null) => (iso ? `${iso.slice(0, 16).replace('T', ' ')} UTC` : 'time unknown');
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
/** "22 min before" / "3.1 h after": an event's trigger against the given time. */
function offset(t0: string | null, t: string | null) {
  if (!t0 || !t) return '';
  const min = (new Date(t0).getTime() - new Date(t).getTime()) / 60000;
  const a = Math.abs(min);
  const txt = a < 90 ? `${Math.round(a)} min` : a < 48 * 60 ? `${(a / 60).toFixed(1)} h` : `${(a / 1440).toFixed(1)} d`;
  return `${txt} ${min < 0 ? 'before' : 'after'}`;
}
const relative = (t0: string | null, t: string | null) => (offset(t0, t) ? ` (${offset(t0, t)})` : '');
const num = (v: string | null, d: number) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : d);

export default function PositionPage() {
  const [params, setParams] = useSearchParams();
  const ra = params.get('ra'), dec = params.get('dec');
  const t = params.get('t');
  const before = num(params.get('before'), DEF.before), after = num(params.get('after'), DEF.after), r = num(params.get('r'), DEF.r);
  const src = (params.get('src') ?? '').toLowerCase();
  const oid = params.get('oid');
  const source = SOURCES[src];

  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const firstLoad = useRef(true);

  // Not for search engines: every coordinate is a page.
  useEffect(() => {
    const m = document.createElement('meta');
    m.name = 'robots'; m.content = 'noindex';
    document.head.appendChild(m);
    return () => { m.remove(); };
  }, []);

  const query = useMemo(() => {
    const q = new URLSearchParams();
    for (const k of ['ra', 'dec', 't', 'before', 'after', 'r', 'src', 'oid']) { const v = params.get(k); if (v) q.set(k, v); }
    return q.toString();
  }, [params]);

  useEffect(() => {
    if (!ra || !dec) { setError('Give a position: ?ra=…&dec=… in degrees, optionally &t= (ISO time).'); return; }
    document.title = `RA ${Number(ra).toFixed(4)}°, Dec ${Number(dec).toFixed(4)}° — Starithm`;
    const ctl = new AbortController();
    setLoading(true); setError(null);
    // The first load of the page is counted once (where visits come from: src / oid); edits are not.
    const first = firstLoad.current ? '&first=1' : '';
    firstLoad.current = false;
    fetch(`${API_BASE_URL}/api/position?${query}${first}`, { signal: ctl.signal })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error ?? `The search failed (${res.status}).`);
        setAnswer(body as Answer);
      })
      .catch((e) => { if (e.name !== 'AbortError') setError(e.message); })
      .finally(() => setLoading(false));
    return () => ctl.abort();
  }, [query]);

  // Settings edits replace the URL: Back goes to the previous page, not through every edit.
  const update = (changes: Record<string, string | number | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) { if (v == null || v === '') next.delete(k); else next.set(k, String(v)); }
    setParams(next, { replace: true });
  };

  if (!ra || !dec) {
    return <S.Root><Navbar /><S.Main><S.H1>Position search</S.H1><S.Lead>{error}</S.Lead></S.Main></S.Root>;
  }
  const raN = Number(ra), decN = Number(dec);
  const all = answer?.covering_events ?? [];
  const covering = all.filter((e) => e.error_radius_deg == null || e.error_radius_deg <= COARSE_DEG);
  const coarse = all.filter((e) => e.error_radius_deg != null && e.error_radius_deg > COARSE_DEG);
  const gw = answer?.gw_events_covering ?? [];
  const nCover = covering.length + gw.length;
  const first = covering[0];

  return (
    <S.Root>
      <Navbar />
      <S.Main>
        <div>
          {source && oid && (
            <S.From>Opened from <a href={source.objectUrl(oid)} target="_blank" rel="noopener noreferrer">{source.label} · {oid}</a></S.From>
          )}
          <S.H1>RA {raN.toFixed(4)}°, Dec {decN.toFixed(4)}°</S.H1>
          <S.Coords>{hms(raN)} {dms(decN)} <span>· J2000</span></S.Coords>
        </div>

        <S.Chips>
          {t ? <>
            <S.Chip>{source ? 'first detection' : 'time'} {utc(new Date(t).toISOString())}</S.Chip>
            <S.Chip>window −{before} d … +{after} d</S.Chip>
          </> : <S.Chip>the last {before} days, up to now</S.Chip>}
          <S.Chip>radius {r}″</S.Chip>
          <S.ChipButton type="button" onClick={() => setEditing((e) => !e)} aria-expanded={editing}>{editing ? 'close' : 'change'}</S.ChipButton>
        </S.Chips>

        {editing && <Editor t={t} before={before} after={after} r={r} onApply={(c) => { update(c); setEditing(false); }} />}

        {error && <S.Verdict $none>{error}</S.Verdict>}
        {!error && loading && !answer && <S.Verdict $none>Searching…</S.Verdict>}

        {answer && !error && (
          nCover > 0 ? (
            <S.Verdict>
              This position is inside the error region of <strong>{nCover} event{nCover > 1 ? 's' : ''}</strong> in the window.
              {first && t && <> The nearest, {first.name}, triggered {offset(first.t0, t)} the {source ? 'first detection' : 'time given'}.</>}
            </S.Verdict>
          ) : (
            <S.Verdict $none>
              No well-localised GCN, gravitational-wave or neutrino event covers this position between {day(answer.searched.from)} and {day(answer.searched.to)}.
              {coarse.length > 0 && <> {coarse.length} coarse localisation{coarse.length > 1 ? 's' : ''} (error over {COARSE_DEG}°) also include{coarse.length > 1 ? '' : 's'} it, as they include much of the sky.</>}
            </S.Verdict>
          )
        )}

        {answer && !error && nCover === 0 && (
          <S.Buttons>
            {before < 60 && <S.Secondary type="button" onClick={() => update({ before: 60 })}>Widen to −60 d</S.Secondary>}
            {before < 365 && <S.Secondary type="button" onClick={() => update({ before: 365 - Math.min(after, 1), after: Math.min(after, 1) })}>Widen to −1 year</S.Secondary>}
          </S.Buttons>
        )}

        {covering.length > 0 && <>
          <S.H2>Events covering this position</S.H2>
          <S.List>{covering.map((e) => <EventCard key={e.id} e={e} t={t} />)}</S.List>
        </>}

        {coarse.length > 0 && (
          // Collapsed under well-localised events; open when they are all there is, so the page never looks empty.
          <S.Coarse open={nCover === 0}>
            <summary>{coarse.length} event{coarse.length > 1 ? 's' : ''} with coarse localisations (error over {COARSE_DEG}°) also cover{coarse.length > 1 ? '' : 's'} it</summary>
            <S.List>{coarse.map((e) => <EventCard key={e.id} e={e} t={t} />)}</S.List>
          </S.Coarse>
        )}

        {gw.length > 0 && <>
          <S.H2>Gravitational-wave events whose 90% region holds this position</S.H2>
          <S.List>{gw.map((e) => <EventCard key={e.id} e={e} t={t} />)}</S.List>
        </>}

        {answer && (answer.tns_objects.length > 0 || answer.optical_candidates.length > 0) && <>
          <S.H2>Known transients at this position</S.H2>
          <S.List>
            {answer.tns_objects.map((o) => (
              <S.Card key={o.name}>
                <S.Name><a href={o.url} target="_blank" rel="noopener noreferrer">{o.name}</a></S.Name>
                <S.Badge>{o.separation_arcsec}″</S.Badge>
                <S.Meta>TNS{o.class ? ` · ${o.class}` : ' · unclassified'}{o.reporting_group ? ` · reported by ${o.reporting_group}` : ''}{o.discovery_date ? ` · discovered ${o.discovery_date.slice(0, 16)} UTC` : ''}</S.Meta>
              </S.Card>
            ))}
            {answer.optical_candidates.filter((c) => !answer.tns_objects.some((o) => o.name === c.object)).map((c, i) => (
              <S.Card key={`${c.object}-${i}`}>
                <S.Name>{c.link ? <a href={c.link} target="_blank" rel="noopener noreferrer">{c.object ?? 'candidate'}</a> : (c.object ?? 'candidate')}</S.Name>
                <S.Badge>{c.separation_arcsec}″</S.Badge>
                <S.Meta>Optical candidate for <Link to={`/novatrace/events/${encodeURIComponent(c.event)}`}>{c.event}</Link>{c.found_by.length ? ` · found by ${c.found_by.join(', ')}` : ''}{c.first_seen ? ` · first seen ${utc(c.first_seen)}` : ''}</S.Meta>
              </S.Card>
            ))}
          </S.List>
        </>}

        <S.Note>
          {nCover > 0
            ? 'Covering means the position lies inside an event\'s reported error region in this window. It is not an association: check the event\'s circulars.'
            : 'Starithm holds GCN notices and circulars since 1997, ATels, and LVK and IceCube alerts. Most optical transients have no high-energy counterpart, so an empty result is the usual one.'}
        </S.Note>
      </S.Main>
    </S.Root>
  );
}

function EventCard({ e, t }: { e: EventRow; t: string | null }) {
  const inside = e.credible_level != null ? e.credible_level <= 0.9 : (e.inside_error ?? 0) < 1;
  const sep = e.separation_deg != null ? formatSeparation(e.separation_deg) : null;
  const err = e.error_radius_deg != null ? formatSeparation(e.error_radius_deg) : null;
  return (
    <S.Card>
      <S.Name><S.Kind $color={kindColor(e.kind)}>{kindLabel(e.kind)}</S.Kind><Link to={`/novatrace/events/${encodeURIComponent(e.id)}`}>{e.name}</Link></S.Name>
      <S.Badge $in={inside}>
        {e.credible_level != null
          ? `inside the ${Math.max(1, Math.ceil(e.credible_level * 100))}% region`
          : `${inside ? 'inside error' : 'reaches within your radius'}${sep ? ` · ${sep} from centre` : ''}`}
      </S.Badge>
      <S.Meta>
        {e.instrument ?? 'instrument unknown'}{err ? `, error ${err}` : ''} · trigger <em>{utc(e.t0)}</em>{relative(e.t0, t)}
        {e.circulars != null ? ` · ${e.circulars} circular${e.circulars === 1 ? '' : 's'}` : ''}
        {e.distance_at_position_mpc ? ` · distance here ${e.distance_at_position_mpc.mu}${e.distance_at_position_mpc.sigma != null ? ` ± ${e.distance_at_position_mpc.sigma}` : ''} Mpc` : ''}
      </S.Meta>
    </S.Card>
  );
}

function Editor({ t, before, after, r, onApply }: { t: string | null; before: number; after: number; r: number; onApply: (c: Record<string, string | number | null>) => void }) {
  const [time, setTime] = useState(t ?? '');
  const [b, setB] = useState(before), [a, setA] = useState(after), [rad, setRad] = useState(r);
  const bad = time !== '' && Number.isNaN(new Date(time).getTime());
  return (
    <S.Editor>
      <div>
        <label htmlFor="pos-time">Time (UTC, ISO), e.g. the first detection or last non-detection</label>
        <S.Input id="pos-time" value={time} placeholder="2026-10-07T06:02:00Z" onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTime(e.target.value.trim())} />
      </div>
      <div>
        <label>Search before the time</label>
        <S.Choices>{[1, 14, 60, 365].map((d) => <S.Choice key={d} type="button" $on={b === d} onClick={() => setB(d)}>−{d === 365 ? '1 year' : `${d} d`}</S.Choice>)}</S.Choices>
      </div>
      <div>
        <label>Search after the time</label>
        <S.Choices>{[0, 1, 7].map((d) => <S.Choice key={d} type="button" $on={a === d} onClick={() => setA(d)}>+{d} d</S.Choice>)}</S.Choices>
      </div>
      <div>
        <label>Radius (your position's own uncertainty)</label>
        <S.Choices>{[2, 10, 60].map((x) => <S.Choice key={x} type="button" $on={rad === x} onClick={() => setRad(x)}>{x}″</S.Choice>)}</S.Choices>
      </div>
      <S.Actions>
        <S.Primary type="button" disabled={bad || b + a > 366} onClick={() => onApply({
          t: time || null, before: b === DEF.before ? null : b, after: a === DEF.after ? null : a, r: rad === DEF.r ? null : rad })}>Search</S.Primary>
        {bad && <S.Muted>That time is not valid.</S.Muted>}
      </S.Actions>
    </S.Editor>
  );
}
