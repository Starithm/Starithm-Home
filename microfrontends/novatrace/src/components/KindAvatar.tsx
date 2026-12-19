import { useId } from 'react';

/* Feed "profile picture" for each event kind (user, 2026-12-19). Our own drawings, so no licence or
   credit, and nothing to download. Every event of a kind shares its picture. Colours here are
   artwork, not theme surfaces (allowed in check-no-raw-hex). Mockup: one per kind, chosen side by
   side against the old letter circles. */

/* Small deterministic starfield so a picture looks the same on every render. */
function stars(n: number, seed: number) {
  const out: { x: number; y: number; r: number; o: number }[] = [];
  let s = seed;
  const next = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < n; i++) {
    const a = next(), b = next(), c = next();
    out.push({ x: a * 100, y: b * 100, r: 0.4 + c * 0.8, o: 0.35 + a * 0.5 });
  }
  return out.map((p, i) => <circle key={`s${i}`} cx={p.x} cy={p.y} r={p.r} fill="#fff" opacity={p.o} />);
}

/* Spacetime sheet pulled into a well (z = -k/(r²+c)), seen from above at a tilt. Computed once. */
const GW_GRID: string[] = (() => {
  const N = 8, span = 1.4;
  const proj = (x: number, y: number) => {
    const z = -0.32 / (x * x + y * y + 0.22);
    return [50 + x * (34 + y * 6), 46 + y * 20 - z * 18];
  };
  const line = (pts: number[][]) => 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join(' L');
  const paths: string[] = [];
  for (let a = 0; a < N; a++) {
    const c = -span + (2 * span * a) / (N - 1);
    const h: number[][] = [], v: number[][] = [];
    for (let t = 0; t <= 40; t++) {
      const u = -span + (2 * span * t) / 40;
      h.push(proj(u, c));
      v.push(proj(c, u));
    }
    paths.push(line(h), line(v));
  }
  return paths;
})();

type Pic = (id: string) => JSX.Element;

