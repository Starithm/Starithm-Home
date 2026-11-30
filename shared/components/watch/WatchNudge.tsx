import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useAuth, useClerk } from '@clerk/react';
import { Bell, X } from 'lucide-react';
import { saveReturnUrl } from '@shared/lib/auth';
import { Overlay } from '@shared/components/ui/primitives';
import * as C from '@shared/components/ui/controls';
import * as S from './Watch.styled';
import { WatchForm } from './WatchForm';
import { emptyDraft, type WatchDraft } from './watch';

const DISMISS_KEY = 'starithm.watchNudge.dismissed';
const isDismissed = (where: string) => { try { return localStorage.getItem(`${DISMISS_KEY}.${where}`) === '1'; } catch { return false; } };
const dismiss = (where: string) => { try { localStorage.setItem(`${DISMISS_KEY}.${where}`, '1'); } catch { /* private window: fine */ } };

/* "Get an email when…": a quiet card on Ask Evren, event pages and the events list. The button opens
 * the alert form in a dialog on the same page, filled in from where the visitor is, so setting up an
 * alert never takes them away from what they were reading. Dismissible per place (`where`). */
// `trigger` replaces the card with the page's own control (the events list uses its filter-pill style).
export function WatchNudge({ where, title, detail, prefill, autoSuggest, trigger }: {
  where: 'ask' | 'event' | 'events'; title: string; detail?: string; prefill: Partial<WatchDraft>; autoSuggest?: boolean;
  trigger?: (open: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(() => !trigger && isDismissed(where));
  if (hidden) return null;
  return (
    <>
      {trigger ? trigger(() => setOpen(true)) : (
        <S.Nudge aria-label="Email alerts">
          <Bell size={18} aria-hidden />
          <S.NudgeText><strong>{title}</strong>{detail && <span>{detail}</span>}</S.NudgeText>
          <S.NudgeButton type="button" onClick={() => setOpen(true)}>Set up alert</S.NudgeButton>
          <S.DismissButton type="button" aria-label="Hide this suggestion" onClick={() => { dismiss(where); setHidden(true); }}><X size={14} /></S.DismissButton>
        </S.Nudge>
      )}
      {open && <WatchDialog title={title} prefill={prefill} autoSuggest={autoSuggest} onClose={() => setOpen(false)} />}
    </>
  );
}

export function WatchDialog({ title, prefill, autoSuggest, onClose }: {
  title: string; prefill: Partial<WatchDraft>; autoSuggest?: boolean; onClose: () => void;
}) {
  const { isSignedIn, isLoaded } = useAuth();
  const { openSignIn } = useClerk();
  const [saved, setSaved] = useState(false);
  const titleId = useId();
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    card.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const signIn = () => { saveReturnUrl(); openSignIn({ forceRedirectUrl: window.location.href }); };

  // Rendered at the end of <body>, above everything: inside the page, a chart or panel with its own
  // stacking context (the event page's IceCube plot) drew over the dialog.
  return createPortal(
    <Overlay style={{ zIndex: 1000 }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <S.DialogCard ref={card} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <S.DialogHead>
          <div>
            <h2 id={titleId}>{saved ? 'Alert saved' : title}</h2>
            {!saved && <p>Starithm emails you when a matching event arrives: what happened, where, and what is known so far.</p>}
          </div>
          <S.DismissButton type="button" aria-label="Close" onClick={onClose}><X size={16} /></S.DismissButton>
        </S.DialogHead>

        {saved ? (
          <>
            <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              You'll get an email when the next matching event arrives. To pause or change it, open your account menu
              (your picture, top right) and choose <strong>Email alerts</strong>.
            </p>
            <C.Actions><C.Primary type="button" onClick={onClose}>Done</C.Primary></C.Actions>
          </>
        ) : !isLoaded ? null : !isSignedIn ? (
          <>
            <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Sign in so we know where to send it. Every email has a link to stop it.
            </p>
            <C.Actions><C.Primary type="button" onClick={signIn}>Sign in</C.Primary><C.QuietButton type="button" onClick={onClose}>Not now</C.QuietButton></C.Actions>
          </>
        ) : (
          <WatchForm initial={emptyDraft(prefill)} autoSuggest={autoSuggest} onSaved={() => setSaved(true)} onCancel={onClose} />
        )}
      </S.DialogCard>
    </Overlay>,
    document.body,
  );
}
