import styled, { css } from 'styled-components';
import { GOLD, PLATINUM, platinumA as line, mono } from '@shared/theme/brand';

/* Standalone event record — scroll layout with a dividerless left rail.
 *
 * Built against the CURRENT public-event API only. The reference design also showed
 * conflict detection, record versioning + sha, DOI, and per-measurement provenance
 * quotes; none of those exist in the payload yet, so they are absent rather than faked.
 *
 * Colours are the Starithm palette (the reference already used it).
 */

/* Same near-black as the events list (EventLevelContainer), so going list → event doesn't change the ground (user, 2026-12-19). */
const BG = '#0a0a0f';
/* The design tints surfaces with alpha platinum over the page rather than filling
   them with a solid colour — so rows read as a lift off the page black, not as a
   different (slightly violet) material. */
const SUNKEN = 'rgba(231, 223, 221, 0.05)';
/* Veronica, muted for this page: same hue as --starithm-veronica-dark (283.6°),
   saturation dropped 91% → 62%, lightness held at 63% so contrast on the near-black
   background doesn't fall with it. Local to the record page — the palette token
   itself is unchanged. */
const VERONICA_D = '#BB66DB';
const VIOLET_D = '#BB66DB'; // design uses veronica, not violet-dark
/* Gold tints the design uses for active/accent surfaces. */
const goldA = (a: number) => `rgba(255, 195, 50, ${a})`;

/* Extracted values. The ribbon down the left of each chip is the logo's outer arc:
   #9D5CFF at 0.42 — the same colour and opacity as the outermost ring in
   public/logo-mark.svg. Kept as rgba rather than a flat hex so it composites over
   whatever surface the chip sits on, exactly as the mark does. */
const ARC = (a: number) => `rgba(157, 92, 255, ${a})`;
const ARC_OUTER = ARC(0.42);


export const SIGNIFICANCE: Record<string, string> = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#eab308',
  low: '#22c55e',
};


/* One knob for the whole record's type scale. The numbers passed to fs() are the
   design's original sizes; BUMP shifts every one of them together, so the
   hierarchy is set in one place instead of 45 declarations. */
const BUMP = 2;
const fs = (px: number) => `${px + BUMP}px`;

/* The page is dark whatever the site theme, so its scroll boxes use this file's ink, not the
   theme-token thinScrollbar (@shared primitives). Both halves: Firefox reads only the standard
   pair, Safari only ::-webkit-scrollbar; 6 px both ways so a box scrolling in two directions gets
   two thin bars. */
const darkScroll = css`
  scrollbar-width: thin;
  scrollbar-color: ${line(0.18)} transparent;
  &::-webkit-scrollbar { width: 6px; height: 6px; }
  &::-webkit-scrollbar-track, &::-webkit-scrollbar-corner { background: transparent; }
  &::-webkit-scrollbar-thumb { background: ${line(0.18)}; border-radius: 999px; }
  &::-webkit-scrollbar-thumb:hover { background: ${line(0.32)}; }
`;

export const Page = styled.div`
  ${mono};
  color-scheme: dark;   /* native controls and any unstyled scroll box stay dark under a light site theme */
  background: ${BG};
  color: ${PLATINUM};
  min-height: 100vh;
`;

/* ── top bar ──────────────────────────────────────────────────────────── */

export const TopBar = styled.header`
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  padding: 14px clamp(16px, 3vw, 30px);
  border-bottom: 1px solid ${line(0.1)};
  position: sticky;
  top: 0;
  z-index: 30;
  background: ${BG};
`;

export const Crumbs = styled.nav`
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: ${fs(11.5)};
  color: ${line(0.42)};
  a { color: inherit; text-decoration: none; }
  a:hover { color: ${PLATINUM}; }
  strong { color: ${PLATINUM}; font-weight: 600; }
`;

export const BrandMark = styled.img`
  width: 22px;
  height: 22px;
  display: block;
`;

export const TopActions = styled.div`
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 10px;
`;

export const GhostButton = styled.button`
  ${mono};
  font-size: ${fs(10.5)};
  letter-spacing: 0.12em;
  text-transform: uppercase;
  background: none;
  border: 1px solid ${line(0.18)};
  color: ${line(0.7)};
  padding: 6px 12px;
  border-radius: 0;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  &:hover { border-color: ${line(0.4)}; color: ${PLATINUM}; }
`;

/* ── shell: rail + content ────────────────────────────────────────────── */

export const Shell = styled.div`
  display: grid;
  grid-template-columns: 196px minmax(0, 1fr);
  gap: clamp(14px, 1.6vw, 24px);
  max-width: 1320px;
  margin: 0 auto;
  padding: clamp(18px, 2vw, 26px) clamp(14px, 2vw, 22px) 96px;
  @media (max-width: 900px) { grid-template-columns: 1fr; gap: 18px; }
`;

