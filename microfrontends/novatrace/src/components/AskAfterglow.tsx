import { useMemo, useRef, useState } from 'react';
import type { PhotometryPoint } from '@novatrace/lib/askCosmos';
import { FitNote, LcChart, LcLegend, LcTip, LcWrap } from '../styled_pages/EventRecord.styled';
import { FAMS, TRIANGLE } from './EventOpticalLightCurve';
import { Card, SectionHead, SectionLabel, SectionNote } from '@novatrace/styled_pages/AskPage.styled';

/* An event's afterglow from its own circulars, beside the fact sheet on Ask Evren: AB magnitude (bright at the top)
 * against time since the burst on a log axis. The points are the values Starithm extracted from GCN circulars
 * (NovaTrace service/ask-photometry.ts); a Vega magnitude is drawn in AB and its reported value is in the tooltip.
 * Colour is the filter's wavelength (the event page's optical chart hues), open down-triangles are upper limits.
 * Clicking a point opens its circular. */

const W = 560, H = 260, L = 46, R = 10, T = 10, B = 34;
const TICKS: [number, string][] = [[1, '1 s'], [10, '10 s'], [60, '1 min'], [600, '10 min'], [3600, '1 h'], [36000, '10 h'],
  [86400, '1 d'], [864000, '10 d'], [8640000, '100 d']];
/** The fit from GET /api/public/events/:id/lightcurve-fit (only the fields drawn here). Same as the MCP fit_light_curve. */
export interface AfterglowFit {
  quality?: 'good' | 'fair' | 'poor'; quality_note?: string;
  fit: null | {
    model: string; alpha: number; alpha_err: number; alpha_after_break?: number; alpha_after_break_err?: number;
    t_break?: string; t_break_s?: number; t_break_range?: string; reduced_chi2: number | null; at_1_day: Record<string, number>;
  };
  n_points?: number; limits_in_conflict?: unknown[];
}
const LOG_1D = Math.log10(86400);
/** m_b(t) = m_b(1 d) + 2.5 α1 log10(min(t, t_b)/1 d) + 2.5 α2 log10(max(t, t_b)/t_b): the backend's model, continuous at t_b. */
export function fitMag(f: NonNullable<AfterglowFit['fit']>, band: string, t: number): number | null {
  const m1 = f.at_1_day[band];
  if (m1 == null || !(t > 0)) return null;
  const xv = Math.log10(t);
  if (f.t_break_s == null || f.alpha_after_break == null) return m1 + 2.5 * f.alpha * (xv - LOG_1D);
  const xb = Math.log10(f.t_break_s);
  return m1 + 2.5 * (f.alpha * (Math.min(xv, xb) - Math.min(LOG_1D, xb)) + f.alpha_after_break * (Math.max(xv - xb, 0) - Math.max(LOG_1D - xb, 0)));
}
/** Lines for the best-sampled bands only (a burst like GRB 221009A has 30+ bands), counted on the chart's own detections:
 *  the endpoint lists at most 80 points (the first 80 in time), so its list cut GRB 221009A's lines off at ~1.5 d.
 *  Vega bands are left out: the chart draws points in AB, the fit keeps Vega magnitudes as reported (their own offset,
 *  band "R (Vega)"), so a Vega line would sit off its points. */
export function fitBands(f: NonNullable<AfterglowFit['fit']>, pts: PhotometryPoint[], max = 3): string[] {
  const n = new Map<string, number>();
  for (const p of pts) if (!p.limit && p.band && f.at_1_day[p.band] != null && !/vega/i.test(p.reported?.system ?? '')) n.set(p.band, (n.get(p.band) ?? 0) + 1);
  return [...n.entries()].filter(([, k]) => k >= 3).sort((a, b) => b[1] - a[1]).slice(0, max).map(([b]) => b);
}
const fmtA = (v: number, e?: number) => `${v.toFixed(2)}${e != null ? ` ± ${e.toFixed(2)}` : ''}`;

