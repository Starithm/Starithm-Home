import React, { useState, useEffect, useRef } from 'react';
import { useSignIn, useAuth, useClerk } from '@clerk/react';
import { StarithmUserButton } from '@shared/components/StarithmUserButton';
import { saveReturnUrl } from '../../../shared/lib/auth';
import { API_ENDPOINTS, ASK_ASSISTANT } from '../../../shared/lib/config';
import { HeroSky } from './HeroSky';
import { HowItWorks } from './HowItWorks';
import {
  Page, Wrap, Header, NavRow, Brand, NavLinks, NavButton,
  Section, Stack, Kicker, H2, Muted, LiveDot, PrimaryButton, GhostButton,
  Hero, HeroRow, HeroCopy, H1, Lede, AskForm, VisuallyHidden, Chips,
  CardSlot, EventCard, CardHead, CardStats, CardRows, CardRow, CardFoot,
  Ticker, TickerLabel, TickerTrack, TickerRun, TickerDot,
  HeadRow, FlowRow, FlowSteps, Chat, Bubble, Cite,
  DeckRow, DeckTitle, DeckBody,
  TabsRow, TabList, TabItem, TabProgress, ShowPanel, Preview, PreviewBox,
  Graph, GraphNotes,
  SplitRow, Providers, ErrorNote, FormCard, FormTitle, FakeField, FieldRow,
  Closing, Contact, Footer, FooterCols,
} from '../styled_components/HomepageV3.styled';
import { CONTACT_EMAIL } from '@shared/lib/contact';

/* Homepage v3 (2026-11-12), built from the Claude Design canvas "Starithm homepage redesign"
   (docs/homepage-redesign-brief.md holds the facts it may state). Every number here is checked:
   the hero card is a real record and the accuracy figures are the published ones. */

/* Event-type colours mirror the legend the product paints (shared/components/ui/celestial-sphere.tsx). */
const TYPE_GRB = '#FF6B6B';
const TYPE_POSITION = '#4ECDC4';
const KIND_COLOR: Record<string, string> = { grb: TYPE_GRB, position: TYPE_POSITION, extracted: 'var(--accent-text)' };

const ASK_URL = '/novatrace/search';
const askHref = (q: string) => `${ASK_URL}?q=${encodeURIComponent(q)}`;
const ASK_EXAMPLES: [string, string][] = [
  ['Which telescopes observed S250818k?', 'Which telescopes observed S250818k?'],
  ['Kilonova candidates with a red near-infrared excess', 'Kilonova candidates, red NIR excess'],
];

/* GRB 260924A (canonical 811905208): times from its notices and circulars, checked 2026-11-12. */
const HERO_EVENT = { id: '811905208', name: 'GRB 260924A', redshift: '3.51', circulars: 29, notices: 10 };
const HERO_ROWS: [string, string, string][] = [
  ['T+4.4s', 'Fermi GBM notice', 'grb'],
  ['T+28m', 'GCN 45713 · Swift detection', 'grb'],
  ['T+4.0h', 'GCN 45715 · Swift-XRT position', 'position'],
  ['T+6.0h', 'GCN 45717 · optical afterglow, OSN 1.5 m', 'extracted'],
  ['T+1.3d', 'GCN 45740 · z = 3.51, CAHA 2.2 m', 'extracted'],
];

/* What it does, dealt as a deck. Each claim is live and backed (docs/homepage-redesign-brief.md). */
const FEATURES: { label: string; color: string; title: string; body: string; href?: string; cta?: string; feature?: boolean }[] = [
  { label: ASK_ASSISTANT.toUpperCase(), color: 'var(--accent-text)', feature: true, href: ASK_URL, cta: 'Try it →',
    title: 'Ask in plain English. Every sentence cites a circular.',
    body: 'Answers from about 45,000 GCN Circulars since 1997, recent ATels and GCN notices, each sentence linked to the circular it came from.' },
  { label: 'EVENT PAGES', color: 'var(--starithm-nebula-teal)', href: '/novatrace/events', cta: 'Browse events →',
    title: 'One page per event.',
    body: 'Notices timeline, circulars, best position, key facts, every reported observation, a sky map of the error region and a citation.' },
  { label: 'VALUES AS DATA', color: 'var(--starithm-golden-yellow)',
    title: 'A source on every value.',
    body: 'Magnitudes, upper limits, fluxes, fluences, T90 and redshifts read out of the circular text, each quoting the sentence it came from.' },
  { label: 'COUNTERPARTS', color: TYPE_GRB,
    title: 'Matched by time and position.',
    body: 'Related events with a false-alarm check, optical candidates from Lasair, TNS and Fink, known catalogue sources in the error region, and X-ray light curves.' },
  { label: 'LIVE', color: 'var(--starithm-nebula-teal)',
    title: 'New circulars appear within minutes.',
    body: 'Fermi, Swift, Einstein Probe, SVOM, LIGO/Virgo/KAGRA, IceCube, CHIME, MAXI and more, in one schema, updated as notices and circulars arrive.' },
];

