// The prices' TV link opens the shop's HTML screen (../screen/).
(function () {
  var m = location.hash.match(/^#\/?prices\/([0-9A-Za-z]{6,16})\/?$/);
  if (m) location.replace(location.pathname.replace(/\/app(-prev)?\/.*$/, '/screen/') + '#/prices/' + m[1]);
})();
// Written by tool/publish_web.py. Which of the two builds to open: the hub can
// name the published build as one to skip (web_channel), and this shop then
// opens the one kept before it.
(function () {
  var server = "https://cucqucdvfmxboltpdirp.supabase.co", key = "sb_publishable_LAK58dRXTAVIW1QflYrpSg_V66jk2dK", latest = 63, slot = 'webSkip:' + server;
  var here = location.pathname.indexOf('/app-prev/') >= 0;
  function go(previous) {
    if (previous === here) return;
    var to = previous ? location.pathname.replace('/app/', '/app-prev/')
                      : location.pathname.replace('/app-prev/', '/app/');
    if (to !== location.pathname) location.replace(to + location.search + location.hash);
  }
  try { if (localStorage.getItem(slot) === String(latest)) go(true); } catch (e) {}
  fetch(server + '/rest/v1/rpc/web_channel', {
    method: 'POST', cache: 'no-store', body: '{}',
    headers: {apikey: key, 'Content-Type': 'application/json'}
  }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    if (!j) return;
    try { localStorage.setItem(slot, String(j.skip)); } catch (e) {}
    go(j.skip === latest);
  }).catch(function () {});
})();
