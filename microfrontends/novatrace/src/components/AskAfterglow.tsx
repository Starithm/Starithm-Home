import { useMemo, useRef, useState } from 'react';
import type { PhotometryPoint } from '@novatrace/lib/askCosmos';
import { LcChart, LcLegend, LcTip, LcWrap } from '../styled_pages/EventRecord.styled';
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
const fmtDt = (s: number) => s < 120 ? `${Math.round(s)} s` : s < 7200 ? `${(s / 60).toFixed(s < 600 ? 1 : 0)} min`
  : s < 172800 ? `${(s / 3600).toFixed(s < 36000 ? 1 : 0)} h` : `${(s / 86400).toFixed(1)} d`;

/** "AT 2025ulz", "AT2025ulz", "ZTF25abjmnps/AT2025ulz" → one key per object, so name variants count once. */
const objectKey = (n: string) => (n.match(/\b(?:AT|SN)\s*\d{4}[a-z]+/i)?.[0] ?? n).replace(/^(?:AT|SN)\s*/i, '').toLowerCase();

export function AskAfterglow({ points, kind, onOpen }: { points: PhotometryPoint[]; kind?: string | null; onOpen: (key: string) => void }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const pts = useMemo(() => points.filter((p) => p.dtS > 0 && Number.isFinite(p.mag)), [points]);
  if (!pts.length) return null;

  const lx = pts.map((p) => Math.log10(p.dtS));
  const xa = Math.min(...lx) - 0.15, xb = Math.max(...lx) + 0.15;
  const mags = pts.flatMap((p) => (p.err ? [p.mag - p.err, p.mag + p.err] : [p.mag]));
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
            {pts.map((p, i) => (!p.limit && p.err ? (
              <g key={`e${i}`} className={`${cls(p)} err`}><line x1={x(p.dtS)} x2={x(p.dtS)} y1={y(p.mag - p.err)} y2={y(p.mag + p.err)} /></g>
            ) : null))}
            {pts.map((p, i) => (p.limit
              ? <path key={i} className={`${cls(p)} lim`} d={TRIANGLE(x(p.dtS), y(p.mag))} />
              : <circle key={i} className={`${cls(p)} ${p.family === 'white' ? 'open' : 'filled'} gcn`} cx={x(p.dtS)} cy={y(p.mag)} r={3.6} />))}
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
      </Card>
    </section>
  );
}
