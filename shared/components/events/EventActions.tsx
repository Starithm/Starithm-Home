import { useState } from 'react';
import { createPortal } from 'react-dom';
import styled from 'styled-components';
import { useClerk } from '@clerk/react';
import { Bookmark, X } from 'lucide-react';
import { saveReturnUrl } from '@shared/lib/auth';
import { Overlay } from '@shared/components/ui/primitives';
import * as C from '@shared/components/ui/controls';
import * as S from '@shared/components/watch/Watch.styled';
import { usePush, pushSubscribedHere } from '@shared/components/watch/push';
import { useEventMarks } from './marks';

/* Follow and Save on an event: the feed's action row, the event page and the desktop table
 * (design option B, 2026-12-30). Follow = a notification for every update of this event (sent by
 * notification_microservice); Save = a bookmark for the Saved page. Signed out, either opens sign-in. */

const stop = (ev: React.MouseEvent) => { ev.stopPropagation(); ev.preventDefault(); };

function useSignIn() {
  const { openSignIn } = useClerk();
  return () => { saveReturnUrl(); openSignIn({ forceRedirectUrl: window.location.href }); };
}

const Pill = styled.button<{ $on: boolean; $small?: boolean; $quiet?: boolean }>`
  flex: none;
  min-height: ${(p) => (p.$small ? '28px' : '32px')};
  padding: 0 ${(p) => (p.$small ? '12px' : '16px')};
  border-radius: 9px;
  border: 1px solid ${(p) => (p.$on ? 'var(--line-hover)' : 'var(--primary)')};
  /* $quiet (the desktop table): outlined, so a column of 30 rows is not a wall of violet. */
  background: ${(p) => (p.$on || p.$quiet ? 'transparent' : 'var(--primary)')};
  color: ${(p) => (p.$on ? 'var(--text-body)' : p.$quiet ? 'var(--accent-text)' : 'var(--primary-foreground)')};
  font-family: var(--font-mono);
  font-size: ${(p) => (p.$small ? '12px' : '12.5px')};
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  &:disabled { opacity: 0.6; cursor: default; }
  &:focus-visible { outline: 2px solid var(--accent-text); outline-offset: 2px; }
`;

export function FollowButton({ canonicalId, name, small, quiet }: { canonicalId: string; name?: string; small?: boolean; quiet?: boolean }) {
  const m = useEventMarks();
  const signIn = useSignIn();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offer, setOffer] = useState(false);
  const on = m.following.has(canonicalId);

  const click = async (ev: React.MouseEvent) => {
    stop(ev);
    if (!m.signedIn) { signIn(); return; }
    setBusy(true); setError(null);
    try {
      const nowOn = await m.toggleFollow(canonicalId);
      // A follow with no notifications on this device delivers nothing here: offer to turn them on.
      if (nowOn && !(await pushSubscribedHere())) setOffer(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Pill type="button" $on={on} $small={small} $quiet={quiet} onClick={click} disabled={busy} aria-pressed={on}
        title={error ?? (on ? 'You get a notification for every update. Tap to unfollow.' : 'Get a notification for every update of this event')}>
        {on ? 'Following' : 'Follow'}
      </Pill>
      {offer && <FollowNotifyDialog name={name ?? canonicalId} onClose={() => setOffer(false)} />}
    </>
  );
}

/* After a follow on a device without notifications. Mounted only then: usePush asks the server
 * for its key, which a feed full of buttons must not do. */
function FollowNotifyDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const push = usePush();
  const body = {
    loading: null,
    on: 'Notifications are on for this device.',
    off: null,
    'ios-install': 'On iPhone and iPad, notifications work once Starithm is on your Home Screen: tap Share, then “Add to Home Screen”, and follow from there.',
    denied: 'Notifications are blocked for this site. Allow them in the browser’s site settings, then come back.',
    unsupported: 'This browser cannot receive notifications. Follow the event from your phone or another browser.',
    'no-server': 'Notifications are not available right now. Your follow is saved.',
  }[push.state];
  return createPortal(
    <Overlay style={{ zIndex: 1000 }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} onClick={(e) => e.stopPropagation()}>
      <S.DialogCard role="dialog" aria-modal="true" aria-label="Notifications for this event" style={{ width: 'min(440px, 100%)' }}>
        <S.DialogHead>
          <div>
            <h2>Following {name}</h2>
            <p>Starithm sends a notification for every update: new circulars, a better position, a counterpart found or confirmed, a redshift.</p>
          </div>
          <S.DismissButton type="button" aria-label="Close" onClick={onClose}><X size={16} /></S.DismissButton>
        </S.DialogHead>
        {body && <C.Muted>{body}</C.Muted>}
        {push.error && <C.Muted role="alert">{push.error}</C.Muted>}
        <C.Actions>
          {push.state === 'off' && (
            <C.Primary type="button" disabled={push.busy} onClick={push.enable}>Turn on notifications</C.Primary>
          )}
          <C.Secondary type="button" onClick={onClose}>{push.state === 'off' ? 'Not now' : 'Done'}</C.Secondary>
        </C.Actions>
      </S.DialogCard>
    </Overlay>,
    document.body,
  );
}

const IconBtn = styled.button<{ $on: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  min-height: 40px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: ${(p) => (p.$on ? 'var(--text-body)' : 'var(--text-secondary)')};
  cursor: pointer;
  &:hover { background: var(--surface); color: var(--text-body); }
  &:focus-visible { outline: 2px solid var(--accent-text); outline-offset: 2px; }
`;

export function SaveButton({ canonicalId, size = 22 }: { canonicalId: string; size?: number }) {
  const m = useEventMarks();
  const signIn = useSignIn();
  const [error, setError] = useState<string | null>(null);
  const on = m.saved.has(canonicalId);
  const click = async (ev: React.MouseEvent) => {
    stop(ev);
    if (!m.signedIn) { signIn(); return; }
    setError(null);
    try { await m.toggleSave(canonicalId); } catch (e) { setError((e as Error).message); }
  };
  return (
    <IconBtn type="button" $on={on} onClick={click} aria-pressed={on}
      aria-label={on ? 'Saved. Remove from your saved events' : 'Save this event'} title={error ?? (on ? 'Saved' : 'Save')}>
      <Bookmark size={size} strokeWidth={1.8} fill={on ? 'currentColor' : 'none'} />
    </IconBtn>
  );
}
