// Background push for «قاعدة البيانات» (Firebase gold-hub-cbbb5). Public config only.
importScripts('https://www.gstatic.com/firebasejs/13.3.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/13.3.0/firebase-messaging-compat.js');
firebase.initializeApp({
  apiKey: 'AIzaSyCcTLa05kUcKGKc-yvX1-a1TByJpG0GLu4',
  appId: '1:48585733242:web:66ae213a2e0f7eb43837c3',
  messagingSenderId: '48585733242',
  projectId: 'gold-hub-cbbb5',
});
// Before firebase.messaging(): Firebase's own click handler stops the event
// for its notifications and opens nothing when the ring has no link (the
// 2026-12-30 «the tap does not open the shop»). This one goes first.
self.addEventListener('notificationclick', (e) => {
  e.stopImmediatePropagation();
  e.notification.close();
  const fcm = (e.notification.data && e.notification.data.FCM_MSG) || {};
  const data = fcm.data || {};
  const title = e.notification.title || (fcm.notification && fcm.notification.title) || '';
  // The worker sits in <hub>/fcm/; the hub is one level up.
  const app = new URL('../', self.registration.scope);
  const q = new URLSearchParams();
  for (const k of ['open', 'kind', 'shop', 'shop_uuid', 'member']) if (data[k]) q.set(k, data[k]);
  if (!q.get('open') && title.startsWith('رسالة دعم')) q.set('open', 'support');
  if (!q.get('open') && title.startsWith('جهاز جديد')) q.set('open', 'device_requests');
  const url = q.toString() ? app.href + '?' + q.toString() : app.href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    const w = ws.find((x) => x.url.startsWith(app.href)) || ws[0];
    if (w) {
      w.postMessage({ hubOpen: { data, title } });
      if ('focus' in w) return w.focus();
    }
    return clients.openWindow(url);
  }));
});
firebase.messaging();
