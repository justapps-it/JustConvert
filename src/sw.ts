/// <reference lib="webworker" />
// Service worker: offline app shell, cached engines and the share target.
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: { url: string; revision: string | null }[] };

self.skipWaiting();
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// Receive files shared from other apps (Android share sheet, etc.).
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'POST' || url.pathname !== '/share') return;
  event.respondWith(
    (async () => {
      try {
        const form = await event.request.formData();
        const cache = await caches.open('justconvert-share');
        let n = 0;
        for (const value of form.getAll('files')) {
          if (!(value instanceof File)) continue;
          await cache.put(
            `/shared/${Date.now()}-${n++}`,
            new Response(value, {
              headers: { 'content-type': value.type || 'application/octet-stream', 'x-file-name': encodeURIComponent(value.name) },
            }),
          );
        }
        const text = [form.get('title'), form.get('text'), form.get('url')].filter(Boolean).join('\n');
        if (!n && text) {
          await cache.put(
            `/shared/${Date.now()}-text`,
            new Response(String(text), { headers: { 'content-type': 'text/plain', 'x-file-name': 'shared.txt' } }),
          );
        }
      } catch {
        /* ignore malformed shares */
      }
      return Response.redirect('/?share=1', 303);
    })(),
  );
});

// Lazy-loaded engine code: hashed file names, so cache-first is safe.
registerRoute(
  ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/'),
  new CacheFirst({ cacheName: 'justconvert-code', plugins: [new ExpirationPlugin({ maxEntries: 200, purgeOnQuotaError: true })] }),
);

// Single-page app: every navigation gets index.html (works offline).
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'), { denylist: [/^\/vendor\//, /^\/share/] }));