/* No divider — the rail reads as margin, held by the active marker alone. */
export const Rail = styled.aside`
  position: sticky;
  top: 68px;
  align-self: start;
  display: flex;
  flex-direction: column;
  gap: 2px;
  @media (max-width: 900px) {
    position: static;
    flex-direction: row;
    flex-wrap: wrap;
    gap: 6px;
    padding-bottom: 6px;
  }
`;

export const RailHead = styled.div`
  font-size: ${fs(11)};
  padding-left: 11px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: ${line(0.3)};
  padding: 0 0 9px;
  @media (max-width: 900px) { display: none; }
`;

export const RailLink = styled.button<{ $active: boolean }>`
  ${mono};
  position: relative;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
  padding: 6px 0 6px 11px;
  font-size: ${fs(13.5)};
  display: flex;
  align-items: baseline;
  gap: 8px;
  color: ${p => (p.$active ? GOLD : line(0.4))};
  &:hover { color: ${PLATINUM}; }

  /* the marker replaces the divider line */
  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 50%;
    transform: translateY(-50%);
    width: 2px;
    height: ${p => (p.$active ? '14px' : '0')};
    background: ${GOLD};
    border-radius: 0;
    transition: height 0.15s;
  }
  @media (max-width: 900px) {
    padding: 5px 10px;
    border: 1px solid ${p => (p.$active ? goldA(0.5) : line(0.12))};
    background: ${p => (p.$active ? goldA(0.05) : 'transparent')};
    border-radius: 999px;
    &::before { display: none; }
  }
`;

export const RailCount = styled.span`
  margin-left: auto;
  font-size: ${fs(11)};
  color: ${line(0.28)};
  @media (max-width: 900px) { margin-left: 0; }
`;

/* Discussion prompt pinned to the foot of the rail — always in view, never over the
   data, so a 60-circular event doesn't bury it. It only *routes* to the discussion:
   composing happens in the section itself, not here. */
export const RailFoot = styled.div`
  margin-top: 22px;
  padding: 12px 0 0 12px;
  border-top: 1px solid ${line(0.08)};
  display: flex;
  flex-direction: column;
  gap: 8px;
  @media (max-width: 900px) {
    margin-top: 8px;
    padding: 10px 0 0;
    width: 100%;
  }
`;

export const RailFootHead = styled.div`
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: ${fs(11)};
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: ${line(0.34)};
`;

export const RailPrompt = styled.button`
  font-family: inherit;
  text-align: left;
  background: none;
  border: 1px dashed ${line(0.16)};
  border-radius: 0;
  padding: 9px 10px;
  cursor: pointer;
  font-size: ${fs(12.5)};
  line-height: 1.5;
  color: ${line(0.45)};
  &:hover { border-color: ${line(0.34)}; color: ${PLATINUM}; }
  &:focus-visible { outline: 1px solid ${line(0.3)}; outline-offset: 2px; }
`;

export const RailPromptCta = styled.span`
  display: block;
  margin-top: 5px;
  color: ${VERONICA_D};
  font-size: ${fs(12)};
  letter-spacing: 0.06em;
`;

/* A quiet link under the rail, to the article that measures extraction against catalogues. */
export const RailNote = styled.a`
  font-family: var(--font-note);
  font-size: ${fs(12)};
  line-height: 1.5;
  color: ${line(0.55)};
  text-decoration: none;
  &:hover { color: ${PLATINUM}; }
  &:hover span { text-decoration: underline; }
  span { color: ${VIOLET_D}; }
  &:focus-visible { outline: 1px solid ${line(0.3)}; outline-offset: 2px; }
`;

export const Content = styled.main`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: clamp(28px, 4vw, 44px);
`;

/* ── record header ────────────────────────────────────────────────────── */

export const MetaRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: ${fs(10.5)};
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: ${line(0.4)};
`;

export const SigPill = styled.span<{ $color: string }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: ${p => p.$color};
  font-weight: 600;
  &::before {
    content: '';
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: ${p => p.$color};
  }
`;

export const Kind = styled.span`
  color: ${VERONICA_D};
  font-weight: 600;
`;

/* Redshift is the one extracted quantity that belongs in the record's masthead —
   it fixes the event in distance, and nothing else parsed from the Circulars
   does. Gold, and pill-shaped so it does not read as another active control. */
export const RedshiftPill = styled.span`
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid ${goldA(0.45)};
  background: ${goldA(0.08)};
  color: ${GOLD};
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: none;

  i {
    font-style: italic;
    opacity: 0.75;
  }
`;

/* Same value inside a circular's chip strip — same anatomy as ValueChip so the
   strip stays one system, with a gold bar and gold text marking it out from the
   values around it. */
/* Disagreement between circulars is stated, never resolved away. */
export const RedshiftNote = styled.span`
  font-family: var(--font-note);
  color: ${goldA(0.7)};
`;

export const Headline = styled.h1`
  margin: 14px 0 0;
  font-size: clamp(${fs(20)}, 2.6vw, ${fs(27)});
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: -0.01em;
  color: ${PLATINUM};
`;