/* Accuracy against independent catalogues, like for like (blog: how-accurate-is-starithm-extraction-part-2,
   2026-11-17): redshift vs Greiner by each value's stated error or written precision, T90 and fluence vs GRBweb's
   per-instrument tables in the catalogue's band. Lowest first. GBM fluence (39.4%) is left out: it measures the
   circulars' preliminary values against the redone catalogue, not the reading (the article says so). */
const ACCURACY: { label: string; short: string; note: string; value: number; muted?: boolean }[] = [
  { label: 'T90, Fermi-GBM', short: 'GBM T90', note: 'GBM circulars vs GRBweb’s GBM table, both 50–300 keV · 101 of 112 bursts · within 10%', value: 90.2 },
  { label: 'Redshift shown on the event page', short: 'Redshift', note: 'the one redshift shown per burst vs Greiner’s GRB table, same kind and method · 418 of 456 · within the stated error or written precision', value: 91.7 },
  { label: 'T90, Swift-BAT', short: 'BAT T90', note: 'BAT circulars vs GRBweb’s Swift table, 15–350 keV · 171 of 179 bursts · within 10%', value: 95.5 },
  { label: 'Fluence, Swift-BAT', short: 'BAT fluence', note: 'BAT circulars vs GRBweb’s Swift table, 15–150 keV · 177 of 183 bursts · within 10%', value: 96.7 },
];

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* A counter that ticks every `ms` unless motion is reduced; each animated block owns one so the
   rest of the page doesn't re-render with it. */
function useTick(ms: number, paused = false) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (paused || reducedMotion()) return;
    const id = setInterval(() => setT(x => x + 1), ms);
    return () => clearInterval(id);
  }, [ms, paused]);
  return t;
}

function AskBox({ id, placeholder, icon }: { id: string; placeholder: string; icon?: boolean }) {
  const [q, setQ] = useState('');
  return (
    <AskForm onSubmit={e => { e.preventDefault(); window.location.href = q.trim() ? askHref(q.trim()) : ASK_URL; }}>
      {icon && (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-text)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
        </svg>
      )}
      <VisuallyHidden htmlFor={id}>{ASK_ASSISTANT}</VisuallyHidden>
      <input id={id} type="text" value={q} onChange={e => setQ(e.target.value)} placeholder={placeholder} />
      <button type="submit">Ask</button>
    </AskForm>
  );
}

function HeroCard() {
  const t = useTick(1800);
  const active = t % HERO_ROWS.length;
  return (
    <EventCard href={`/novatrace/events/${HERO_EVENT.id}`} aria-label={`Open the ${HERO_EVENT.name} event page`}>
      <CardHead>
        <span><LiveDot $size={7} $still />{HERO_EVENT.name}</span>
        <span>● SIGNIFICANCE HIGH</span>
      </CardHead>
      <CardStats>
        <div><small>REDSHIFT</small><strong>{HERO_EVENT.redshift}</strong></div>
        <div><small>CIRCULARS</small><strong>{HERO_EVENT.circulars}</strong></div>
        <div><small>NOTICES</small><strong>{HERO_EVENT.notices}</strong></div>
      </CardStats>
      <CardRows>
        {HERO_ROWS.map(([time, what, kind], i) => (
          <CardRow key={time} $active={i === active}>
            <span>{time}</span><span>{what}</span><span style={{ color: KIND_COLOR[kind] }}>{kind}</span>
          </CardRow>
        ))}
      </CardRows>
      <CardFoot><span>Model-extracted · each value links to its circular</span><span>Open →</span></CardFoot>
    </EventCard>
  );
}

/* The newest circulars, live from NovaTrace (/api/public/latest). Nothing is shown until they load,
   and nothing if they don't: a "just in" strip must never show stale or sample rows. */
interface Latest { alertKey: string; label: string; event: string; canonicalId: string | null; date: string; what: string }
const eventColor = (name: string) =>
  /^GRB|^sb\d/i.test(name) ? TYPE_GRB : /^EP|^IceCube|^S\d{6}/.test(name) ? TYPE_POSITION : 'var(--accent-text)';
