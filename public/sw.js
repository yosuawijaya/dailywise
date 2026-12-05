const CACHE_NAME = "dailywise-shell-v5";
const DYNAMIC_BUDGET_SHELL = "/budgets/offline-shell";
const APP_SHELL_ROUTES = [
  "/",
  "/budgets",
  "/activity",
  "/insights",
  "/planning",
  "/settings",
  DYNAMIC_BUDGET_SHELL,
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/cards/obsidian.jpg",
  "/cards/cobalt.jpg",
  "/cards/forest.jpg",
  "/cards/ocean.jpg",
  "/cards/espresso.jpg",
  "/cards/plum.jpg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          APP_SHELL_ROUTES.map((route) =>
            fetch(route)
              .then((res) => {
                if (res.ok) return cache.put(route, res);
              })
              .catch(() => {})
          )
        )
      )
  );
  self.skipWaiting();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 1. Immutable Next.js static bundles, fonts, card art, and PWA icons: cache-first
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/cards/") ||
    url.pathname === "/manifest.json" ||
    url.pathname === "/favicon.ico"
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // 2. Next.js App Router RSC payload fetches (client-side <Link> transitions)
  const isRscRequest =
    request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  if (isRscRequest) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then((cached) => {
            if (cached) return cached;
            // Let Next.js fall back to a full document navigation handled below
            return Response.error();
          })
        )
    );
    return;
  }

  // 3. Document navigations: network-first with full offline shell fallback
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(async () => {
          const exact = await caches.match(request);
          if (exact) return exact;

          // Match any /budgets/<id> route to the cached budget detail shell
          if (url.pathname.startsWith("/budgets/")) {
            const budgetShell = await caches.match(DYNAMIC_BUDGET_SHELL);
            if (budgetShell) return budgetShell;
          }

          const root = await caches.match("/");
          if (root) return root;

          return new Response("Offline", {
            status: 503,
            headers: { "Content-Type": "text/plain" },
          });
        })
    );
  }
});
