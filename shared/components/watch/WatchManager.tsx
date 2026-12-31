import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import { API_ENDPOINTS } from '@shared/lib/config';
import * as C from '@shared/components/ui/controls';
import * as S from './Watch.styled';
import { WatchForm } from './WatchForm';
import { PushPanel } from './PushPanel';
import { usePush } from './push';
import { draftFromRule, emptyDraft, localTimeOfUtcHour, useWatchApi, type WatchDraft, type WatchRule } from './watch';

/* All of a user's email alerts: list (pause / edit / delete) and a form for a new one. Shown in the
 * "Email alerts" tab of Clerk's Manage account (StarithmUserButton) and on /novatrace/watch. */
export function WatchManager({ heading }: { heading?: string } = {}) {
  const { isSignedIn, isLoaded } = useAuth();
  const api = useWatchApi();
  const [rules, setRules] = useState<WatchRule[] | null>(null);
  const [draft, setDraft] = useState<WatchDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);   // rule id awaiting "delete?"
  const push = usePush();
  // Push updates need a device: the browser makes the subscription, so only the person can turn it on.
  // No device on the account yet → ticking the box also asks this browser (31 Dec 2026: a user ticked
  // the box, added no device, and got nothing).
  const noDevice = push.devices === 0 && push.state !== 'on';

  const load = useCallback(() => api(API_ENDPOINTS.watch).then((b) => { setRules(b.rules ?? []); setError(null); }).catch((e) => setError((e as Error).message)), [api]);
  useEffect(() => { if (isLoaded && isSignedIn) load(); }, [isLoaded, isSignedIn]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (r: WatchRule, what: 'pause' | 'resume' | 'delete' | 'updates-on' | 'updates-off') => {
    // Ask for notifications first, while the click still counts as a user gesture.
    if (what === 'updates-on' && noDevice && push.state === 'off') push.enable();
    try {
      if (what === 'delete') await api(API_ENDPOINTS.watchRule(r.id), { method: 'DELETE' });
      else if (what === 'updates-on' || what === 'updates-off') await api(API_ENDPOINTS.watchRule(r.id), { method: 'POST', body: JSON.stringify({ rule: { pushUpdates: what === 'updates-on' } }) });
      else await api(API_ENDPOINTS.watchRule(r.id), { method: 'POST', body: JSON.stringify({ rule: { active: what === 'resume' } }) });
      await load();
    } catch (e) { setError((e as Error).message); }
  };

  if (!isSignedIn) return <C.Muted>Sign in to manage email alerts.</C.Muted>;

  return (
    <S.Fields>
      {heading && <S.ManagerTitle>{heading}</S.ManagerTitle>}
      <S.ManagerHead>
        <p>An email when a matching event arrives: what happened, where, what is known so far. One email per event, or one digest a day.</p>
        {!draft && <C.Primary type="button" onClick={() => setDraft(emptyDraft())}>New alert</C.Primary>}
      </S.ManagerHead>

      {error && <C.Error role="alert">{error}</C.Error>}

      {rules && rules.some((r) => r.mode === 'instant') && <PushPanel push={push} />}

      {draft && (
        <C.Panel>
          <WatchForm key={draft.id ?? 'new'} initial={draft} onSaved={() => { setDraft(null); load(); }} onCancel={() => setDraft(null)} />
        </C.Panel>
      )}

      {rules && rules.length === 0 && !draft && (
        <C.Muted>No alerts yet. You can also set one up from Ask Evren, an event page or the events list.</C.Muted>
      )}
      {rules && rules.length > 0 && (
        <S.List>
          {rules.map((r) => (
            <S.RuleCard key={r.id} $paused={!r.active}>
              <S.RuleMain>
                <S.RuleName>{r.name}{!r.active && <S.Badge>Paused</S.Badge>}</S.RuleName>
                {r.description.toLowerCase() !== r.name.toLowerCase() && <S.RuleDesc>{r.description}</S.RuleDesc>}
                <C.Muted>{r.mode === 'daily' ? `Daily digest at ${localTimeOfUtcHour(r.digest_hour)}` : 'An email for each event'}</C.Muted>
                {/* Instant alerts only: after the first email, a push when the event changes (sent from the
                    notification service to this account's devices with notifications on). */}
                {r.mode === 'instant' && (
                  <C.CheckRow>
                    <input type="checkbox" checked={!!r.push_updates} onChange={(e) => act(r, e.target.checked ? 'updates-on' : 'updates-off')} />
                    <span>Push updates after the first alert: a better position, a counterpart, a redshift, new circulars, a retraction</span>
                  </C.CheckRow>
                )}
                {r.mode === 'instant' && r.push_updates && noDevice && push.state !== 'loading' && push.state !== 'no-server' && (
                  <S.DeviceHint role="note">
                    {push.state === 'off' && <>
                      <span>No device gets these yet. Turn on notifications on the phone or computer where you want them, so we know where to send.</span>
                      <C.Secondary type="button" disabled={push.busy} onClick={push.enable}>Notify this device</C.Secondary>
                    </>}
                    {push.state === 'denied' && <span>No device gets these yet: notifications are blocked for starithm.ai in this browser. Allow them in the browser’s site settings, then reload.</span>}
                    {push.state === 'ios-install' && <span>No device gets these yet. On iPhone and iPad, add Starithm to the Home Screen first (steps above).</span>}
                    {push.state === 'unsupported' && <span>No device gets these yet, and this browser can’t show notifications. Open this page on your phone or another browser to turn them on.</span>}
                  </S.DeviceHint>
                )}
              </S.RuleMain>
              <S.RuleActions>
                <C.QuietButton type="button" onClick={() => act(r, r.active ? 'pause' : 'resume')}>{r.active ? 'Pause' : 'Resume'}</C.QuietButton>
                <C.QuietButton type="button" onClick={() => setDraft(draftFromRule(r))}>Edit</C.QuietButton>
                <C.QuietButton type="button" onClick={() => setConfirming(r.id)}>Delete</C.QuietButton>
              </S.RuleActions>
              {/* Deleting can't be undone, so it asks first, inline (no browser dialog). Pausing keeps it. */}
              {confirming === r.id && (
                <S.Confirm role="alert">
                  <span>Delete “{r.name}”? This can't be undone. Pause it instead to keep it for later.</span>
                  <C.QuietButton type="button" onClick={() => { setConfirming(null); act(r, 'delete'); }}>Delete</C.QuietButton>
                  <C.QuietButton type="button" onClick={() => setConfirming(null)}>Keep</C.QuietButton>
                </S.Confirm>
              )}
            </S.RuleCard>
          ))}
        </S.List>
      )}
      <C.Muted>
        Notes are machine-written from GCN notices and circulars; check the cited circulars before relying on a value.
        Up to 10 alerts per account. Events from before an alert was created are never sent.
      </C.Muted>
    </S.Fields>
  );
}
