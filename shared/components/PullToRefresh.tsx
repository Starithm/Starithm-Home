import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';

/* Pull down to reload, in the installed app only (Home Screen app on Android / iPhone, display-mode
 * standalone). There the browser has no address bar and no pull-to-refresh of its own; in a browser tab
 * this renders nothing. Starts only at the very top of the page, and not from a canvas (sky maps, 3D
 * views), a horizontally/vertically scrolled box, or anything marked data-no-pull.
 * Not while the page is still moving: a fast swipe toward the top coasts to scroll 0, and the next swipe
 * down was read as a pull and reloaded the page (user, 2026-12-19). So a pull needs the page at rest for
 * SETTLE_MS first, and any scroll during the gesture cancels it. */

const THRESHOLD = 80;   // px pulled (after resistance) that triggers a reload
const MAX = 120;
const SETTLE_MS = 400; // the page must have been still this long before a pull can start

/* The page's scroll offset wherever it lives (window, <html> or <body>, depending on the CSS). */
const pageTop = () =>
  Math.max(window.scrollY, document.scrollingElement?.scrollTop ?? 0, document.documentElement.scrollTop, document.body.scrollTop);

const standalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true;

function blocked(target: EventTarget | null): boolean {
  for (let el = target as HTMLElement | null; el && el !== document.documentElement; el = el.parentElement) {
    if (el.dataset?.noPull !== undefined || el.tagName === 'CANVAS' || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return true;
    if (el.scrollTop > 0) return true;   // an inner box that is scrolled: the pull belongs to it
  }
  return false;
}

export function PullToRefresh() {
  const [pull, setPull] = useState(0);
  const [reloading, setReloading] = useState(false);
  const start = useRef<{ y: number; x: number } | null>(null);
  const dist = useRef(0);
  const lastScroll = useRef(0);

  useEffect(() => {
    if (!standalone()) return;
    const onScroll = () => {
      // iOS fires scroll while rubber-banding above the top (offset <= 0): that is the pull itself, not a scroll.
      if (pageTop() <= 0 && start.current) return;
      lastScroll.current = Date.now();
      if (start.current) { start.current = null; dist.current = 0; setPull(0); }   // it was a scroll, not a pull
    };
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || pageTop() > 0 || Date.now() - lastScroll.current < SETTLE_MS || blocked(e.target)) {
        start.current = null; return;
      }
      start.current = { y: e.touches[0].clientY, x: e.touches[0].clientX };
    };
    const onMove = (e: TouchEvent) => {
      if (!start.current) return;
      const dy = e.touches[0].clientY - start.current.y;
      const dx = Math.abs(e.touches[0].clientX - start.current.x);
      if (pageTop() > 0 || dy <= 0 || dx > dy) { dist.current = 0; setPull(0); return; }
      dist.current = Math.min(MAX, dy * 0.5);
      setPull(dist.current);
    };
    const onEnd = () => {
      if (start.current && dist.current >= THRESHOLD) {
        setReloading(true);
        window.location.reload();
      } else setPull(0);
      start.current = null;
      dist.current = 0;
    };
    // capture: scroll does not bubble, so this also hears inner boxes and <body>
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    return () => {
      document.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  if (!pull && !reloading) return null;
  const ready = reloading || pull >= THRESHOLD;
  return (
    <Indicator style={{ transform: `translate(-50%, ${reloading ? THRESHOLD / 2 : pull / 2}px)` }} role="status" aria-live="polite">
      <Arrow $ready={ready} $spin={reloading} aria-hidden="true">↻</Arrow>
      <span>{reloading ? 'Refreshing…' : ready ? 'Release to refresh' : 'Pull to refresh'}</span>
    </Indicator>
  );
}

const Indicator = styled.div`
  position: fixed;
  top: calc(env(safe-area-inset-top, 0px) + 8px);
  left: 50%;
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border: 1px solid var(--line-subtle);
  border-radius: 999px;
  background: var(--surface-raised);
  color: var(--text-secondary);
  font-size: 13px;
  pointer-events: none;
`;

const Arrow = styled.span<{ $ready: boolean; $spin: boolean }>`
  display: inline-block;
  color: ${(p) => (p.$ready ? 'var(--accent-text)' : 'var(--text-muted)')};
  transform: rotate(${(p) => (p.$ready ? 180 : 0)}deg);
  transition: transform 150ms ease;
  animation: ${(p) => (p.$spin ? 'ptr-spin 0.8s linear infinite' : 'none')};
  @keyframes ptr-spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { animation: none; transition: none; }
`;
