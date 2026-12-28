self.addEventListener("push", e => {
  const d = e.data.json();
  e.waitUntil(self.registration.showNotification("Ma Maison de la Gaufre", { body: d.texte }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.openWindow(self.registration.scope));
});
