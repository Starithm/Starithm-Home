import { useMemo, useRef, useState } from 'react';
import { SectionHead, SectionNote, Card, UrlLink, Disclaimer, LcScroll, LcWrap, LcChart, LcTip, LcLegend } from '../styled_pages/EventRecord.styled';
import { RecordSection, SectionToggle } from './RecordSection';

/* A supernova's or optical transient's light curve: AB magnitude (bright at the top) against days since
 * discovery, from the sources NovaTrace's enrich step stores (scripts/main/enrich/optical-curves.ts):
 *   tns         photometry reported to the Transient Name Server (whole sky: the only source for southern
 *               objects outside ZTF, e.g. SN 2026ahvu), plus the classification spectra and host
 *   alerce_ztf  ZTF via ALeRCE (detections and non-detections)
 *   fink_lsst   Rubin/LSST via Fink: difference-image flux in nJy, drawn as AB mag where positive
 *   atlas       ATLAS forced photometry at the position (c, o; every night ATLAS observed it), AB mag
 * Colour is the filter's wavelength, on the X-ray chart's validated hues: blue/green bands (u g B V, ATLAS
 * cyan) --chart-2, red (r R, ATLAS orange) --chart-3, near-IR (i z y J H K) --chart-1, white-light filters
 * (GOTO L, clear) neutral. Shape is the source: TNS diamonds, ZTF circles, LSST squares, ATLAS up-triangles; upper limits open
 * down-triangles, as on the X-ray chart. Each source's credit is the section's footnote. No points, no section. */

export interface OpticalCurve {
  source: string; sourceId?: string; quantity: string; unit: string | null; url: string | null; t0: string | null;
  series: { band: string; instrument?: string | null; points?: number[][]; limits?: number[][] }[];
  meta?: { spectra?: { obsdate: string | null; type: string | null; instrument: string | null; reporting_group: string | null }[];
           host?: string | null; host_redshift?: number | string | null; matched_by?: string | null } | null;
}

export type Fam = 'blue' | 'red' | 'ir' | 'white';
type Src = 'tns' | 'alerce_ztf' | 'fink_lsst' | 'atlas';
interface Pt { mjd: number; mag: number; err: number | null; limit: boolean; band: string; fam: Fam; src: Src; instrument: string | null }

const SOURCES: Record<Src, { label: string; shape: string }> = {
  tns: { label: 'Reported to TNS', shape: 'diamond' },
  alerce_ztf: { label: 'ZTF (ALeRCE)', shape: 'circle' },
  fink_lsst: { label: 'Rubin/LSST (Fink)', shape: 'square' },
  atlas: { label: 'ATLAS forced photometry', shape: 'triangle-up' },
};
export const FAMS: { id: Fam; label: string; cls: string }[] = [
  { id: 'blue', label: 'Blue–green (u g B V, ATLAS c)', cls: 'b-blue' },
  { id: 'red', label: 'Red (r R, ATLAS o)', cls: 'b-red' },
  { id: 'ir', label: 'Near-IR (i z y)', cls: 'b-ir' },
  { id: 'white', label: 'White light (GOTO L, clear)', cls: 'b-white' },
];
const FAM_CLS: Record<Fam, string> = { blue: 'b-blue', red: 'b-red', ir: 'b-ir', white: 'b-white' };

/** "ZTF g", "LSST i", "g-ZTF", "cyan-ATLAS", "L-GOTO", "z-P1", "Clear-" → a wavelength family. */
export function bandFamily(name: string): Fam {
  const n = name.trim();
  const key = (/\s/.test(n) ? n.split(/\s+/).pop()! : n.split('-')[0]).toLowerCase();
  if (['cyan', 'c', 'u', 'g', 'b', 'v'].includes(key)) return 'blue';
  if (['orange', 'o', 'r'].includes(key)) return 'red';
  if (['i', 'z', 'y', 'j', 'h', 'k', 'ks'].includes(key)) return 'ir';
  return 'white';
}

const isMag = (unit: string | null) => /\bmag\b/i.test(unit ?? '');   // not /mag/: 'nJy (difference image)' contains it

