import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import styled from 'styled-components';
import { Home, List, BookOpen } from 'lucide-react';

/* App-style tab bar for the installed app (PWA) on a phone, like X's bottom bar. The browser and
   the desktop keep their page headers; nothing here renders there. Alerts can join as a fifth tab. */

/* Evren's tab icon (user's pick, 2026-12-19): a speech bubble with a four-point spark. Same 24px line style as
   the lucide icons beside it; when the tab is active the spark fills with the brand yellow (the logo's dot). */
function EvrenIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3.5 20.5l1.4-4.9A8.5 8.5 0 1 1 21 11.5z" />
      <path className="spark" d="M12.2 8.1l.95 2.45 2.45.95-2.45.95-.95 2.45-.95-2.45-2.45-.95 2.45-.95z" />
    </svg>
  );
}

const TABS = [
  { to: '/', label: 'Home', Icon: Home, match: (p: string) => p === '/' },
  { to: '/novatrace/events', label: 'Events', Icon: List, match: (p: string) => p.startsWith('/novatrace/events') },
  { to: '/novatrace/search', label: 'Evren', Icon: EvrenIcon, match: (p: string) => p.startsWith('/novatrace/search') || p.startsWith('/novatrace/ask') },
  { to: '/blog', label: 'Articles', Icon: BookOpen, match: (p: string) => p.startsWith('/blog') },
];

const BAR_PX = 58;

const Bar = styled.nav`
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1000;
  display: flex;
  justify-content: space-around;
  padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
  background: var(--background);
  border-top: 1px solid var(--line-subtle);
`;

const Tab = styled(Link)<{ $on: boolean }>`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 4px 0;
  text-decoration: none;
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: ${p => (p.$on ? 'var(--text-body)' : 'var(--text-faint)')};
  -webkit-tap-highlight-color: transparent;
  svg { stroke-width: ${p => (p.$on ? 2.4 : 1.8)}; }
  ${p => p.$on && `svg .spark { fill: var(--starithm-selective-yellow); stroke: var(--starithm-selective-yellow); }`}
`;

const standalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true ||
  new URLSearchParams(window.location.search).has('app'); // ?app: preview the bar in a phone browser

function useShow() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!standalone()) return;
    const mql = window.matchMedia('(max-width: 640px)');
    const on = () => setShow(mql.matches);
    on();
    mql.addEventListener('change', on);
    return () => mql.removeEventListener('change', on);
  }, []);
  return show;
}

export function BottomNav() {
  const show = useShow();
  const { pathname } = useLocation();

  // Keep the end of every page clear of the bar.
  useEffect(() => {
    if (!show) return;
    const prev = document.body.style.paddingBottom;
    document.body.style.paddingBottom = `calc(${BAR_PX}px + env(safe-area-inset-bottom))`;
    return () => { document.body.style.paddingBottom = prev; };
  }, [show]);

  if (!show) return null;
  return (
    <Bar aria-label="Main">
      {TABS.map(({ to, label, Icon, match }) => {
        const on = match(pathname);
        return (
          <Tab key={to} to={to} $on={on} aria-current={on ? 'page' : undefined}>
            <Icon size={22} />
            {label}
          </Tab>
        );
      })}
    </Bar>
  );
}
