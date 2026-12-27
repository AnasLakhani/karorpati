// start.js: loads the 3D library first, then the game in the right order, and shows how far it is.
{
  const own = [
      'site',
      'sound',
      'quiz',
      'engine',
      'toys',
      'places',
      'things',
      'world',
      'ui',
      'minis1',
      'minis2',
      'show',
      'check',
      'net',
      'app'
    ],
    bar = document.querySelector('#bar i'),
    msg = document.getElementById('msg'),
    // everything that the game needs is there since 2022; on a phone that never gets an update, the toys would be unpacked for ever
    able = window.CSS && CSS.supports('selector(:has(a))') && CSS.supports('height', '1dvh') && [].at && Object.hasOwn;
  let n = 0;
  const add = src =>
    new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = () => {
        bar.style.width = 8 + (62 * ++n) / (own.length + 1) + '%';
        ok();
      };
      s.onerror = () => no(new Error(src));
      document.head.append(s);
    });
  if (able)
    Promise.all(['lib/three.min.js', ...own.map(f => `js/${f}.js`)].map(add)).catch(() => {
      msg.textContent = 'The toys did not arrive. Please check the internet and open the page again.';
    });
  else
    msg.textContent =
      'The toys need a newer browser. Please update this device, then open the game again. On Android, update “Chrome” and “Android System WebView” in the Play Store.';
}
