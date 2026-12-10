/* Service worker cua Muon.Cho (PWA).
 * - Trang (dieu huong): uu tien mang, mat mang thi hien trang offline.
 * - File tinh cung domain (js, css, anh, font): tra ban luu san ngay, ngam cap nhat ban moi.
 * - KHONG luu API (/api/...), du lieu don thue / thanh toan luon lay moi tu server.
 * Doi CACHE_VERSION moi khi muon xoa sach cache cu.
 */
const CACHE_VERSION = "muoncho-v1"
const PRECACHE = ["/offline.html", "/icons/icon-192.png", "/manifest.webmanifest"]

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((c) => c.addAll(PRECACHE)))
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))),
    ),
  )
  self.clients.claim()
})

self.addEventListener("fetch", (event) => {
  const req = event.request
  if (req.method !== "GET") return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return // API backend, anh QR, Google... khong can thiep
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/uploads/")) return

  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match("/offline.html")))
    return
  }

  if (/\.(js|css|png|jpg|jpeg|svg|webp|woff2?|ico)$/.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_VERSION).then(async (cache) => {
        const cached = await cache.match(req)
        const network = fetch(req)
          .then((res) => {
            if (res.ok) cache.put(req, res.clone())
            return res
          })
          .catch(() => cached)
        return cached || network
      }),
    )
  }
})
