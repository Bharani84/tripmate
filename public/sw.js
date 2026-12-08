// Tripmate service worker: lets the web app show reminder alerts (Android Chrome needs this to show notifications).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    if (cs.length) return cs[0].focus();
    return self.clients.openWindow(self.registration.scope);
  }));
});
