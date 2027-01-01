// How the device is held, for the snow (lib/src/tilt_web.dart). iPad and iPhone
// ask the person first, and only from inside a tap; other devices just tell.
(function () {
  var E = window.DeviceOrientationEvent;
  var asks = !!E && typeof E.requestPermission === 'function';
  var allowed = !asks, listening = false, last = null;

  function read(e) {
    if (e.beta == null || e.gamma == null) return; // no sensor
    // How far the picture is turned on the device (landscape left / right).
    var turned = typeof window.orientation === 'number'
      ? window.orientation
      : (screen.orientation && screen.orientation.angle) || 0;
    last = [e.beta, e.gamma, turned];
  }

  window.hubTilt = {
    // True while a tap is needed before the device tells.
    needsTap: function () { return asks && !allowed; },
    // [beta, gamma, turned] in degrees, or null.
    read: function () { return last; },
    start: function () {
      if (!E || listening) return;
      listening = true;
      window.addEventListener('deviceorientation', read);
      // Answered earlier in this run: no question. Otherwise it is refused
      // here, without a tap, and nothing shows.
      if (!allowed) {
        try {
          E.requestPermission().then(function (r) {
            allowed = r === 'granted';
          }, function () {});
        } catch (e) {}
      }
    },
    stop: function () {
      listening = false;
      last = null;
      window.removeEventListener('deviceorientation', read);
    },
    // Asks from the tap that is just ending: Flutter hears pointerup, and the
    // touchend / click of the same tap comes right after it.
    ask: function () {
      if (!asks || allowed) return Promise.resolve(!!E);
      return new Promise(function (done) {
        var timer, asked = false;
        function go() {
          if (asked) return;
          asked = true;
          clearTimeout(timer);
          window.removeEventListener('touchend', go, true);
          window.removeEventListener('click', go, true);
          try {
            E.requestPermission().then(function (r) {
              allowed = r === 'granted';
              if (allowed && listening) { // heard only from now on
                window.removeEventListener('deviceorientation', read);
                window.addEventListener('deviceorientation', read);
              }
              done(allowed);
            }, function () { done(false); });
          } catch (e) { done(false); }
        }
        window.addEventListener('touchend', go, true);
        window.addEventListener('click', go, true);
        timer = setTimeout(go, 400);
      });
    },
  };
})();
