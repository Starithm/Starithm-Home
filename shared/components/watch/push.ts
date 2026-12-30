import { useCallback, useEffect, useState } from 'react';
import { API_ENDPOINTS } from '@shared/lib/config';
import { useWatchApi } from './watch';

/* "Notify this device": the same instant alerts as the emails, as a browser notification (Web Push).
 * The service worker is public/sw.js; the server side is novatrace_microservice service/watch-push.ts
 * (subscriptions in database_microservice watch_push_subscriptions, migration 052).
 * iPhone / iPad: Safari only allows it once the site is added to the Home Screen (iOS 16.4+). */

export type PushState =
  | 'loading'
  | 'unsupported'      // this browser has no Web Push
  | 'ios-install'      // iPhone/iPad in Safari: add to Home Screen first
  | 'no-server'        // the server has no VAPID key yet
  | 'denied'           // the person blocked notifications for the site
  | 'off'
  | 'on';

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true;
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** A short name for this device, for the list ("Chrome on Android"). */
export function deviceLabel(ua = navigator.userAgent): string {
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iPhone' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'device';
  return isIos() && isStandalone() ? 'Home Screen app on iPhone' : `${browser} on ${os}`;
}

const urlB64ToBytes = (b64: string) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

const registration = () => navigator.serviceWorker.register('/sw.js', { scope: '/' });

/** True when this browser already has a push subscription for the site (no request to the server).
 *  The Follow button uses it to decide whether to offer "turn on notifications". */
export async function pushSubscribedHere(): Promise<boolean> {
  if (!supported() || Notification.permission !== 'granted') return false;
  const reg = await navigator.serviceWorker.getRegistration('/').catch(() => undefined);
  return !!(await reg?.pushManager.getSubscription().catch(() => null));
}

export function usePush() {
  const api = useWatchApi();
  const [state, setState] = useState<PushState>('loading');
  const [devices, setDevices] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!supported()) { setState(isIos() && !isStandalone() ? 'ios-install' : 'unsupported'); return; }
    try {
      const { publicKey } = await fetch(API_ENDPOINTS.watchPushKey).then((r) => r.json());
      if (!publicKey) { setState('no-server'); return; }
      api(API_ENDPOINTS.watchPush).then((b) => setDevices((b.devices ?? []).length)).catch(() => {});
      if (Notification.permission === 'denied') { setState('denied'); return; }
      const reg = await navigator.serviceWorker.getRegistration('/');
      const sub = await reg?.pushManager.getSubscription();
      setState(sub ? 'on' : 'off');
    } catch {
      setState('no-server');
    }
  }, [api]);

  useEffect(() => { refresh(); }, [refresh]);

  const run = async (f: () => Promise<void>) => {
    setBusy(true); setError(null); setNote(null);
    try { await f(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); await refresh(); }
  };

  /** Must run from a tap (browsers only ask for permission on a user gesture). */
  const enable = () => run(async () => {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') throw new Error('Notifications were not allowed. You can allow them in the browser’s site settings.');
    const { publicKey } = await fetch(API_ENDPOINTS.watchPushKey).then((r) => r.json());
    const reg = await registration();
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription())
      ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToBytes(publicKey) });
    await api(API_ENDPOINTS.watchPush, { method: 'POST', body: JSON.stringify({ subscription: sub.toJSON(), label: deviceLabel() }) });
    setNote('Notifications are on for this device.');
  });

  const disable = () => run(async () => {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await api(API_ENDPOINTS.watchPushRemove, { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
      await sub.unsubscribe();
    }
    setNote('Notifications are off for this device. Email alerts continue.');
  });

  const test = () => run(async () => {
    const r = await api(API_ENDPOINTS.watchPushTest, { method: 'POST' });
    // The notification service sends it within ~10 s (novatrace only queues it, 30 Dec 2026).
    setNote(`Test on its way to ${r.sent} device${r.sent === 1 ? '' : 's'}; it should arrive within a few seconds.`);
  });

  return { state, devices, busy, error, note, enable, disable, test };
}