const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  return m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};

/* The newest circulars, or null while loading, or 'failed'. Never throws: the homepage renders without it.
   Times out after 8 s, and drops malformed items (no key or no valid date). */
function useLatest(): Latest[] | null | 'failed' {
  const [items, setItems] = useState<Latest[] | null | 'failed'>(null);
  useEffect(() => {
    let off = false;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const load = async (): Promise<Latest[] | null> => {
      try {
        const r = await fetch(API_ENDPOINTS.publicLatest, { signal: ctrl.signal });
        if (r.ok) return (await r.json()) as Latest[];
        // Until the endpoint is deployed, the dev server reads the heavy /api/alerts instead.
        if (!import.meta.env.DEV) return null;
        const all = await (await fetch(`${API_ENDPOINTS.alerts}?limit=12`, { signal: ctrl.signal })).json();
        return all.map((a: any) => {
          const subject = (String(a.data?.raw ?? '').match(/^SUBJECT:\s*(.+)$/m)?.[1] ?? '').trim();
          return { alertKey: a.alertKey, label: String(a.alertKey).replace(/^GCN-/, 'GCN '), event: a.event,
            canonicalId: a.canonicalId, date: a.date, what: subject.includes(':') ? subject.slice(subject.indexOf(':') + 1).trim() : subject };
        });
      } catch { return null; }
    };
    load().then(x => {
      clearTimeout(timer);
      if (off) return;
      const ok = Array.isArray(x) ? x.filter(k => k && k.alertKey && Number.isFinite(Date.parse(k.date))) : [];
      setItems(ok.length ? ok : 'failed');
    });
    return () => { off = true; clearTimeout(timer); ctrl.abort(); };
  }, []);
  return items;
}

function JustIn() {
  const latest = useLatest();
  const items = Array.isArray(latest) ? latest : null;
  if (!items) return null;
  /* Old rows can hold a circular's subject as their "event" ("The EP-WXT trigger … is likely a flare");
     a name is at most 3 words and 40 characters (NovaTrace normaliser isSpecificEventName). */
  const named = (e: string) => (e && e.length <= 40 && e.trim().split(/\s+/).length <= 3 ? e : '');
  const run = items.map(k => (
    <a key={k.alertKey} href={k.canonicalId ? `/novatrace/events/${encodeURIComponent(k.canonicalId)}` : '/novatrace/events'}>
      <TickerDot $color={eventColor(k.event)} />
      {named(k.event) && <span className="ev">{named(k.event)}</span>}
      <span className="what">{k.label} · {k.what}</span>
      <span className="ago">{ago(k.date)}</span>
    </a>
  ));
  return (
    <Ticker aria-label="Latest circulars">
      <TickerLabel href="/novatrace/events"><LiveDot $size={6} />JUST IN</TickerLabel>
      <TickerTrack>
        <TickerRun $seconds={Math.max(90, items.length * 14)}>{run}<span aria-hidden="true" style={{ display: 'contents' }}>{run}</span></TickerRun>
      </TickerTrack>
    </Ticker>
  );
}

/* The assistant flow (2026-12-04, replaces the "Problem" slides): a real question as a researcher would ask it
   in their own assistant, and the answer Starithm's MCP server gave (search_position, checked 2026-12-04), each
   value with its source. GRB 261007A = canonical sb26100701. */
const FLOW_Q = 'What happened at RA 11.614, Dec −17.692 around 7 October 2026?';
const FLOW_ANSWER: { what: string; detail: string; src: string; href: string }[] = [
  { what: 'GRB 261007A', detail: 'SVOM gamma-ray burst, error circle covers the position', src: 'Starithm event record',
    href: '/novatrace/events/sb26100701' },
  { what: 'Einstein Probe X-ray detection', detail: 'the same burst, 52″ away', src: 'Starithm event record',
    href: '/novatrace/events/sb26100701' },
  { what: 'ZTF26abzxgsr · AT 2026aepi', detail: 'optical afterglow, 1.6″ away, first seen 22 min after the burst',
    src: 'ALeRCE · GCN 45843', href: 'https://alerce.online/object/ZTF26abzxgsr' },
  { what: 'z = 2.101', detail: 'redshift, VLT/X-shooter', src: 'GCN 45829', href: 'https://gcn.nasa.gov/circulars/45829' },
];
const FLOW_STEPS: [string, string][] = [
  ['You ask', 'An event name, a sky position and time, or a question across many events, in Claude, ChatGPT or here.'],
  ['Starithm looks it up', 'GCN notices and circulars, gravitational-wave sky maps, broker candidates and catalogues, in one record.'],
  ['You get a cited answer', 'Every value links to the circular or source it came from. Uncertain values are marked as such.'],
];
const MCP_SETUP = '/blog/posts/starithm-mcp-server';