/* A trigger GBM classified as not from space (TGF, solar flare, particles; NovaTrace migration 035).
   Under the masthead, so it is read before the record is mistaken for a burst. */
export const OriginNote = styled.p`
  font-family: var(--font-note);
  margin: 14px 0 0;
  padding: 8px 12px;
  max-width: var(--measure);
  border-left: 2px solid ${GOLD};
  background: ${goldA(0.06)};
  font-size: ${fs(12)};
  line-height: 1.6;
  color: ${line(0.78)};
  strong { color: ${PLATINUM}; font-weight: 600; }
`;

export const SubMeta = styled.div`
  margin-top: 12px;
  font-size: ${fs(11.5)};
  line-height: 1.7;
  color: ${line(0.45)};
`;

/* ── generic section ──────────────────────────────────────────────────── */

export const Section = styled.section`
  scroll-margin-top: 76px;
`;

export const SectionHead = styled.div`
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
  padding-top: 16px;
  border-top: 1px solid ${line(0.12)};
`;

export const SectionTitle = styled.h2`
  margin: 0;
  font-size: ${fs(10.5)};
  font-weight: 600;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: ${GOLD};
`;

/* The title as the section's collapse control (components/RecordSection.tsx). */
export const SectionToggleButton = styled.button`
  all: unset;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  svg { color: ${line(0.45)}; }
  &:hover svg { color: ${GOLD}; }
  &:focus-visible { outline: 1px solid ${ARC_OUTER}; outline-offset: 3px; }
`;

export const SectionNote = styled.span`
  font-family: var(--font-note);
  font-size: ${fs(10)};
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: ${line(0.3)};
`;

/* Not a box — content sits on the page, separated by a hairline above it. */
export const Card = styled.div`
  padding: 2px 0 0;
`;

export const Prose = styled.p`
  margin: 0;
  /* Prose face, not the page's mono: monospace flattens word-shapes and costs
     real reading speed over multi-sentence text. Measurements keep the mono. */
  font-family: var(--font-prose);
  font-size: ${fs(13)};
  line-height: 1.7;
  /* Was uncapped against a ~1100px column — about 120 characters per line, well
     past the 45–75 readable range. */
  max-width: var(--measure);
  color: ${line(0.72)};
  /* Italic marks the summary as model-written rather than reported text. */
  font-style: italic;
`;

/* Two-up everywhere, so up to seven facts stay about as tall as a short summary. */
export const KeyFactList = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 22px;
  align-content: start;
  padding-left: 24px;
  border-left: 1px solid var(--line-hairline);
  @media (max-width: 900px) {
    gap: 14px 18px;
    padding: 16px 0 0;
    border-left: 0;
    border-top: 1px solid var(--line-hairline);
  }
`;

export const KeyFactItem = styled.div<{ $wide: boolean }>`
  min-width: 0;
  ${p => p.$wide && css`grid-column: 1 / -1;`}
`;

/* ── position ─────────────────────────────────────────────────────────── */

/* Each half of the position split is its own bordered box —
   border: 1px solid rgba(231,223,221,.1); padding: 15px 17px. */
export const Panel = styled.div`
  border: 1px solid ${line(0.1)};
  padding: 15px 17px;
  display: flex;
  flex-direction: column;
  gap: 11px;
  min-width: 0;
`;

/* "Every localisation reported" under the coordinates: one row per notice instrument's tightest
   and per circular position; the row the event's position came from is marked. */
export const LocBlock = styled.div`
  margin-top: 18px;
`;

export const LocRow = styled.tr<{ $best: boolean; $tentative: boolean }>`
  /* Cells only, and not their contents: inline children inherit the background here, so a
     row-level tint stacked a second layer on every link and hint. */
  ${p => p.$best && css`& > td { background: ${ARC(0.12)}; color: ${PLATINUM}; } & > td * { background: transparent; }`}
  ${p => p.$tentative && css`& > td { color: ${line(0.42)}; }`}
`;

export const LocStar = styled.span`
  color: ${GOLD};
  margin-right: 6px;
`;

export const FieldGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 120px), 1fr));
  gap: 14px 18px;
`;

export const Field = styled.div`
  min-width: 0;
`;

export const FieldLabel = styled.div`
  font-family: var(--font-label);
  font-weight: 400; /* Space Mono has 400 and 700 only */
  font-size: ${fs(9.5)};
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: ${line(0.32)};
  margin-bottom: 5px;
`;

export const FieldValue = styled.div`
  font-size: ${fs(13.5)};
  color: ${PLATINUM};
  word-break: break-word;
`;

export const FieldHint = styled.span`
  font-family: var(--font-note);
  font-size: ${fs(11)};
  color: ${line(0.38)};
  margin-left: 6px;
`;

export const Muted = styled.span`
  color: ${line(0.4)};
`;

/* ── notices ──────────────────────────────────────────────────────────── */

