// Service worker: รับแจ้งเตือนแชทแล้วเด้งบนเครื่อง
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(
    self.registration.showNotification(d.title || "คณะราษฎร์วันนี้", {
      body: d.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: d.room || "chat",
      renotify: true,
      data: { room: d.room || null },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const room = e.notification.data && e.notification.data.room;
  const url = "/" + (room ? "?room=" + encodeURIComponent(room) : "");
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) {
          c.postMessage({ type: "open-room", room });
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