const PICS: Record<string, Pic> = {
  grb: id => (
    <>
      <defs>
        <radialGradient id={`${id}d`}>
          <stop offset="0" stopColor="#fff" /><stop offset=".25" stopColor="#FFE7A8" />
          <stop offset=".6" stopColor="#E08A5A" stopOpacity=".7" /><stop offset="1" stopColor="#5B2A6E" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}j`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5FE3F0" stopOpacity="0" /><stop offset="1" stopColor="#9AF4FF" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill="#0B1020" />{stars(18, 3)}
      <ellipse cx="50" cy="52" rx="44" ry="13" transform="rotate(-18 50 52)" fill={`url(#${id}d)`} />
      <polygon points="44,0 50,50 56,0" fill={`url(#${id}j)`} transform="rotate(14 50 50)" />
      <polygon points="44,0 50,50 56,0" fill={`url(#${id}j)`} transform="rotate(194 50 50)" />
      <circle cx="50" cy="52" r="4.5" fill="#05040a" />
    </>
  ),
  gw: () => (
    <>
      <rect width="100" height="100" fill="#0D0A1C" />{stars(10, 7)}
      {GW_GRID.map((d, i) => <path key={i} d={d} fill="none" stroke="#B48CFF" strokeWidth="1" opacity=".6" />)}
      <circle cx="43" cy="68" r="5.5" fill="#fff" /><circle cx="57" cy="71" r="4" fill="#FFE7A8" />
    </>
  ),
  neutrino: id => (
    <>
      <defs>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7FD8FF" stopOpacity=".9" /><stop offset="1" stopColor="#2B5DFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill="#06142A" />
      {[20, 40, 60, 80].flatMap(x => [20, 40, 60, 80].map(y => <circle key={`${x}-${y}`} cx={x} cy={y} r="2" fill="#3F6FA8" opacity=".6" />))}
      <polygon points="10,10 95,55 55,95" fill={`url(#${id}c)`} opacity=".55" />
      <line x1="6" y1="6" x2="94" y2="94" stroke="#E8FBFF" strokeWidth="2.2" />
      <circle cx="40" cy="40" r="4" fill="#fff" /><circle cx="60" cy="60" r="3.4" fill="#BFF0FF" /><circle cx="80" cy="80" r="2.6" fill="#7FD8FF" />
    </>
  ),
  xray: id => (
    <>
      <defs>
        <radialGradient id={`${id}x`}>
          <stop offset="0" stopColor="#fff" /><stop offset=".15" stopColor="#DCEBFF" />
          <stop offset=".45" stopColor="#6E8BFF" stopOpacity=".6" /><stop offset="1" stopColor="#1A1240" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill="#0A0A1E" />{stars(16, 11)}
      <circle cx="50" cy="50" r="40" fill={`url(#${id}x)`} />
      {[0, 45, 90, 135].map(a => <rect key={a} x="49" y="10" width="2" height="80" fill="#fff" opacity=".35" transform={`rotate(${a} 50 50)`} />)}
    </>
  ),
  frb: () => (
    <>
      <rect width="100" height="100" fill="#120A12" />{stars(12, 17)}
      {[0, 1, 2, 3, 4].map(i => (
        <path key={i} d={`M${8 + i * 4} ${92 - i * 2} Q ${30 + i * 6} ${30 + i * 4} 92 ${10 + i * 7}`} fill="none"
          stroke={`hsl(${330 - i * 18} 90% ${70 - i * 6}%)`} strokeWidth="3" opacity={0.95 - i * 0.15} />
      ))}
    </>
  ),
  optical: id => (
    <>
      <defs>
        <radialGradient id={`${id}o`}>
          <stop offset="0" stopColor="#fff" /><stop offset=".2" stopColor="#FFF3C4" />
          <stop offset=".5" stopColor="#FF9A5A" stopOpacity=".6" /><stop offset="1" stopColor="#3A0F2A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill="#0E0A14" />{stars(22, 23)}
      <ellipse cx="38" cy="58" rx="30" ry="12" transform="rotate(-25 38 58)" fill="#6E5A8A" opacity=".45" />
      <circle cx="64" cy="38" r="26" fill={`url(#${id}o)`} />
      {[0, 90].map(a => <rect key={a} x="63" y="14" width="2" height="48" fill="#fff" opacity=".6" transform={`rotate(${a} 64 38)`} />)}
    </>
  ),
  solar: id => (
    <>
      <defs>
        <radialGradient id={`${id}s`} cx="15%" cy="100%" r="95%">
          <stop offset="0" stopColor="#FFF1B8" /><stop offset=".55" stopColor="#FFB23E" />
          <stop offset=".85" stopColor="#E0521C" /><stop offset="1" stopColor="#E0521C" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill="#140A08" />{stars(8, 31)}
      <circle cx="12" cy="104" r="72" fill={`url(#${id}s)`} />
      <path d="M38 52 C 42 18, 74 14, 76 44" fill="none" stroke="#FFD36E" strokeWidth="5" strokeLinecap="round" opacity=".9" />
      <path d="M42 50 C 48 28, 68 26, 70 44" fill="none" stroke="#FF8A3D" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      <circle cx="56" cy="27" r="5" fill="#fff" opacity=".9" />
    </>
  ),
  stellarFlare: id => (
    <>
      <defs>
        <radialGradient id={`${id}r`}>
          <stop offset="0" stopColor="#FFB08A" /><stop offset=".6" stopColor="#D0402A" /><stop offset="1" stopColor="#5A1020" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}f`}>
          <stop offset="0" stopColor="#fff" /><stop offset=".3" stopColor="#E6F0FF" stopOpacity=".9" /><stop offset="1" stopColor="#9DB8FF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill="#0E0810" />{stars(20, 37)}
      <circle cx="48" cy="54" r="30" fill={`url(#${id}r)`} />
      <circle cx="64" cy="36" r="18" fill={`url(#${id}f)`} />
      {[0, 90].map(a => <rect key={a} x="63" y="22" width="2" height="28" fill="#fff" opacity=".7" transform={`rotate(${a} 64 36)`} />)}
    </>
  ),
  tgf: id => (
    <>
      <defs>
        <radialGradient id={`${id}g`}>
          <stop offset="0" stopColor="#fff" /><stop offset=".3" stopColor="#D9C2FF" stopOpacity=".8" /><stop offset="1" stopColor="#7A4DFF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill="#070B18" />{stars(10, 41)}
      <circle cx="50" cy="190" r="118" fill="#123A6E" />
      <circle cx="50" cy="190" r="118" fill="none" stroke="#5FB8FF" strokeWidth="2" opacity=".7" />
      <ellipse cx="50" cy="70" rx="26" ry="9" fill="#3A4560" />
      <ellipse cx="40" cy="66" rx="14" ry="8" fill="#4A5675" />
      <path d="M52 62 L45 47 L53 47 L47 30" fill="none" stroke="#FFF3A8" strokeWidth="2.4" strokeLinejoin="round" />
      <circle cx="48" cy="26" r="14" fill={`url(#${id}g)`} />
    </>
  ),
  particles: () => (
    <>
      <rect width="100" height="100" fill="#0A0C14" />{stars(12, 43)}
      {[-34, -20, -9, 0, 9, 20, 34].map((dx, i) => (
        <line key={i} x1="50" y1="14" x2={50 + dx * 1.3} y2="96" stroke={i % 2 ? '#7FE0C0' : '#C9F7E6'} strokeWidth={i === 3 ? 2.2 : 1.3} opacity={i === 3 ? 0.95 : 0.6} />
      ))}
      {[[44, 58], [58, 66], [36, 78], [64, 84]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.8" fill="#fff" />)}
      <circle cx="50" cy="14" r="4.5" fill="#fff" />
    </>
  ),
  other: () => (
    <>
      <rect width="100" height="100" fill="#0E0B16" />{stars(26, 29)}
      <circle cx="50" cy="50" r="5" fill="#FFB400" />
    </>
  ),
};

/* kindKey() values that share a picture. */
const ALIAS: Record<string, string> = {
  sn: 'optical', supernova: 'optical', ot: 'optical', kilonova: 'optical',
  solar_flare: 'solar', 'solar flare': 'solar', solar: 'solar',
  stellar_flare: 'stellarFlare', 'stellar flare': 'stellarFlare', flare: 'stellarFlare',
  'terrestrial gamma-ray flash': 'tgf', terrestrial: 'tgf',
  particle: 'particles', 'cosmic ray': 'particles', cosmic_ray: 'particles', sep: 'particles',
};

export const hasKindPicture = (key: string) => key in PICS || key in ALIAS;

export function KindAvatar({ kind, label }: { kind: string; label: string }) {
  const id = useId().replace(/:/g, '');
  const pic = PICS[kind] ?? PICS[ALIAS[kind]] ?? PICS.other;
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" role="img" aria-label={label} style={{ display: 'block' }}>
      {pic(id)}
    </svg>
  );
}
