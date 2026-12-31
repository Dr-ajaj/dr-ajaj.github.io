// The hub and the shops' web apps live on one site, and the hub signs in to the
// same server as a shop's app. Supabase tells every open page of that site
// about a sign-in or sign-out on a BroadcastChannel named after the server, so
// the hub's own sign-in used to replace the account open in the shop's app
// (and the app's sign-out reached the hub). The hub speaks on names of its own;
// two open hub tabs still hear each other.
(function () {
  var Channel = window.BroadcastChannel;
  if (!Channel) return;
  window.BroadcastChannel = class extends Channel {
    constructor(name) {
      super('hub:' + name);
    }
  };
})();
