const SHELL_CACHE = "monetra-shell-v2";
const STATIC_CACHE = "monetra-static-v2";
const OFFLINE_URL = "/offline";
const IS_LOCALHOST =
  self.location.hostname === "localhost" ||
  self.location.hostname === "127.0.0.1";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      const response = await fetch(OFFLINE_URL, { cache: "reload" });

      if (!response.ok) {
        throw new Error(`Unable to cache offline page: ${response.status}`);
      }

      await cache.put(OFFLINE_URL, response);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const currentCaches = new Set([SHELL_CACHE, STATIC_CACHE]);
      const oldCaches = (await caches.keys()).filter(
        (cacheName) =>
          (cacheName.startsWith("monetra-shell-") ||
            cacheName.startsWith("monetra-static-")) &&
          !currentCaches.has(cacheName),
      );

      await Promise.all(oldCaches.map((cacheName) => caches.delete(cacheName)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const offlinePage = await caches.match(OFFLINE_URL);
        return offlinePage || Response.error();
      }),
    );
    return;
  }

  const isStaticAsset =
    (!IS_LOCALHOST && url.pathname.startsWith("/_next/static/")) ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest";

  if (!isStaticAsset) {
    return;
  }

  event.respondWith(
    (async () => {
      const cachedResponse = await caches.match(request);

      if (cachedResponse) {
        return cachedResponse;
      }

      const response = await fetch(request);

      if (response.ok) {
        try {
          const cache = await caches.open(STATIC_CACHE);
          await cache.put(request, response.clone());
        } catch (error) {
          console.error("Unable to cache a static asset.", error);
        }
      }

      return response;
    })(),
  );
});
