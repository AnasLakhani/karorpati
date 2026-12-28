// site.js: the few lines that differ from one copy of the game to the next.
const Site = (() => {
  // The web address of this copy, for example 'https://my-karorpati.vercel.app'. The phone apps find the online rooms there.
  // Without it the apps still work; only playing online is switched off in them.
  const HOME = 'https://karorpati.vercel.app';
  const SOURCE = 'https://github.com/AnasLakhani/karorpati';

  const app = !!window.Capacitor?.isNativePlatform?.(); // inside the Android or iPhone app
  return {
    app,
    source: SOURCE,
    rooms: () => (app ? HOME && HOME + '/api/room' : '/api/room') // on the web the rooms are where the page came from
  };
})();
