// Custom Service Worker extension bundled by next-pwa into public/sw.js
// Handles background Web Push notifications (required for iOS Home Screen PWAs when minimized/closed)

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let data = {};
  try {
    data = event.data.json();
  } catch {
    data = {
      title: "ConnectUs",
      body: event.data.text() || "You have a new notification",
    };
  }

  const title = data.title || "ConnectUs";
  const options = {
    body: data.body || "New message",
    icon: data.icon || "/images/connect-us-logo.png",
    badge: "/images/connect-us-logo.png",
    tag: data.tag || "connectus-notification",
    renotify: true,
    data: {
      url: data.url || "/chat-list",
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || "/chat-list";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            client.focus();
            if ("navigate" in client && targetUrl) {
              client.navigate(targetUrl).catch(() => {});
            }
            return;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
