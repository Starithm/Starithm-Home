import * as C from '@shared/components/ui/controls';
import * as S from './Watch.styled';
import type { usePush } from './push';

/* "Notify this device" on the alerts list (WatchManager): browser notifications for the same instant
 * alerts, next to the emails. Daily digests stay email only. Logic in ./push.ts. */
export function PushPanel({ push }: { push: ReturnType<typeof usePush> }) {
  const { state, devices, busy, error, note, enable, disable, test } = push;
  if (state === 'loading' || state === 'no-server') return null;

  return (
    <C.Panel aria-labelledby="push-title">
      <S.FieldName id="push-title">Notifications on this device</S.FieldName>

      {state === 'on' && (
        <>
          <C.Muted>On. Each alert that sends an email also shows a notification here; tap it to open the event.</C.Muted>
          <C.Actions>
            <C.Secondary type="button" disabled={busy} onClick={test}>Send a test</C.Secondary>
            <C.QuietButton type="button" disabled={busy} onClick={disable}>Turn off on this device</C.QuietButton>
          </C.Actions>
        </>
      )}

      {state === 'off' && (
        <>
          <C.Muted>Get a notification on this phone or computer as soon as an alert is sent, as well as the email, and the pushed updates for alerts that have them. Daily digests stay email only.</C.Muted>
          <C.Actions><C.Primary type="button" disabled={busy} onClick={enable}>Notify this device</C.Primary></C.Actions>
        </>
      )}

      {state === 'ios-install' && (
        <S.Steps>
          <C.Muted>On iPhone and iPad, notifications work once Starithm is on your Home Screen (iOS 16.4 or later):</C.Muted>
          <ol>
            <li>Tap the Share button in Safari.</li>
            <li>Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li>
            <li>Open Starithm from the Home Screen, sign in, and come back to this page to turn notifications on.</li>
          </ol>
        </S.Steps>
      )}

      {state === 'denied' && (
        <C.Muted>Notifications are blocked for starithm.ai in this browser. Allow them in the browser’s site settings, then reload this page.</C.Muted>
      )}

      {state === 'unsupported' && <C.Muted>This browser can’t show notifications from websites. Email alerts work as usual.</C.Muted>}

      {devices > 0 && state !== 'ios-install' && (
        <C.Muted>{devices === 1 ? 'Notifications are on for 1 device on your account.' : `Notifications are on for ${devices} devices on your account.`}</C.Muted>
      )}
      {note && <C.Muted role="status">{note}</C.Muted>}
      {error && <C.Error role="alert">{error}</C.Error>}
    </C.Panel>
  );
}