function AssistantFlow() {
  return (
    <Section $alt aria-labelledby="flow-h">
      <Wrap>
        <FlowRow>
          <Chat aria-label="Example: a question and Starithm's answer">
            <Bubble $you><small>YOU</small>{FLOW_Q}</Bubble>
            <Bubble>
              <small>STARITHM</small>
              <span>One gamma-ray burst covers that position, seen in gamma rays, X-rays and optical:</span>
              <ul>
                {FLOW_ANSWER.map(x => (
                  <li key={x.what}>
                    <b>{x.what}</b> <span>{x.detail}</span>
                    <Cite href={x.href} {...(x.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{x.src}</Cite>
                  </li>
                ))}
              </ul>
              <span className="note">No gravitational-wave event covered it. Optical data credited to ALeRCE.</span>
            </Bubble>
          </Chat>
          <Stack $gap={22}>
            <Kicker>Ask from your assistant</Kicker>
            <H2 id="flow-h">Ask the transient sky. Get answers you can cite.</H2>
            <FlowSteps>
              {FLOW_STEPS.map(([t, d], i) => <li key={t}><b>{i + 1}</b><div><strong>{t}</strong><span>{d}</span></div></li>)}
            </FlowSteps>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <PrimaryButton href={MCP_SETUP}>Use it in your assistant <span aria-hidden="true">→</span></PrimaryButton>
              <GhostButton href={askHref(FLOW_Q)}>Try it here</GhostButton>
            </div>
          </Stack>
        </FlowRow>
      </Wrap>
    </Section>
  );
}

/* What it does: features listed on the left, the current one shown on the right with a preview; it
   advances every few seconds (paused on hover). Chosen 2026-11-12 over a card deck, an expanding row and a
   peek carousel. */
const DEAL_MS = 4500;
function useDeal(paused: boolean) {
  const [top, setTop] = useState(0);
  const t = useTick(DEAL_MS, paused);
  useEffect(() => { if (t > 0) setTop(x => (x + 1) % FEATURES.length); }, [t]);
  return [top, setTop] as const;
}
const featureHead = (
  <Stack $gap={14} style={{ alignItems: 'center' }}>
    <H2>One page per event. A source on every value.</H2>
    <Muted $size={15} style={{ maxWidth: 520 }}>
      Every notice and circular about an event, read, linked and kept in one record you can search, open and cite.
    </Muted>
  </Stack>
);
/* What each feature looks like, with real data: GRB 260924A (canonical 811905208) as stored on
   2026-11-12, and the live circular feed. The Ask Evren answer is written from GCN 45740 and labelled as
   an example, not shown as a live answer. */
function FeaturePreview({ label }: { label: string }) {
  const latest = useLatest();
  if (label === 'EVENT PAGES') return (
    <PreviewBox>
      <div className="facts">
        <div><small>EVENT</small><b>GRB 260924A</b></div>
        <div><small>TRIGGER</small><b>2026-09-24 01:13:23 UTC</b></div>
        <div><small>BEST POSITION · SWIFT-XRT, GCN 45715</small><b>RA 133.7628° Dec +12.0433° ±2.1″</b></div>
        <div><small>REDSHIFT · GCN 45740</small><b>z = 3.51</b></div>
      </div>
      <div className="note">29 circulars · 10 notices · every value links to its source</div>
    </PreviewBox>
  );
  if (label === 'VALUES AS DATA') return (
    <PreviewBox>
      <table>
        <thead><tr><th>Band</th><th>Magnitude</th><th>Time</th><th>Telescope</th><th>Source</th></tr></thead>
        <tbody>
          <tr><td>white</td><td>14.68 ± 0.02</td><td>T+158 s</td><td>Swift/UVOT</td><td>GCN 45735</td></tr>
          <tr><td>u</td><td>17.33 ± 0.24</td><td>T+334 s</td><td>Swift/UVOT</td><td>GCN 45735</td></tr>
          <tr><td>b</td><td>15.71 ± 0.03</td><td>T+3637 s</td><td>Swift/UVOT</td><td>GCN 45735</td></tr>
        </tbody>
      </table>
      <div className="quote">“white 158 308 147 14.68 +/- 0.02”, the line each value is read from</div>
    </PreviewBox>
  );
  if (label === 'COUNTERPARTS') return (
    <PreviewBox>
      <svg viewBox="0 0 520 150" role="img" aria-label="GRB 260924A localisation narrowing from the Fermi GBM circle to the Swift-XRT position and the optical afterglow">
        <circle cx={150} cy={75} r={66} fill="none" stroke="rgba(255, 107, 107, 0.6)" strokeDasharray="4 4" />
        <circle cx={150} cy={75} r={9} fill="none" stroke="var(--starithm-nebula-teal)" />
        <circle cx={150} cy={75} r={2.5} fill="var(--accent-text)" />
        <line x1={150} y1={75} x2={240} y2={75} stroke="rgba(231, 223, 221, 0.2)" />
        <text x={248} y={42}>Fermi GBM · 1.6° (T+9 min)</text>
        <text x={248} y={79}>Swift-XRT · 2.1″ (GCN 45715)</text>
        <text x={248} y={116}>optical afterglow (GCN 45717)</text>
        <circle cx={240} cy={38} r={3} fill="rgba(255, 107, 107, 0.8)" />
        <circle cx={240} cy={75} r={3} fill="var(--starithm-nebula-teal)" />
        <circle cx={240} cy={112} r={3} fill="var(--accent-text)" />
      </svg>
      <div className="note">GRB 260924A: the error region narrowing as reports arrive (not to scale)</div>
    </PreviewBox>
  );
  if (label === 'LIVE') return (
    <PreviewBox>
      <div className="live">
        {(Array.isArray(latest) ? latest : []).slice(0, 4).map(k => (
          <a key={k.alertKey} href={k.canonicalId ? `/novatrace/events/${encodeURIComponent(k.canonicalId)}` : '/novatrace/events'}>
            <TickerDot $color={eventColor(k.event)} />
            <span className="what">{k.label} · {k.what}</span>
            <span className="ago">{ago(k.date)}</span>
          </a>
        ))}
        {latest === null && <span className="note">Loading the latest circulars…</span>}
        {latest === 'failed' && <span className="note">The latest circulars are on the <a href="/novatrace/events" style={{ display: 'inline', color: 'var(--accent-text)' }}>events page →</a></span>}
      </div>
    </PreviewBox>
  );
  return (
    <PreviewBox>
      <div className="q">What redshift was measured for GRB 260924A?</div>
      <div className="a">
        A spectroscopic redshift of z = 3.51 ± 0.10 was measured with the CAHA 2.2 m telescope.<span className="cite">GCN 45740</span>
      </div>
      <div className="note">Example answer, written from GCN 45740</div>
    </PreviewBox>
  );
}

function FeatureTabs() {
  const [hold, setHold] = useState(false);
  const [top, setTop] = useDeal(hold);
  const f = FEATURES[top];
  return (
    <DeckRow>
      {featureHead}
      <TabsRow onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
        <TabList role="tablist" aria-label="What it does">
          {FEATURES.map((x, i) => (
            <TabItem key={x.label} $on={i === top} role="tab" aria-selected={i === top} onClick={() => setTop(i)}>
              <Kicker $color={x.color}>{x.label}</Kicker>
              <span className="t">{x.title}</span>
              <TabProgress key={`${i}-${top}`} $on={i === top} $ms={DEAL_MS} $paused={hold} />
            </TabItem>
          ))}
        </TabList>
        <ShowPanel as={f.href ? 'a' : 'div'} href={f.href} role="tabpanel">
          <Stack $gap={14}>
            <Kicker $color={f.color}>{f.label}</Kicker>
            <DeckTitle style={{ fontSize: 30 }}>{f.title}</DeckTitle>
          </Stack>
          <Preview><FeaturePreview label={f.label} /></Preview>
          <Stack $gap={12}>
            <DeckBody>{f.body}</DeckBody>
            {f.cta && <Muted $size={13} style={{ color: 'var(--accent-text)' }}>{f.cta}</Muted>}
          </Stack>
        </ShowPanel>
      </TabsRow>
    </DeckRow>
  );
}


/* A grid graph drawn by one dot: it traces a neon line through the four values, and as it reaches each one
   a stem drops to the baseline so the value still reads on its own (they are separate measurements, not a
   series). The axis starts at 0 so heights compare honestly. Drawn once, when the block scrolls into view. */
const GW = 1100, GH = 300, PAD_L = 44, PAD_B = 34, PAD_T = 34;
const DRAW_MS = 2600;
function AccuracyGraph() {
  const ref = useRef<HTMLElement>(null);
  const lineRef = useRef<SVGPathElement>(null);
  const [p, setP] = useState(reducedMotion() ? 1 : 0);
  const [go, setGo] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || p >= 1) return;
    if (typeof IntersectionObserver === 'undefined') { setP(1); return; }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { setGo(true); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!go) return;
    let raf = 0;
    const start = performance.now();
    const frame = (now: number) => { const x = Math.min(1, (now - start) / DRAW_MS); setP(x); if (x < 1) raf = requestAnimationFrame(frame); };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [go]);
  const plotH = GH - PAD_B - PAD_T, plotW = GW - PAD_L;
  const y = (v: number) => PAD_T + plotH * (1 - v / 100);
  const slot = plotW / ACCURACY.length;
  const pts = ACCURACY.map((a, i) => ({ ...a, x: PAD_L + slot * (i + 0.5), y: y(a.value) }));
  const d = pts.map((q, i) => `${i ? 'L' : 'M'} ${q.x} ${q.y}`).join(' ');
  // Share of the line's length at which the dot reaches each point.
  const seg = pts.slice(1).map((q, i) => Math.hypot(q.x - pts[i].x, q.y - pts[i].y));
  const total = seg.reduce((n, x) => n + x, 0);
  const at = pts.map((_, i) => seg.slice(0, i).reduce((n, x) => n + x, 0) / total);
  const len = lineRef.current?.getTotalLength() ?? total;
  const dot = lineRef.current && p > 0 && p < 1 ? lineRef.current.getPointAtLength(p * len) : null;
  return (
    <Graph ref={ref as React.RefObject<HTMLElement>}>
      <svg viewBox={`0 0 ${GW} ${GH}`} role="img"
        aria-label={ACCURACY.map(a => `${a.label}: ${a.value.toFixed(1)}%`).join('; ')}>
        <g className="grid">
          {[0, 20, 40, 60, 80, 100].map(v => (
            <g key={v}>
              <line x1={PAD_L} x2={GW} y1={y(v)} y2={y(v)} className={v === 0 ? 'base' : undefined} />
              <text className="tick" x={PAD_L - 10} y={y(v) + 4} textAnchor="end">{v}%</text>
            </g>
          ))}
          {pts.map((_, i) => <line key={i} x1={PAD_L + slot * (i + 1)} x2={PAD_L + slot * (i + 1)} y1={PAD_T} y2={y(0)} />)}
        </g>
        <path ref={lineRef} className="trace" d={d} style={{ strokeDasharray: total, strokeDashoffset: total * (1 - p) }} />
        {pts.map((q, i) => {
          const reached = p >= at[i] - 1e-6;
          return (
            <g key={q.label} className={`pt${reached ? ' on' : ''}`}>
              <line className={`stem${q.muted ? ' muted' : ''}`} x1={q.x} x2={q.x} y1={q.y} y2={y(0)} />
              <circle className={`mark${q.muted ? ' muted' : ''}`} cx={q.x} cy={q.y} r={6} />
              <text className={`val${q.muted ? ' muted' : ''}`} x={q.x} y={q.y - 16} textAnchor="middle">{q.value.toFixed(1)}%</text>
              <text className="xlab" x={q.x} y={GH - 10} textAnchor="middle">{q.short}</text>
            </g>
          );
        })}
        {dot && <circle className="pen" cx={dot.x} cy={dot.y} r={7} />}
      </svg>
      <GraphNotes>
        {ACCURACY.map(a => <li key={a.label}><b>{a.short}</b>{a.note}</li>)}
      </GraphNotes>
    </Graph>
  );
}

