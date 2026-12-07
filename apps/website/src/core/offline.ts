import { toast } from "vue-sonner";

const ANNOUNCED_KEY = "json-editor:cache-version";
const CACHE_PROTOCOLS = new Set(["http:", "https:"]);

/**
 * The offline cache only makes sense for a served site. uTools loads the page
 * from `file://` — already local, and the browser refuses to register a service
 * worker there anyway — and dev-server HMR must never be shadowed by a stale
 * cache. Returning early also keeps the "cache is ready" toast away from every
 * environment that cannot actually cache.
 */
const canRegister = (): boolean =>
  import.meta.env.PROD &&
  !window.utools &&
  CACHE_PROTOCOLS.has(window.location.protocol) &&
  "serviceWorker" in navigator &&
  window.isSecureContext;

const announce = (version: string): void => {
  if (localStorage.getItem(ANNOUNCED_KEY) === version) return;
  localStorage.setItem(ANNOUNCED_KEY, version);
  toast.success("离线缓存已就绪", {
    description: `资源版本 ${version} · 断网也能打开`,
  });
};

export async function registerOfflineCache(): Promise<void> {
  if (!canRegister()) return;

  navigator.serviceWorker.addEventListener("message", (event: MessageEvent) => {
    const data = event.data as { type?: string; version?: string } | null;
    if (data?.type === "precache-complete" && data.version) announce(data.version);
  });

  try {
    const scope = import.meta.env.BASE_URL;
    const registration = await navigator.serviceWorker.register(`${scope}sw.js`, { scope });
    const worker = registration.active ?? registration.waiting;
    // Already warm from a previous visit: ask it instead of waiting for install.
    worker?.postMessage({ type: "precache-status" });
  } catch {
    /* offline cache is optional, never block the editor on it */
  }
}