const fmtDt = (s: number) => s < 120 ? `${Math.round(s)} s` : s < 7200 ? `${(s / 60).toFixed(s < 600 ? 1 : 0)} min`
  : s < 172800 ? `${(s / 3600).toFixed(s < 36000 ? 1 : 0)} h` : `${(s / 86400).toFixed(1)} d`;

/** "AT 2025ulz", "AT2025ulz", "ZTF25abjmnps/AT2025ulz" → one key per object, so name variants count once. */
const objectKey = (n: string) => (n.match(/\b(?:AT|SN)\s*\d{4}[a-z]+/i)?.[0] ?? n).replace(/^(?:AT|SN)\s*/i, '').toLowerCase();

export function AskAfterglow({ points, kind, onOpen, fit }: { points: PhotometryPoint[]; kind?: string | null; onOpen: (key: string) => void; fit?: AfterglowFit | null }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const pts = useMemo(() => points.filter((p) => p.dtS > 0 && Number.isFinite(p.mag)), [points]);
  if (!pts.length) return null;

  const lx = pts.map((p) => Math.log10(p.dtS));
  const xa = Math.min(...lx) - 0.15, xb = Math.max(...lx) + 0.15;
  // An error over 1 mag (a mis-read value in a circular; GRB 221009A has errors of 10+ mag) doesn't set the axis:
  // it stretched the chart to 0–38 mag. Its bar is clipped to the plot instead.
  const mags = pts.flatMap((p) => (p.err && p.err <= 1 ? [p.mag - p.err, p.mag + p.err] : [p.mag]));
  const ya = Math.floor((Math.min(...mags) - 0.3) * 2) / 2, yb = Math.ceil((Math.max(...mags) + 0.3) * 2) / 2;
  const x = (s: number) => L + ((Math.log10(s) - xa) / (xb - xa || 1)) * (W - L - R);
  const y = (m: number) => T + ((m - ya) / (yb - ya || 1)) * (H - T - B);   // brighter (smaller) at the top
  const xTicks = TICKS.filter(([s]) => Math.log10(s) >= xa && Math.log10(s) <= xb);
  const yStep = yb - ya > 6 ? 2 : yb - ya > 3 ? 1 : 0.5;
  const yTicks: number[] = [];
  for (let m = Math.ceil(ya / yStep) * yStep; m <= yb; m += yStep) yTicks.push(m);
  const fams = FAMS.filter((f) => pts.some((p) => p.family === f.id));
  const cls = (p: PhotometryPoint) => FAMS.find((f) => f.id === p.family)?.cls ?? 'b-white';
  const circulars = new Set(pts.map((p) => p.circular)).size;
  // Which object the values are about, once per object (name variants merged), first spelling kept.
  const objects = [...pts.reduce((m, p) => (p.objectName && !m.has(objectKey(p.objectName)) ? m.set(objectKey(p.objectName), p.objectName) : m),
    new Map<string, string>()).values()];
  // A GRB's optical counterpart is its afterglow; anything else (a GW / neutrino candidate) is a proposed counterpart.
  const title = String(kind ?? '').toLowerCase() === 'grb' ? 'Afterglow' : 'Counterpart light curve';

  // The fit (event page only): a line per best-sampled band over that band's own time range, coloured like its points.
  const f = fit?.fit ?? null;
  const lines = f ? fitBands(f, pts).map((band) => {
    const ts = pts.filter((p) => p.band === band && !p.limit).map((p) => p.dtS);
    const famOf = pts.find((p) => p.band === band)?.family ?? 'white';
    const lo = Math.log10(Math.min(...ts)), hi = Math.log10(Math.max(...ts));
    const xs = Array.from({ length: 41 }, (_, i) => 10 ** (lo + ((hi - lo) * i) / 40));
    const d = xs.map((t) => [t, fitMag(f, band, t)] as const).filter(([, m]) => m != null && m >= ya - 1 && m <= yb + 1)
      .map(([t, m], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)},${y(m!).toFixed(1)}`).join(' ');
    return { band, cls: FAMS.find((q) => q.id === famOf)?.cls ?? 'b-white', d };
  }).filter((l) => l.d) : [];
  const breakX = f?.t_break_s && Math.log10(f.t_break_s) >= xa && Math.log10(f.t_break_s) <= xb ? x(f.t_break_s) : null;

  const nearest = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r) return null;
    const k = W / r.width, mx = (e.clientX - r.left) * k, my = (e.clientY - r.top) * (H / r.height);
    let best = -1, bd = (16 * k) ** 2;
    pts.forEach((p, i) => { const d = (x(p.dtS) - mx) ** 2 + (y(p.mag) - my) ** 2; if (d < bd) { bd = d; best = i; } });
    return best >= 0 ? best : null;
  };
  const hp = hover != null ? pts[hover] : null;

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionHead>
        <SectionLabel>{title}</SectionLabel>
        <SectionNote>
          {objects.length ? `${objects.slice(0, 2).join(', ')}${objects.length > 2 ? ` +${objects.length - 2}` : ''} · ` : ''}
          {pts.length} values from {circulars} circular{circulars === 1 ? '' : 's'}
        </SectionNote>
      </SectionHead>
      <Card>
        <LcLegend>
          <div>
            {fams.map((f) => (
              <span key={f.id}><svg width="12" height="12" aria-hidden="true">
                <rect className={`${f.cls} ${f.id === 'white' ? 'open' : 'filled'}`} x="1.5" y="1.5" width="9" height="9" rx="2" /></svg>
                {f.id === 'blue' ? 'Blue–green (u g B V)' : f.id === 'red' ? 'Red (r R)' : f.id === 'ir' ? 'Near-IR (i z J H K)' : 'Unfiltered / clear'}</span>
            ))}
            {lines.length > 0 && <span><svg width="16" height="12" aria-hidden="true"><path className="fitline" style={{ ['--c' as any]: 'currentColor' }} d="M1,9 L15,3" /></svg>Fit ({lines.map((l) => l.band).join(', ')})</span>}
            {pts.some((p) => p.limit) && <span><svg width="12" height="12" aria-hidden="true"><path className="lim" style={{ ['--c' as any]: 'currentColor' }} d="M2,3 L10,3 L6,10 Z" /></svg>Upper limit (fainter than)</span>}
          </div>
        </LcLegend>
        <LcWrap style={{ minWidth: 0 }}>
          <LcChart ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" style={{ cursor: hover != null ? 'pointer' : 'default' }}
            onMouseMove={(e) => setHover(nearest(e))} onMouseLeave={() => setHover(null)}
            onClick={(e) => { const i = nearest(e); if (i != null) onOpen(pts[i].circular); }}
            aria-label={`${title}: AB magnitude against time since the trigger, ${pts.length} values from ${circulars} GCN circulars`}>
            {yTicks.map((m) => (
              <g key={`y${m}`}>
                <line className="grid" x1={L} x2={W - R} y1={y(m)} y2={y(m)} />
                <text className="axis" x={L - 6} y={y(m) + 3} textAnchor="end">{Number.isInteger(m) ? m : m.toFixed(1)}</text>
              </g>
            ))}
            {xTicks.map(([s, label]) => (
              <g key={`x${s}`}>
                <line className="grid" x1={x(s)} x2={x(s)} y1={T} y2={H - B} />
                <text className="axis" x={x(s)} y={H - B + 14} textAnchor="middle">{label}</text>
              </g>
            ))}
            <text className="axis-title" x={(L + W - R) / 2} y={H - 4} textAnchor="middle">{String(kind ?? '').toLowerCase() === 'grb' ? 'Time since the burst' : 'Time since the trigger'}</text>
            <text className="axis-title" transform={`translate(11 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle">AB magnitude</text>
            <image href="/logo_without_name.png" x={W - R - 24} y={T + 4} width={20} height={20} opacity={0.8} />
            {/* An error over 1 mag is a mis-read value (NovaTrace #409: the magnitude stored as its own error), not a
                measurement: no bar; the tooltip still gives it. */}
            {pts.map((p, i) => (!p.limit && p.err && p.err <= 1 ? (
              <g key={`e${i}`} className={`${cls(p)} err`}><line x1={x(p.dtS)} x2={x(p.dtS)} y1={y(p.mag - p.err)} y2={y(p.mag + p.err)} /></g>
            ) : null))}
            {pts.map((p, i) => (p.limit
              ? <path key={i} className={`${cls(p)} lim`} d={TRIANGLE(x(p.dtS), y(p.mag))} />
              : <circle key={i} className={`${cls(p)} ${p.family === 'white' ? 'open' : 'filled'} gcn`} cx={x(p.dtS)} cy={y(p.mag)} r={3.6} />))}
            {breakX != null && <line className="fitbreak" x1={breakX} x2={breakX} y1={T} y2={H - B} />}
            {lines.map((l) => <path key={l.band} className={`${l.cls} fitline`} d={l.d} />)}
            {hp && <circle className="hover-ring" cx={x(hp.dtS)} cy={y(hp.mag)} r={7} />}
          </LcChart>
          {hp && (
            <LcTip style={{
              left: `${Math.min(85, Math.max(15, (x(hp.dtS) / W) * 100))}%`, top: `${(y(hp.mag) / H) * 100}%`,
              ...(y(hp.mag) / H < 0.35 ? { transform: 'translate(-50%, 14px)' } : {}),
            }}>
              <strong>{hp.limit ? '> ' : ''}{hp.mag.toFixed(2)}</strong> AB{!hp.limit && hp.err ? <span> ± {hp.err.toFixed(2)}</span> : null}
              {hp.reported ? <span> (reported {hp.limit ? '> ' : ''}{hp.reported.value} {hp.reported.system})</span> : null}
              <br />{hp.band ?? 'band not given'}{hp.telescope ? ` · ${hp.telescope}` : ''}
              {objects.length > 1 && hp.objectName ? <><br />{hp.objectName}</> : null}
              <br /><span>{fmtDt(hp.dtS)} after the {String(kind ?? '').toLowerCase() === 'grb' ? 'burst' : 'trigger'} · GCN {hp.circular.replace(/^GCN-/, '')}</span>
            </LcTip>
          )}
        </LcWrap>
        {f && (
          <FitNote>
            <strong>{f.model === 'broken power law' ? 'Broken power law' : 'Power law'}</strong>, F ∝ t<sup>−α</sup>:{' '}
            {f.alpha_after_break != null
              ? <>α₁ = {fmtA(f.alpha, f.alpha_err)}, break at {f.t_break}{f.t_break_range ? ` (${f.t_break_range})` : ''}, α₂ = {fmtA(f.alpha_after_break, f.alpha_after_break_err)}</>
              : <>α = {fmtA(f.alpha, f.alpha_err)}</>}
            {' · '}{fit!.n_points} points{f.reduced_chi2 != null ? ` · χ²/dof ${f.reduced_chi2.toFixed(1)}` : ''}
            {fit!.quality && fit!.quality !== 'good' && fit!.quality_note && <><br /><span>Fit quality {fit!.quality}: {fit!.quality_note.replace(/ Look at points_used.*$/, '')}</span></>}
            {(fit!.limits_in_conflict?.length ?? 0) > 0 && <><br /><span>{fit!.limits_in_conflict!.length} reported upper limit{fit!.limits_in_conflict!.length === 1 ? ' is' : 's are'} fainter than the fit predicts at {fit!.limits_in_conflict!.length === 1 ? 'its' : 'their'} time.</span></>}
            <br /><span>Starithm's own fit to the magnitudes above: one decay index for all bands, each band its own offset; a break only when it clearly beats a single power law (ΔBIC &gt; 6). Not corrected for extinction. The same fit is available to AI assistants through the MCP tool fit_light_curve, with every point and its circular.</span>
          </FitNote>
        )}
      </Card>
    </section>
  );
}