export const Row = styled.button`
  ${mono};
  width: 100%;
  text-align: left;
  background: none;
  border: 0;
  padding: 13px 18px;
  cursor: pointer;
  display: grid;
  grid-template-columns: 86px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  font-size: ${fs(11.5)};
  color: ${PLATINUM};
  &:hover { background: ${line(0.03)}; }
  &:focus-visible { outline: 1px solid ${line(0.3)}; outline-offset: -1px; }
  /* Phone: time and phase share the first line, topic takes the full second line.
     One column per field stacked every notice into three lines. */
  @media (max-width: 620px) {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 12px;
    padding: 11px 14px;
    > :nth-child(2) { grid-column: 1 / -1; grid-row: 2; }
  }
`;

/* The design wraps notices/circulars in a single bordered container; rows are
   separated by a hairline, not by gaps or per-row fills. */
export const Stack = styled.div`
  display: flex;
  flex-direction: column;
  border: 1px solid ${line(0.1)};
  > * { border-bottom: 1px solid ${line(0.06)}; }
  > *:last-child { border-bottom: 0; }
`;

export const Topic = styled.span`
  color: ${line(0.72)};
  overflow-wrap: anywhere;
`;

export const Phase = styled.span<{ $final?: boolean }>`
  font-size: ${fs(9.5)};
  letter-spacing: 0.12em;
  text-transform: uppercase;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid ${p => (p.$final ? line(0.3) : line(0.14))};
  color: ${p => (p.$final ? PLATINUM : line(0.42))};
  white-space: nowrap;
`;

/* Hairline grid: the container tint shows through 1px gaps, and each cell repaints
   with the page colour. Without the cell background the tint washes the whole block. */
/* Notice payload as a plain two-column table: field, value.
   A grid forced every cell to one column width, so a long value (the LightCurve
   URL is ~120 chars) wrapped to nine lines and stretched its whole row. In a
   table the value column takes what it needs and only that row is tall. */
export const PayloadWrap = styled.div`
  max-height: 320px;
  overflow-y: auto;
  border-top: 1px solid ${line(0.06)};
  ${darkScroll}
`;

export const PayloadTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: ${fs(10.5)};

  td {
    padding: 4px 11px;
    vertical-align: top;
    border-bottom: 1px solid ${line(0.05)};
  }

  /* Field name: fixed, quiet, never wraps. */
  td:first-child {
    width: 34%;
    color: ${line(0.38)};
    white-space: nowrap;
  }

  /* Value: takes the rest and wraps only when it genuinely must. */
  td:last-child {
    color: ${PLATINUM};
    overflow-wrap: anywhere;
  }

  tr:last-child td { border-bottom: 0; }
  tr:hover td { background: ${line(0.025)}; }

  a { color: ${VERONICA_D}; }
`;


export const KV = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 10px;
  align-items: baseline;
  background: ${BG};
  padding: 5px 11px;
  span:first-child { color: ${line(0.38)}; }
  span:last-child { color: ${PLATINUM}; text-align: right; overflow-wrap: anywhere; }
`;

/* ── circulars ────────────────────────────────────────────────────────── */

export const Tabs = styled.div`
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 12px;
`;

export const Tab = styled.button<{ $active: boolean }>`
  ${mono};
  font-size: ${fs(10.5)};
  letter-spacing: 0.1em;
  text-transform: uppercase;
  padding: 5px 11px;
  /* Square, like every other edge on this page — the rest of the record has no
     rounded corners. */
  border-radius: 0;
  cursor: pointer;
  background: ${p => (p.$active ? goldA(0.05) : 'transparent')};
  border: 1px solid ${p => (p.$active ? goldA(0.5) : line(0.12))};
  color: ${p => (p.$active ? GOLD : line(0.45))};
  &:hover { color: ${PLATINUM}; }
`;

/* Rows sit flush inside Stack with no gaps, so the open row is marked with an
   inset ring rather than a real border — a border would shift every row below it
   by a pixel on each expand. Gold is already this page's "you are here" (rail
   marker, active tabs). */
export const CircCard = styled.div<{ $open?: boolean }>`
  overflow: hidden;
  scroll-margin-top: 76px; /* clear the sticky top bar, as Section does (localisation table links) */
  position: relative;
  transition: box-shadow 0.15s;
  ${p => p.$open && css`
    box-shadow: inset 0 0 0 1px ${goldA(0.45)};
  `}
`;

export const CircHead = styled.button`
  ${mono};
  width: 100%;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
  padding: 13px 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: ${PLATINUM};
  &:hover { background: ${line(0.03)}; }
  &:focus-visible { outline: 1px solid ${line(0.3)}; outline-offset: -1px; }
`;

export const CircSummary = styled.div`
  font-family: var(--font-prose);
  font-size: ${fs(12.5)};
  line-height: 1.65;
  max-width: var(--measure);
  color: ${line(0.75)};
`;

