// Device lock on the web: a local passkey (Face ID / Touch ID / Windows Hello / fingerprint).
// Only proves the person can unlock THIS device; no server, nothing leaves the browser.
(function () {
  var KEY = 'lock_passkey_id';
  function b64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))); }
  function unb64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function rnd(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
  window.shopPasskey = {
    // 'face' on Apple devices, 'finger' elsewhere, '' when unsupported.
    kind: function () {
      if (!window.PublicKeyCredential || !PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) return Promise.resolve('');
      return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().then(function (ok) {
        if (!ok) return '';
        var apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
        return apple ? 'face' : 'finger';
      }).catch(function () { return ''; });
    },
    // First call creates the passkey; later calls ask for it. Resolves true/false.
    auth: function (appName) {
      appName = appName || document.title || 'App';
      var id = localStorage.getItem(KEY);
      var p;
      if (!id) {
        p = navigator.credentials.create({ publicKey: {
          challenge: rnd(32),
          rp: { name: appName, id: location.hostname },
          user: { id: rnd(16), name: appName, displayName: appName },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
          timeout: 60000,
        } }).then(function (c) { localStorage.setItem(KEY, b64(c.rawId)); return true; });
      } else {
        p = navigator.credentials.get({ publicKey: {
          challenge: rnd(32),
          rpId: location.hostname,
          allowCredentials: [{ type: 'public-key', id: unb64(id) }],
          userVerification: 'required',
          timeout: 60000,
        } }).then(function (c) { return !!c; });
      }
      return p.catch(function () { return false; });
    },
    get: function (k) { return localStorage.getItem('lock_' + k) || ''; },
    set: function (k, v) { if (v === '') localStorage.removeItem('lock_' + k); else localStorage.setItem('lock_' + k, v); },
  };
})();
