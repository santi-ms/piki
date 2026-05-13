// Piki service worker — handles web push notifications.
// Scope is the whole origin (/), registered via /api/push/register.

self.addEventListener("install", (event) => {
  // Activate immediately on update so users get the new SW without a hard refresh.
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  if (!event.data) return;
  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "Piki", body: event.data.text() };
  }
  const title = payload.title || "Piki";
  const options = {
    body: payload.body || "",
    icon: payload.icon || "/icon",
    badge: payload.badge || "/icon",
    tag: payload.tag || undefined,
    data: { url: payload.url || "/" },
    vibrate: [300, 100, 300, 100, 300],
    sound: "/notification-sound.mp3",
    renotify: Boolean(payload.tag),
    requireInteraction: payload.requireInteraction || false,
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        // Focus an existing tab on the same origin if possible.
        for (const client of clients) {
          if ("focus" in client) {
            client.postMessage({ type: "piki-notification-click", url });
            return client.focus().then((c) => {
              if ("navigate" in c) return c.navigate(url);
            });
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(url);
        }
      }),
  );
});