export const Chip = styled.span`
  font-family: var(--font-label);
  font-weight: 400; /* Space Mono has 400 and 700 only */
  font-size: ${fs(9.5)};
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid ${line(0.14)};
  color: ${line(0.5)};
  white-space: nowrap;
`;

export const CircBody = styled.div`
  border-top: 1px solid ${line(0.06)};
  padding: 14px 18px 16px;
  background: ${BG};
`;

/* Extracted values read as `key = value` in plain platinum, held in a neutral
   box with the logo's outer-arc violet as a ribbon down the left edge. The ribbon
   carries the "parsed from text" meaning; the value itself stays legible, which
   colouring the text never managed at this size. */
export const ValueChip = styled.span`
  font-size: ${fs(10)};
  letter-spacing: 0.04em;
  padding: 5px 10px;
  background: ${line(0.03)};
  border: 1px solid ${line(0.14)};
  border-left: 3px solid ${ARC_OUTER};
  color: ${PLATINUM};
  white-space: nowrap;

  b {
    font-weight: 400;
    color: inherit;
    &::after { content: '='; margin: 0 6px; color: ${line(0.45)}; }
  }
`;

/* Extracted key/value measurements. Replaced a wrapping pill cloud: pills are
   `white-space: nowrap`, so a single over-precise value (the pipeline emits things
   like dec = 24.192480555555555) blew out the row, and values never lined up so
   magnitude and its upper limit could not be compared at a glance. */
/* Compact "Show N more" for the collapsed card preview. Deliberately lighter than
   GhostButton — it sits inside a dense list, so it reads as a table affordance
   rather than a second action competing with the card's own controls. */
export const ShowMore = styled.button`
  ${mono};
  background: none;
  border: none;
  padding: 5px 10px;
  font-size: ${fs(10)};
  letter-spacing: 0.04em;
  color: ${line(0.55)};
  cursor: pointer;
  &:hover { color: ${PLATINUM}; }
  &:focus-visible { outline: 1px solid ${ARC_OUTER}; outline-offset: 2px; }
`;

export const MeasureTable = styled.table`
  border-collapse: collapse;
  width: 100%;
  max-width: 560px;
  margin: 0 0 14px;

  td {
    padding: 6px 10px;
    border-bottom: 1px solid ${line(0.08)};
    vertical-align: baseline;
  }
  tr:last-child td { border-bottom: none; }

  /* The VALUE column is the one that shrink-wraps (width:1% + nowrap); the key
     column takes the remainder and is allowed to wrap. Doing it the other way
     round let a long key like "flux 4 20 kev erg cm2 s first window" consume the
     whole 300px cell and squeezed values down to one character per line. */
  td.k {
    color: ${line(0.6)};
    font-size: ${fs(10.5)};
    letter-spacing: 0.03em;
    line-height: 1.45;
    /* Wrap at spaces — keys read as words ("flux 4 20 kev erg cm2 s first window").
       break-word (not anywhere) so only a single token too long for the cell is
       ever split mid-word. */
    overflow-wrap: break-word;
    word-break: normal;
    padding-right: 14px;
  }
  td.v {
    color: ${PLATINUM};
    text-align: right;
    font-variant-numeric: tabular-nums;
    font-size: ${fs(11)};
    width: 1%;
    white-space: nowrap;
    /* Phone: a long value ("2025 Aug 26 at 13:30 UT") pushed the table ~60px past
       the screen. Let it wrap instead, capped so the key keeps some room. */
    @media (max-width: 620px) {
      white-space: normal;
      width: auto;
      max-width: 55%;
      overflow-wrap: anywhere;
    }
  }
  /* The redshift row keeps the violet ribbon the pill carried, so the one value
     readers look for first stays findable in a uniform grid. */
  tr.z td.k { border-left: 3px solid ${ARC_OUTER}; padding-left: 8px; }
  tr.z td.v { color: ${PLATINUM}; }
`;

export const TableWrap = styled.div`
  overflow-x: auto;
  border: 1px solid ${line(0.1)};
  border-radius: 0;
  margin-bottom: 12px;
  ${darkScroll}
`;

/* A long table in a fixed-height box (Burst properties: one row per value, 30+ on a well-observed
   burst). Scrolls inside the card; the header row stays pinned, on an opaque ground so rows
   don't show through it. */
export const ScrollTableWrap = styled(TableWrap)`
  max-height: 420px;
  overflow-y: auto;
  thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: ${BG};
    box-shadow: inset 0 -1px 0 ${line(0.1)}, inset 0 0 0 999px ${line(0.03)};
  }
  &:focus-visible { outline: 1px solid ${ARC_OUTER}; outline-offset: 2px; }
`;

export const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: ${fs(11.5)};
  th, td {
    padding: 7px 11px;
    text-align: left;
    white-space: nowrap;
    border-bottom: 1px solid ${line(0.06)};
  }
  th {
    font-size: ${fs(9.5)};
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: ${line(0.36)};
    background: ${line(0.03)};
  }
  td { color: ${line(0.78)}; }
  tr:last-child td { border-bottom: 0; }
