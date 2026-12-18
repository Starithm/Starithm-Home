/* Starithm service worker: alert notifications only ("Notify this device" on /novatrace/watch).
 * It does not cache or intercept page requests (no fetch handler), so the site behaves exactly as
 * without it. Payload from novatrace_microservice service/watch.ts pushPayload: { title, body, url, tag }.
 * The tag is the event, so two alerts for one event show one notification. */

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let p = {};
  try { p = event.data ? event.data.json() : {}; } catch { p = { body: event.data ? event.data.text() : '' }; }
  const url = typeof p.url === 'string' && p.url.startsWith('https://starithm.ai/') ? p.url : 'https://starithm.ai/novatrace/watch';
  event.waitUntil(self.registration.showNotification(p.title || 'Starithm alert', {
    body: p.body || '',
    tag: p.tag || undefined,
    icon: '/android-chrome-192x192.png',
    badge: '/android-chrome-192x192.png',
    data: { url },
  }));
});

// Tap: focus an open Starithm tab on that page, else open it.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || 'https://starithm.ai/novatrace/watch';
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (w.url.split('?')[0] === url.split('?')[0] && 'focus' in w) return w.focus();
    }
    return self.clients.openWindow(url);
  })());
});
