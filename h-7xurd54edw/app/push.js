// Web push for «قاعدة البيانات» (Firebase gold-hub-cbbb5). Public config only.
// Works under a sub-path: the service worker is registered next to this file.
(function () {
  const SDK = 'https://www.gstatic.com/firebasejs/13.3.0/';
  const cfg = {
    apiKey: 'AIzaSyCcTLa05kUcKGKc-yvX1-a1TByJpG0GLu4',
    authDomain: 'gold-hub-cbbb5.firebaseapp.com',
    projectId: 'gold-hub-cbbb5',
    messagingSenderId: '48585733242',
    appId: '1:48585733242:web:66ae213a2e0f7eb43837c3',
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
  // A tap on a notification (firebase-messaging-sw.js) while this window is
  // open: the app goes to that chat or list.
  let opened = null;
  const early = [];
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (!e.data || !e.data.hubOpen) return;
      const raw = JSON.stringify(e.data.hubOpen);
      if (opened) opened(raw); else early.push(raw);
    });
    if (navigator.serviceWorker.startMessages) navigator.serviceWorker.startMessages();
  }
  window.hubPush = {
    onOpen: (cb) => { opened = cb; while (early.length) cb(early.shift()); },
    supported: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
    permission: () => ('Notification' in window ? Notification.permission : 'unsupported'),
    // Returns the FCM token; asks permission when ask is true.
    token: async (ask) => {
      if (!window.hubPush.supported()) throw new Error('unsupported');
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