/* Clerk OAuth strategies — these three are what the privacy policy documents and
   what the Clerk instance is configured for. LinkedIn is the OIDC variant on v6. */
const PROVIDERS = [
  {
    id: 'oauth_github',
    label: 'GitHub',
    icon: (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 2-.27c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
      </svg>
    ),
  },
  {
    id: 'oauth_google',
    label: 'Google',
    icon: (
      <svg width="15" height="15" viewBox="0 0 18 18" aria-hidden="true">
        <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z" />
        <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z" />
        <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z" />
        <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z" />
      </svg>
    ),
  },
  {
    id: 'oauth_linkedin_oidc',
    label: 'LinkedIn',
    icon: (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="#0A66C2" aria-hidden="true">
        <path d="M13.63 13.63h-2.37V9.92c0-.89-.02-2.03-1.24-2.03-1.24 0-1.43.97-1.43 1.97v3.77H6.22V6h2.28v1.04h.03c.32-.6 1.09-1.24 2.25-1.24 2.4 0 2.85 1.58 2.85 3.64v4.19ZM3.55 4.96a1.38 1.38 0 1 1 0-2.75 1.38 1.38 0 0 1 0 2.75Zm1.19 8.67H2.36V6h2.38v7.63ZM14.82 0H1.18C.53 0 0 .52 0 1.16v13.68C0 15.48.53 16 1.18 16h13.64c.65 0 1.18-.52 1.18-1.16V1.16C16 .52 15.47 0 14.82 0Z" />
      </svg>
    ),
  },
];
export function Homepage() {
  const { signIn } = useSignIn();
  const { isSignedIn } = useAuth();
  const { openSignIn } = useClerk();
  const [busy, setBusy] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const openModal = () => {
    saveReturnUrl();
    openSignIn({ forceRedirectUrl: window.location.href });
  };

  /* Provider-specific OAuth via Clerk's SSO flow.
     `redirectUrl` is where the user lands once SSO completes; `redirectCallbackUrl`
     is the intermediate route Clerk returns to when the session needs more
     information, and is handled by <AuthenticateWithRedirectCallback /> registered
     at /sso-callback in src/App.tsx — without that route the flow dead-ends.
     signIn.sso() resolves with { error } rather than throwing, so check both that
     and the catch, falling back to the standard modal (which lists every enabled
     provider) rather than stranding the user. */
  /* The early-researcher sign-in lands on the events page, not back here. */
  const EVENTS_AFTER_SIGN_IN = `${window.location.origin}/novatrace/events`;
  const signInWith = async (strategy: string) => {
    setAuthError(null);
    if (!signIn) {
      openSignIn({ forceRedirectUrl: EVENTS_AFTER_SIGN_IN });
      return;
    }
    saveReturnUrl();
    setBusy(strategy);
    try {
      const { error } = await signIn.sso({
        strategy: strategy as never,
        redirectUrl: EVENTS_AFTER_SIGN_IN,
        redirectCallbackUrl: `${window.location.origin}/sso-callback`,
      });
      if (error) throw error;
    } catch {
      setBusy(null);
      setAuthError('Could not open that provider — showing all sign-in options instead.');
      openSignIn({ forceRedirectUrl: EVENTS_AFTER_SIGN_IN });
    }
  };

  return (
    <Page>
      <Header>
        <Wrap>
          <NavRow>
            <Brand href="/">
              <img src="/logo_without_name.png" alt="" width={23} height={23} />
              <span>STARITHM</span>
            </Brand>
            <NavLinks aria-label="Main">
              <a href="/novatrace/events" className="hide-sm">NovaTrace</a>
              <a href={ASK_URL}>{ASK_ASSISTANT}</a>
              <a href="/blog" className="hide-sm">Blog</a>
              {isSignedIn ? <StarithmUserButton /> : <NavButton type="button" onClick={openModal}>Sign in</NavButton>}
            </NavLinks>
          </NavRow>
        </Wrap>
      </Header>

      <Hero>
        <HeroSky />
        <Wrap>
          <HeroRow>
            <HeroCopy>
              <Stack $gap={16}>
                <Kicker>An operating system for observational astronomy</Kicker>
                <H1>Astronomy&rsquo;s <em>memory</em> layer.</H1>
                <Lede>
                  A transient is announced in seconds and understood over months. Starithm holds the whole
                  arc, machine notice &rarr; final measurement, as one structured record you can open, cite and follow.
                </Lede>
              </Stack>
              <Stack $gap={12} style={{ maxWidth: 563 }}>
                <AskBox id="ask" icon placeholder={`${ASK_ASSISTANT}: what redshift was measured for GRB 221009A?`} />
                <Chips>{ASK_EXAMPLES.map(([q, label]) => <a key={q} href={askHref(q)}>{label}</a>)}</Chips>
              </Stack>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <PrimaryButton href="/novatrace/events">Open NovaTrace <span aria-hidden="true">→</span></PrimaryButton>
                {!isSignedIn && <GhostButton href="#signin">Become an early researcher</GhostButton>}
              </div>
              <Muted $size={11} style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <LiveDot />Live · new circulars are read within minutes of publication
              </Muted>
            </HeroCopy>
            <CardSlot><HeroCard /></CardSlot>
          </HeroRow>
        </Wrap>
      </Hero>

      <JustIn />

      <AssistantFlow />

      <Section>
        <Wrap>
          <FeatureTabs />
        </Wrap>
      </Section>

      <Section $alt>
        <Wrap>
          <Stack $gap={36}>
            <HeadRow>
              <H2>Measured, not claimed.</H2>
              <GhostButton href="/blog/posts/how-accurate-is-starithm-extraction-part-2">How we measured →</GhostButton>
            </HeadRow>
            <AccuracyGraph />
          </Stack>
        </Wrap>
      </Section>

      <Section>
        <Wrap>
          <Stack $gap={32}>
            <H2>From alert to event page.</H2>
            <HowItWorks />
          </Stack>
        </Wrap>
      </Section>

      <Section $alt id="signin">
        <Wrap>
          <SplitRow>
            <Stack $gap={25}>
              <Kicker>Become an early research user</Kicker>
              <H2 $size={36}>Starithm is new. Help shape it.</H2>
              <Muted $size={15} style={{ maxWidth: 440 }}>
                We fix things as fast as researchers find them. Sign in to follow events, add what you saw, correct
                what we got wrong, and tell us what your work needs next.
              </Muted>
              {isSignedIn ? (
                <Stack $gap={12}>
                  <Muted>You&rsquo;re signed in. Open any event to add an observation or a correction.</Muted>
                  <div><PrimaryButton href="/novatrace/events">Go to events <span aria-hidden="true">→</span></PrimaryButton></div>
                </Stack>
              ) : (
                <>
                  <Providers>
                    {PROVIDERS.map(p => (
                      <button key={p.id} type="button" onClick={() => signInWith(p.id)} disabled={busy !== null}
                        aria-label={`Continue with ${p.label}`}>
                        {p.icon}{busy === p.id ? 'Redirecting…' : `Continue with ${p.label}`}
                      </button>
                    ))}
                  </Providers>
                  {authError && <ErrorNote role="alert" $color={TYPE_GRB}>{authError}</ErrorNote>}
                </>
              )}
              <Muted $size={11}>Read anything. Sign in to weigh in. Free.{!isSignedIn && ' After signing in you land on the events page.'}</Muted>
            </Stack>
            <div>
              <FormCard aria-hidden="true">
                <div><span>{HERO_EVENT.name}</span><span>Observations</span></div>
                <div>
                  <FormTitle>Add an observation or a correction</FormTitle>
                  <FieldRow><FakeField>Telescope</FakeField><FakeField>Filter · magnitude</FakeField></FieldRow>
                  <FakeField $tall>Source and a note</FakeField>
                  <PrimaryButton as="span" style={{ alignSelf: 'flex-end', minHeight: 42, padding: '0 18px', fontSize: 12 }}>Sign in to post</PrimaryButton>
                </div>
              </FormCard>
            </div>
          </SplitRow>
        </Wrap>
      </Section>

      <Closing>
        <Wrap $narrow>
          <H2 $size={36}>Built for astronomers.</H2>
          <Contact style={{ marginTop: 0 }}>
            <Muted $size={15}>
              Values are extracted by language models, and each links to its circular. If you spot an error, have
              observations or data to add, or want to help shape what we build, we&rsquo;d like to hear from you.
            </Muted>
            <div>
              <GhostButton href={`mailto:${CONTACT_EMAIL}`} aria-label={`Email ${CONTACT_EMAIL}`}>Email</GhostButton>
              <GhostButton href="https://www.linkedin.com/company/starithm" target="_blank" rel="noopener noreferrer">LinkedIn</GhostButton>
            </div>
          </Contact>
        </Wrap>
      </Closing>

      <Footer>
        <Wrap>
          <Stack $gap={9}>
            <Brand href="/"><img src="/logo_without_name.png" alt="" width={22} height={22} /><span>STARITHM</span></Brand>
            <Muted $size={12}>Built on public GCN data. © {new Date().getFullYear()}</Muted>
          </Stack>
          <FooterCols>
            <div><span>Product</span><a href="/novatrace/events">NovaTrace</a><a href="/outreach">Outreach</a><a href="/novatrace/status">Status</a></div>
            <div><span>Writing</span><a href="/blog">Blog</a><a href="/blog/roadmap">Roadmap</a></div>
            <div>
              <span>Contact</span>
              <a href={`mailto:${CONTACT_EMAIL}`}>Email</a>
              {/* Platform names, not handles: @starithm_ai and @starithm.ai differ only by underscore vs dot. */}
              <a href="https://x.com/starithm_ai" target="_blank" rel="noopener noreferrer" aria-label="Starithm on X (@starithm_ai)">X</a>
              <a href="https://www.instagram.com/starithm.ai/" target="_blank" rel="noopener noreferrer" aria-label="Starithm on Instagram (@starithm.ai)">Instagram</a>
              <a href="/privacy">Privacy</a>
            </div>
          </FooterCols>
        </Wrap>
      </Footer>
    </Page>
  );
}