`;

export const RawText = styled.pre`
  ${mono};
  margin: 0;
  font-size: ${fs(11.5)};
  line-height: 1.7;
  color: ${line(0.62)};
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 460px;
  overflow-y: auto;
  ${darkScroll}
`;

export const InlineActions = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
`;

export const Cite = styled.pre`
  ${mono};
  margin: 0;
  font-size: ${fs(11.5)};
  line-height: 1.7;
  color: ${line(0.72)};
  background: ${SUNKEN};
  border: 1px solid ${line(0.1)};
  border-radius: 0;
  padding: 14px 16px;
  overflow-x: auto;
  ${darkScroll}
`;

export const CiteLabel = styled.div`
  font-family: var(--font-label);
  font-weight: 400; /* Space Mono has 400 and 700 only */
  font-size: ${fs(12)};
  color: ${line(0.5)};
  margin: 14px 0 6px;
`;

export const Empty = styled.div`
  font-size: ${fs(12)};
  color: ${line(0.3)};
  padding: 10px 0;
`;


/* Figures ride with the item that published them. Sourced from data.urls / links
   with an image extension; absent when a circular carries none. */
export const Figures = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr));
  gap: 8px;
  margin: 10px 0 12px;
`;

export const Figure = styled.a`
  display: block;
  border: 1px solid ${line(0.1)};
  background: ${SUNKEN};
  padding: 6px;
  img { display: block; width: 100%; height: auto; }
  figcaption {
    display: block;
    margin-top: 6px;
    font-size: ${fs(10)};
    color: ${line(0.35)};
    overflow-wrap: anywhere;
  }
  &:hover { border-color: ${line(0.3)}; }
`;


/* URLs — inline, comma separated, wrapping. Matches how circular links were
   presented before: a run of links, not a file table. */
export const UrlList = styled.div`
  font-size: ${fs(11.5)};
  line-height: 2;
  color: ${line(0.35)};
  overflow-wrap: anywhere;
`;

export const UrlLink = styled.a`
  color: ${VIOLET_D};
  text-decoration: none;
  &:hover { text-decoration: underline; color: ${VERONICA_D}; }
`;


/* "EXTRACTED" label above the parsed value chips. */
export const MiniLabel = styled.div`
  font-family: var(--font-label);
  font-weight: 400; /* Space Mono has 400 and 700 only */
  font-size: ${fs(9)};
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: ${line(0.3)};
  margin-bottom: 7px;
`;


export const CircFacility = styled.span`
  color: ${line(0.7)};
  font-size: ${fs(11.5)};
  overflow-wrap: anywhere;
`;

export const MetaLine = styled.div`
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  gap: 14px;
  align-items: baseline;
  font-size: ${fs(11.5)};
  margin-top: 10px;
  color: ${line(0.65)};
  em { color: ${line(0.4)}; font-style: italic; }
`;

export const TableHead = styled.div`
  font-family: var(--font-label);
  font-weight: 400; /* Space Mono has 400 and 700 only */
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 12px;
  border: 1px solid ${line(0.1)};
  border-bottom: 0;
  font-size: ${fs(9.5)};
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: ${line(0.4)};
`;

export const Disclaimer = styled.div`
  font-family: var(--font-note);
  margin-top: 12px;
  font-size: ${fs(11)};
  /* Was line(0.3) = 2.27:1, below the 4.5:1 AA floor and effectively invisible. */
  color: ${line(0.55)};
`;


/* Localisation-vs-time chart: x = hours since T0, y = error radius (log). */
export const Chart = styled.svg`
  width: 100%;
  height: 168px;
  display: block;
  overflow: visible;
  .grid { stroke: ${line(0.07)}; stroke-width: 1; }
  .axis { fill: ${line(0.3)}; font-size: ${fs(8.5)}; letter-spacing: 0.06em; }
  .track { fill: none; stroke: rgba(200, 75, 247, 0.45); stroke-width: 1.5; }
  .dot { fill: rgba(141, 15, 245, 0.95); stroke: ${BG}; stroke-width: 1.5; }
  .dot--best { fill: ${GOLD}; }
  .lbl { fill: ${line(0.5)}; font-size: ${fs(8.5)}; }
`;

/* Observations coverage: one lane per regime on a log time axis, detections filled, limits as
   open down-triangles. A lane is a button for the table filter below it. */
export const ObsChart = styled(Chart)`
  height: auto;
  margin-bottom: 12px;
  .lane { cursor: pointer; }
  .lane--dim { opacity: 0.3; }
  .lane-rule { stroke: ${line(0.06)}; stroke-width: 1; }
  .det { fill: var(--accent-text); }
  .lim { fill: none; stroke: ${line(0.5)}; stroke-width: 1; }
  .lane:focus-visible { outline: 1px solid ${ARC_OUTER}; }
