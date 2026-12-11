// Web push for the shop app (Firebase gold-hub-cbbb5). Public config only.
// Works under a sub-path: the service worker is registered next to this file.
(function () {
  const SDK = 'https://www.gstatic.com/firebasejs/13.3.0/';
  const cfg = {
    apiKey: 'AIzaSyCcTLa05kUcKGKc-yvX1-a1TByJpG0GLu4',
    authDomain: 'gold-hub-cbbb5.firebaseapp.com',
    projectId: 'gold-hub-cbbb5',
    messagingSenderId: '48585733242',
    appId: '1:48585733242:web:0e6b9e8d2e2add743837c3',
  };
  const VAPID = 'BKFdhCv7nrFFPDQuylUIggLKYlSVWxb5cTDvE5l6188zmvU2nICiBBDWrYGF0JyeQ2DYfC7qiAwzxKYzgOrFzuo';
  const load = (src) => new Promise((ok, no) => {
    if (document.querySelector('script[src="' + src + '"]')) return ok();
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => no(new Error('load ' + src));
    document.head.appendChild(s);
  });
  async function messaging() {
    await load(SDK + 'firebase-app-compat.js');
    await load(SDK + 'firebase-messaging-compat.js');
    if (!firebase.apps.length) firebase.initializeApp(cfg);
    return firebase.messaging();
  }
  window.shopPush = {
    supported: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
    permission: () => ('Notification' in window ? Notification.permission : 'unsupported'),
    // Returns the FCM token; asks permission when ask is true.
    token: async (ask) => {
      if (!window.shopPush.supported()) throw new Error('unsupported');
      if (Notification.permission !== 'granted') {
        if (!ask) return '';
        if (await Notification.requestPermission() !== 'granted') throw new Error('denied');
      }
      const reg = await navigator.serviceWorker.register('firebase-messaging-sw.js', { scope: './fcm/' });
      const m = await messaging();
      return await m.getToken({ vapidKey: VAPID, serviceWorkerRegistration: reg });
    },
  };
})();