/** Every plottable point: magnitudes as given; LSST nJy → AB mag where the difference flux is positive. */
export function opticalPoints(curves: OpticalCurve[]): { pts: Pt[]; negative: number } {
  const pts: Pt[] = [];
  let negative = 0;
  for (const c of curves) {
    const src = c.source as Src;
    if (!SOURCES[src]) continue;
    const mag = isMag(c.unit);
    for (const b of c.series ?? []) {
      const fam = bandFamily(b.band);
      for (const p of b.points ?? []) {
        const [mjd, v, e] = p;
        if (!Number.isFinite(mjd) || v == null || !Number.isFinite(v)) continue;
        if (mag) { pts.push({ mjd, mag: v, err: e ?? null, limit: false, band: b.band, fam, src, instrument: b.instrument ?? null }); continue; }
        if (v <= 0) { negative++; continue; }
        pts.push({ mjd, mag: 31.4 - 2.5 * Math.log10(v), err: e != null ? (1.0857 * e) / v : null, limit: false, band: b.band, fam, src, instrument: b.instrument ?? null });
      }
      for (const l of b.limits ?? []) {
        const [mjd, v] = l;
        if (!Number.isFinite(mjd) || v == null || !Number.isFinite(v) || !mag) continue;
        pts.push({ mjd, mag: v, err: null, limit: true, band: b.band, fam, src, instrument: b.instrument ?? null });
      }
    }
  }
  return { pts, negative };
}

