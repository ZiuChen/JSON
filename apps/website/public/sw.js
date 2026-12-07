/* Offline shell for the JSON editor. The asset list and version are emitted at
 * build time into sw-manifest.json, so this file never needs to change. */
const MANIFEST_URL = "./sw-manifest.json";
const CACHE_PREFIX = "json-editor-shell-";

let manifestRequest;

const loadManifest = () => {
  if (!manifestRequest) {
    manifestRequest = fetch(MANIFEST_URL, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : { version: "dev", assets: [] }))
      .catch(() => ({ version: "dev", assets: [] }));
  }
  return manifestRequest;
};

const shellCache = async () => {
  const { version } = await loadManifest();
  return caches.open(CACHE_PREFIX + version);
};

const absolute = (path) => new URL(path, self.registration.scope).href;

const notifyClients = async (message) => {
  const clients = await self.clients.matchAll({ includeUncontrolled: true });
  for (const client of clients) client.postMessage(message);
};

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const { version, assets } = await loadManifest();
      const cache = await caches.open(CACHE_PREFIX + version);
      // `addAll` is atomic and throws when a single entry fails, so warm it up
      // entry by entry and accept partial success.
      for (const path of ["./", ...assets]) {
        try {
          await cache.add(new Request(absolute(path), { cache: "reload" }));
        } catch {
          /* a missing optional asset must not abort the install */
        }
      }
      await self.skipWaiting();
      await notifyClients({ type: "precache-complete", version });
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const { version } = await loadManifest();
      const keep = CACHE_PREFIX + version;
      const stale = (await caches.keys()).filter(
        (key) => key.startsWith(CACHE_PREFIX) && key !== keep,
      );
      await Promise.all(stale.map((key) => caches.delete(key)));
      await self.clients.claim();
      await notifyClients({ type: "precache-complete", version });
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "precache-status") return;
  event.waitUntil(
    (async () => {
      const { version } = await loadManifest();
      const cache = await caches.open(CACHE_PREFIX + version);
      if ((await cache.keys()).length === 0) return;
      event.source?.postMessage({ type: "precache-complete", version });
    })(),
  );
});

const fromCacheThenNetwork = async (request) => {
  const cache = await shellCache();
  const hit = await cache.match(request);
  if (hit) return hit;

  const response = await fetch(request);
  if (response.ok && response.type === "basic") {
    await cache.put(request, response.clone());
  }
  return response;
};

const networkThenCache = async (request) => {
  const cache = await shellCache();
  try {
    return await fetch(request);
  } catch {
    const fallback = await cache.match(absolute("./"));
    if (fallback) return fallback;
    throw new Error("offline and no cached shell");
  }
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Never intercept our own plumbing: `loadManifest()` runs from inside this
  // handler and would otherwise wait on itself.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith("/sw.js") || url.pathname.endsWith("/sw-manifest.json")) return;

  event.respondWith(
    request.mode === "navigate" ? networkThenCache(request) : fromCacheThenNetwork(request),
  );
});