`;

/* An upper limit: dimmer than a detection, so a column of limits doesn't read as data. */
/* Under a normalised value: the assumptions its conversion made, in brackets. */
export const AssumptionNote = styled.div`
  font-family: var(--font-note);
  font-size: ${fs(11)};
  color: ${line(0.38)};
  margin-top: 2px;
  white-space: normal;
`;

/* X-ray light curve (EventLightCurve): log-log flux vs time. XRT points in --chart-1, circular
   values in --chart-2 (validated pair); limits open down-triangles as in ObsChart. The page is
   dark whatever the site theme, so grounds and ink use this file's constants, not theme tokens. */
/* On a phone the chart keeps a readable minimum width and scrolls sideways inside the card. */
export const LcScroll = styled.div`
  overflow-x: auto;
  ${darkScroll}
`;

export const LcWrap = styled.div`
  position: relative;
  min-width: 560px;
`;

/* Colour is the instrument (--c per group), shape the provenance: filled / open / limit. */
const lcGroups = css`
  .g-xrt { --c: var(--chart-1); }
  .g-ep { --c: var(--chart-2); }
  .g-xmm { --c: var(--chart-3); }
  .g-other { --c: ${line(0.7)}; }
  /* Optical light curve (EventOpticalLightCurve): colour is the filter's wavelength, on the same validated hues. */
  .b-blue { --c: var(--chart-2); }
  .b-red { --c: var(--chart-3); }
  .b-ir { --c: var(--chart-1); }
  .b-white { --c: ${line(0.7)}; }
`;

export const LcChart = styled(Chart)`
  height: auto;
  ${lcGroups}
  .axis-title { fill: ${line(0.5)}; font-size: ${fs(9)}; }
  .filled { fill: var(--c); stroke: ${BG}; stroke-width: 0.8; }
  .open { fill: ${BG}; stroke: var(--c); stroke-width: 1.4; }
  /* Circular values are few: drawn larger, with a 2 px ground ring, so they read above the curve. */
  .gcn.filled { stroke: ${BG}; stroke-width: 2; }
  .gcn.open { stroke-width: 1.6; }
  .lim { fill: none; stroke: var(--c); stroke-width: 1.3; }
  .err line { stroke: var(--c); stroke-width: 1; opacity: 0.55; }
  .err--gcn line { opacity: 0.85; }
  .hover-ring { fill: none; stroke: ${PLATINUM}; stroke-width: 1.2; }
  /* The afterglow fit (AskAfterglow on the event page): a line per band, the break as a faint dashed rule. */
  .fitline { fill: none; stroke: var(--c); stroke-width: 1.6; opacity: 0.85; stroke-linecap: round; }
  .fitbreak { stroke: ${line(0.35)}; stroke-width: 1; stroke-dasharray: 3 4; }
`;

/* Under the afterglow chart: the fit's numbers, then how it was made. */
export const FitNote = styled.p`
  margin: 10px 0 0;
  font-size: ${fs(12)};
  line-height: 1.55;
  color: ${line(0.78)};
  strong { color: ${line(0.92)}; font-weight: 600; }
  span { color: ${line(0.55)}; }
  sup { font-size: 0.72em; }
`;

export const LcTip = styled.div`
  position: absolute;
  transform: translate(-50%, calc(-100% - 12px));
  pointer-events: none;
  white-space: nowrap;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid ${line(0.16)};
  background: ${BG};
  color: ${PLATINUM};
  font-family: var(--font-mono);
  font-size: ${fs(10)};
  line-height: 1.45;
  span { color: ${line(0.6)}; }
`;

export const LcLegend = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 8px;
  font-size: ${fs(10)};
  color: ${line(0.6)};
  ${lcGroups}
  > div { display: flex; flex-wrap: wrap; gap: 4px 16px; }
  span { display: inline-flex; align-items: center; gap: 6px; }
  .filled { fill: var(--c); }
  .open { fill: none; stroke: var(--c); stroke-width: 1.4; }
  .lim { fill: none; stroke: var(--c); stroke-width: 1.3; }
  .fitline { fill: none; stroke: var(--c); stroke-width: 1.6; }
  /* The shape key is about shape, so it is drawn in neutral ink. */
  .shapes { --c: ${line(0.7)}; }
`;

/* IceCube alert among IceCat-1 (EventIceCat): colour is the tier, on the light curve's pair; the
   alert is a platinum star with a 2 px ground ring, labelled, above the catalogue. */
const icTiers = css`
  .gold { --c: var(--chart-1); }
  .bronze { --c: var(--chart-2); }
`;

export const IcChart = styled(LcChart)`
  ${icTiers}
  .filled { opacity: 0.85; }
  .this { fill: ${PLATINUM}; stroke: ${BG}; stroke-width: 2; }
  .this-label { fill: ${PLATINUM}; font-size: ${fs(10)}; }
  .brand { opacity: 0.7; }
`;

export const IcLegend = styled(LcLegend)`
  ${icTiers}
  .this { fill: ${PLATINUM}; }
`;