const W = 860, H = 320, L = 52, R = 12, T = 10, B = 34;
const mjdToDate = (mjd: number) => new Date((mjd - 40587) * 86400000);
const fmtDate = (mjd: number) => mjdToDate(mjd).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
const fmtDays = (d: number) => `${d >= 0 ? '+' : '−'}${Math.abs(d) < 10 ? Math.abs(d).toFixed(1) : Math.round(Math.abs(d))} d`;
const niceStep = (span: number) => [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((s) => span / s <= 8) ?? 2000;

const DIAMOND = (cx: number, cy: number, r: number) => `M${cx},${cy - r} L${cx + r},${cy} L${cx},${cy + r} L${cx - r},${cy} Z`;
export const TRIANGLE = (cx: number, cy: number) => `M${cx - 4},${cy - 4} L${cx + 4},${cy - 4} L${cx},${cy + 3} Z`;
/** ATLAS detections: a filled up-triangle, so it never reads as an (open, down) upper limit. */
const TRIANGLE_UP = (cx: number, cy: number, r: number) => `M${cx},${cy - r} L${cx + r},${cy + r * 0.75} L${cx - r},${cy + r * 0.75} Z`;

export function EventOpticalLightCurve({ curves, t0 }: { curves?: OpticalCurve[] | null; t0?: string | null }) {
  const optical = useMemo(() => (curves ?? []).filter((c) => SOURCES[c.source as Src]), [curves]);
  const { pts, negative } = useMemo(() => opticalPoints(optical), [optical]);
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  if (!pts.length) return null;

  // Days since discovery (the event's t0, which is the TNS discovery date for these events), else since the first point.
  const firstMjd = Math.min(...pts.map((p) => p.mjd));
  const refMjd = t0 ? Date.parse(t0) / 86400000 + 40587 : firstMjd;
  const ds = pts.map((p) => p.mjd - refMjd);
  const d0 = Math.min(...ds), d1 = Math.max(...ds);
  const pad = Math.max(0.5, (d1 - d0) * 0.04);
  const xa = d0 - pad, xb = d1 + pad;
  const mags = pts.flatMap((p) => (p.err ? [p.mag - p.err, p.mag + p.err] : [p.mag]));
  const ya = Math.floor((Math.min(...mags) - 0.3) * 2) / 2, yb = Math.ceil((Math.max(...mags) + 0.3) * 2) / 2;
  const x = (d: number) => L + ((d - xa) / (xb - xa || 1)) * (W - L - R);
  const y = (m: number) => T + ((m - ya) / (yb - ya || 1)) * (H - T - B);   // brighter (smaller) at the top
  const step = niceStep(xb - xa);
  const xTicks: number[] = [];
  for (let t = Math.ceil(xa / step) * step; t <= xb; t += step) xTicks.push(t);
  const yStep = yb - ya > 6 ? 2 : yb - ya > 3 ? 1 : 0.5;
  const yTicks: number[] = [];
  for (let m = Math.ceil(ya / yStep) * yStep; m <= yb; m += yStep) yTicks.push(m);

  // The logo goes in the emptiest corner (charts carry the Starithm mark).
  const corners = [[L + 4, T + 4], [W - R - 26, T + 4], [L + 4, H - B - 26], [W - R - 26, H - B - 26]] as const;
  const crowd = corners.map(([cx, cy]) => pts.filter((p, i) => Math.abs(x(ds[i]) - (cx + 10)) < 60 && Math.abs(y(p.mag) - (cy + 10)) < 40).length);
  const [lx, ly] = corners[crowd.indexOf(Math.min(...crowd))];

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r) return;
    const k = W / r.width, mx = (e.clientX - r.left) * k, my = (e.clientY - r.top) * (H / r.height);
    let best = -1, bd = (16 * k) ** 2;
    pts.forEach((p, i) => { const d = (x(ds[i]) - mx) ** 2 + (y(p.mag) - my) ** 2; if (d < bd) { bd = d; best = i; } });
    setHover(best >= 0 ? best : null);
  };
  const hp = hover != null ? pts[hover] : null;

  const fams = FAMS.filter((f) => pts.some((p) => p.fam === f.id));
  const srcs = (Object.keys(SOURCES) as Src[]).filter((s) => pts.some((p) => p.src === s));
  const hasLimits = pts.some((p) => p.limit);
  const count = (s: Src) => pts.filter((p) => p.src === s).length;
  const tns = optical.find((c) => c.source === 'tns');
  const spectra = tns?.meta?.spectra ?? [];
  const host = tns?.meta?.host ?? null;

  const mark = (p: Pt, i: number) => {
    const cx = x(ds[i]), cy = y(p.mag), cls = FAM_CLS[p.fam];
    if (p.limit) return <path key={i} className={`${cls} lim`} d={TRIANGLE(cx, cy)} />;
    if (p.src === 'tns') return <path key={i} className={`${cls} filled gcn`} d={DIAMOND(cx, cy, 6)} />;
    if (p.src === 'fink_lsst') return <rect key={i} className={`${cls} filled`} x={cx - 3} y={cy - 3} width={6} height={6} />;
    if (p.src === 'atlas') return <path key={i} className={`${cls} filled`} d={TRIANGLE_UP(cx, cy, 3.2)} />;
    return <circle key={i} className={`${cls} filled`} cx={cx} cy={cy} r={2.8} />;
  };

  return (
    <RecordSection id="optical-lightcurve">
      <SectionHead>
        <SectionToggle>Optical light curve</SectionToggle>
        <SectionNote>{srcs.map((s) => `${SOURCES[s].label} · ${count(s)}`).join(' · ')}</SectionNote>
      </SectionHead>
      <Card>
        <LcLegend>
          <div>
            {fams.map((f) => (
              <span key={f.id}><svg width="12" height="12" aria-hidden="true">
                <rect className={`${f.cls} ${f.id === 'white' ? 'open' : 'filled'}`} x="1.5" y="1.5" width="9" height="9" rx="2" /></svg>{f.label}</span>
            ))}
          </div>
          <div className="shapes">
            {srcs.map((s) => (
              <span key={s}><svg width="12" height="12" aria-hidden="true">
                {s === 'tns' ? <path className="filled" d={DIAMOND(6, 6, 5)} /> : s === 'fink_lsst'
                  ? <rect className="filled" x="2.5" y="2.5" width="7" height="7" /> : s === 'atlas'
                  ? <path className="filled" d={TRIANGLE_UP(6, 6.5, 4)} /> : <circle className="filled" cx="6" cy="6" r="3.5" />}
              </svg>{SOURCES[s].label}</span>
            ))}
            {hasLimits && <span><svg width="12" height="12" aria-hidden="true"><path className="lim" d="M2,3 L10,3 L6,10 Z" /></svg>Upper limit (fainter than)</span>}
          </div>
        </LcLegend>
        <LcScroll><LcWrap>
          <LcChart ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" onMouseMove={onMove} onMouseLeave={() => setHover(null)}
            aria-label={`Optical magnitude against days since discovery; ${srcs.map((s) => `${count(s)} points ${SOURCES[s].label}`).join(', ')}`}>
            {yTicks.map((m) => (
              <g key={`y${m}`}>
                <line className="grid" x1={L} x2={W - R} y1={y(m)} y2={y(m)} />
                <text className="axis" x={L - 6} y={y(m) + 3} textAnchor="end">{Number.isInteger(m) ? m : m.toFixed(1)}</text>
              </g>
            ))}
            {xTicks.map((t) => (
              <g key={`x${t}`}>
                <line className="grid" x1={x(t)} x2={x(t)} y1={T} y2={H - B} />
                <text className="axis" x={x(t)} y={H - B + 14} textAnchor="middle">{t === 0 ? '0' : `${t > 0 ? '+' : '−'}${Math.abs(t)} d`}</text>
              </g>
            ))}
            <text className="axis-title" x={(L + W - R) / 2} y={H - 4} textAnchor="middle">{t0 ? 'Days since discovery' : 'Days since first point'}</text>
            <text className="axis-title" transform={`translate(12 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle">AB magnitude</text>
            <image href="/logo_without_name.png" x={lx} y={ly} width={20} height={20} opacity={0.8} />
            {pts.map((p, i) => (!p.limit && p.err ? (
              <g key={`e${i}`} className={`${FAM_CLS[p.fam]} err`}>
                <line x1={x(ds[i])} x2={x(ds[i])} y1={y(p.mag - p.err)} y2={y(p.mag + p.err)} />
              </g>
            ) : null))}
            {pts.map((p, i) => (p.src !== 'tns' ? mark(p, i) : null))}
            {pts.map((p, i) => (p.src === 'tns' ? mark(p, i) : null))}
            {hp && <circle className="hover-ring" cx={x(ds[hover!])} cy={y(hp.mag)} r={7} />}
          </LcChart>
          {hp && (
            // Below the point when it is near the top (the scroll box would clip it), and kept inside the sides.
            <LcTip style={{
              left: `${Math.min(88, Math.max(12, (x(ds[hover!]) / W) * 100))}%`, top: `${(y(hp.mag) / H) * 100}%`,
              ...(y(hp.mag) / H < 0.35 ? { transform: 'translate(-50%, 14px)' } : {}),
            }}>
              <strong>{hp.limit ? '> ' : ''}{hp.mag.toFixed(2)}</strong> mag{!hp.limit && hp.err ? <span> ± {hp.err.toFixed(2)}</span> : null}
              {hp.limit ? <span> (limit)</span> : null}
              <br />{hp.band}{hp.instrument ? ` · ${hp.instrument}` : ''}
              <br />{fmtDate(hp.mjd)} · <span>{fmtDays(hp.mjd - refMjd)}</span>
              <br /><span>{SOURCES[hp.src].label}</span>
            </LcTip>
          )}
        </LcWrap></LcScroll>
        {(spectra.length > 0 || host) && (
          <Disclaimer>
            {host && <>Host galaxy (TNS): {host}{tns?.meta?.host_redshift != null ? `, z = ${tns.meta.host_redshift}` : ''}. </>}
            {spectra.length > 0 && <>Spectra reported to TNS ({spectra.length}): {spectra.map((s) => [s.obsdate?.slice(0, 10), s.type, s.instrument, s.reporting_group].filter(Boolean).join(', ')).join('; ')}.</>}
          </Disclaimer>
        )}
        {negative > 0 && <Disclaimer>{negative} Rubin epoch{negative === 1 ? '' : 's'} with a negative difference flux (fainter than the reference image) not drawn.</Disclaimer>}
        <Disclaimer>
          {optical.map((c, i) => (
            <span key={c.source}>{i ? ' ' : ''}
              {c.source === 'tns' && <>Photometry and spectra from the <UrlLink href={c.url ?? 'https://www.wis-tns.org'} target="_blank" rel="noopener noreferrer">Transient Name Server</UrlLink> (IAU), as reported by the discovering and classifying groups.</>}
              {c.source === 'alerce_ztf' && <>ZTF photometry of <UrlLink href={c.url ?? 'https://alerce.online'} target="_blank" rel="noopener noreferrer">{c.sourceId ?? 'the object'}</UrlLink> via the ALeRCE broker (Förster et al. <UrlLink href="https://ui.adsabs.harvard.edu/abs/2021AJ....161..242F" target="_blank" rel="noopener noreferrer">2021</UrlLink>).</>}
              {c.source === 'atlas' && <>ATLAS forced photometry at the position from the <UrlLink href="https://fallingstar-data.com/forcedphot/" target="_blank" rel="noopener noreferrer">ATLAS forced photometry server</UrlLink> (Tonry et al. <UrlLink href="https://ui.adsabs.harvard.edu/abs/2018PASP..130f4505T" target="_blank" rel="noopener noreferrer">2018</UrlLink>; Smith et al. <UrlLink href="https://ui.adsabs.harvard.edu/abs/2020PASP..132h5002S" target="_blank" rel="noopener noreferrer">2020</UrlLink>; Shingles et al. 2021); detections at S/N ≥ 3, otherwise 3σ limits.</>}
              {c.source === 'fink_lsst' && <>Rubin Observatory LSST photometry of <UrlLink href={c.url ?? 'https://lsst.fink-portal.org'} target="_blank" rel="noopener noreferrer">{c.sourceId ?? 'the object'}</UrlLink> via the Fink broker (Möller et al. <UrlLink href="https://ui.adsabs.harvard.edu/abs/2021MNRAS.501.3272M" target="_blank" rel="noopener noreferrer">2021</UrlLink>); difference-image flux shown as AB mag.</>}
            </span>
          ))}
        </Disclaimer>
      </Card>
    </RecordSection>
  );
}
