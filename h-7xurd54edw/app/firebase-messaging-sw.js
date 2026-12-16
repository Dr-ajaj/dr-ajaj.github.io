// Background push for «قاعدة البيانات» (Firebase gold-hub-cbbb5). Public config only.
importScripts('https://www.gstatic.com/firebasejs/13.3.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/13.3.0/firebase-messaging-compat.js');
firebase.initializeApp({
  apiKey: 'AIzaSyCcTLa05kUcKGKc-yvX1-a1TByJpG0GLu4',
  appId: '1:48585733242:web:66ae213a2e0f7eb43837c3',
  messagingSenderId: '48585733242',
  projectId: 'gold-hub-cbbb5',
});
firebase.messaging();
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    for (const w of ws) if ('focus' in w) return w.focus();
    return clients.openWindow(self.registration.scope);
  }));
});
