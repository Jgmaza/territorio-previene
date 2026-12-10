/* Territorio Previene: service worker solo para avisos push (#68). No cachea nada. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { cuerpo: e.data ? e.data.text() : "" };
  }
  e.waitUntil(
    self.registration.showNotification(d.titulo || "Territorio Previene", {
      body: d.cuerpo || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      lang: "es",
      tag: d.tag,
      renotify: Boolean(d.tag),
      data: { url: d.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  // Solo se abren rutas de este mismo sitio.
  let url = new URL("/", self.location.origin);
  try {
    const u = new URL(e.notification.data?.url || "/", self.location.origin);
    if (u.origin === self.location.origin) url = u;
  } catch {}
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ventanas) => {
      for (const v of ventanas) {
        if (v.url === url.href && "focus" in v) return v.focus();
      }
      return self.clients.openWindow(url.href);
    }),
  );
});
