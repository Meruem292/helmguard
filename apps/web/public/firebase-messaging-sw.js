// Firebase Cloud Messaging background service worker (site-scoped alerts)
/* eslint-disable no-undef */
self.addEventListener("push", (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: "Helmguard Alert", body: event.data.text() } };
  }
  const title = payload.notification?.title || "Helmguard Safety Alert";
  const body = payload.notification?.body || "New site safety notification.";
  const url = payload.data?.url || "/emergencies";
  const isCritical = payload.data?.severity === "critical";

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      requireInteraction: isCritical,
      tag: payload.data?.emergencyId || "helmguard-alert",
      data: { url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/emergencies";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