export const ObsRow = styled.tr<{ $limit: boolean }>`
  ${p => p.$limit && css`& > td { color: ${line(0.5)}; }`}
`;


/* The burst's main page: one card per instrument that triggered on it (cross-match group),
   above the merged notice timeline. Display only, no filter (decided 2026-11-14). */
export const TriggerCards = styled.div`
  ${mono};
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 10px;
  margin-bottom: 12px;
  font-size: ${fs(11.5)};
  line-height: 1.6;
`;

export const TriggerName = styled.div`
  font-size: ${fs(12.5)};
  font-weight: 600;
  color: ${PLATINUM};
`;

/* ---- Timeline: notices and circulars in one list (2026-12-19) ---- */

/* What a timeline row is, at a glance: a machine notice (quiet) or a circular (its GCN number, accent). */
export const KindTag = styled.span<{ $kind: 'notice' | 'circular' }>`
  ${mono};
  display: inline-block;
  margin-right: 10px;
  font-size: ${fs(10)};
  letter-spacing: 0.06em;
  padding: 1px 7px;
  border-radius: 4px;
  vertical-align: 1px;
  ${p => (p.$kind === 'notice'
    ? css`color: var(--text-muted); border: 1px solid var(--line-control); text-transform: uppercase;`
    : css`color: var(--accent-text); border: 1px solid var(--accent-border); background: var(--accent-surface);`)}
`;

/* A circular's head on the notice row's columns (time | content | chips), so both kinds line up. */
export const TimeGrid = styled.div<{ $pad?: boolean }>`
  display: grid;
  grid-template-columns: 86px minmax(0, 1fr) auto;
  gap: 4px 12px;
  align-items: baseline;
  width: 100%;
  padding-right: ${p => (p.$pad ? '84px' : '0')};
  /* On a phone only the circular's tag row leaves room for the Values button (CircTagLine). */
  @media (max-width: 700px) { grid-template-columns: 64px minmax(0, 1fr); padding-right: 0; }
`;

/* A circular's card head: time | tag + facility | chips on the first row, the summary under them. On a
   desktop the summary stays in the text column; on a phone it takes the full width of the card, and only
   the tag row leaves room for the Values button (the summary was a 190 px column, 30 Dec). */
export const CircTagLine = styled.div<{ $pad?: boolean }>`
  min-width: 0;
  padding-right: ${p => (p.$pad ? '84px' : '0')};
  @media (min-width: 701px) { padding-right: 0; }
`;

export const CircChips = styled.span`
  display: flex;
  gap: 6px;
  @media (max-width: 700px) { grid-column: 2; &:empty { display: none; } }
`;

export const CircSummaryCell = styled(CircSummary)`
  grid-column: 2;
  @media (max-width: 700px) { grid-column: 1 / -1; margin-top: 4px; }
`;

export const ValuesButton = styled.button`
  ${mono};
  position: absolute;
  top: 11px;
  right: 16px;
  font-size: ${fs(10.5)};
  color: var(--text-secondary);
  background: var(--surface-raised);
  border: 1px solid var(--line-control);
  border-radius: 4px;
  padding: 3px 8px;
  cursor: pointer;
  &:hover, &[aria-expanded='true'] { border-color: var(--line-hover); color: var(--text-body); }
`;

/* Shown in the flow under the card head, right-aligned, not floated over the next card: globals.css forces
   every element's z-index to auto (`* { z-index: auto !important }`), so an overlay would paint under the
   cards after it. */
export const ValuesPopup = styled.div`
  ${mono};
  margin: 0 16px 14px auto;
  width: min(420px, calc(100% - 32px));
  max-height: 360px;
  overflow: auto;
  padding: 12px 14px;
  background: var(--surface-raised);
  border: 1px solid var(--line-dialog);
  border-radius: 6px;
`;

/* The model's one-line headline after the event's name ("GRB 261218D: …"): prose (Andika) at the title's size,
   regular weight, so the name stays the stronger part. */
export const HeadlineLede = styled.span`
  font-family: var(--font-prose);
  font-weight: 400;
  letter-spacing: 0;
  color: var(--text-body);
`;

/* Sky image and key metrics side by side under the header; stacked on narrow screens. */
export const Media = styled.div<{ $two?: boolean }>`
  display: grid;
  grid-template-columns: ${p => (p.$two ? 'minmax(0, 340px) minmax(0, 1fr)' : 'minmax(0, 1fr)')};
  align-items: start;
  gap: 16px;
  margin: -24px 0 0;   /* the column's 44px gap is for sections; the panel belongs to the header */
  scroll-margin-top: 76px;
  @media (max-width: 900px) { grid-template-columns: minmax(0, 1fr); }
`;

export const MediaPanel = styled.div`
  min-width: 0;
  padding: 12px;
  background: var(--surface);
  border: 1px solid var(--line-subtle);
  border-radius: 6px;
`;
