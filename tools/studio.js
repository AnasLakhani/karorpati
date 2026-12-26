// studio.js: opens the real game to take pictures of it, for the icons and the store pages
import { readFile } from 'node:fs/promises';
import { playwright, serve } from '../test/browser.js';

// more and finer facets than in the game: pictures may take their time
const SMOOTH = `;(() => {
  const K = Toys.Kit.prototype;
  for (const [name, base] of [['ball', 16], ['peg', 18], ['turn', 24]]) {
    const make = K[name];
    K[name] = function (a, b, c) {
      const o = (name === 'peg' ? c : b) ?? {},
        fine = { ...o, seg: Math.max(24, (o.seg || base) * 2) };
      return name === 'peg' ? make.call(this, a, b, fine) : make.call(this, a, fine);
    };
  }
  const { ring, tube } = K;
  K.ring = function (R, r, o = {}) { return ring.call(this, R, r, { ...o, seg: (o.seg || 24) * 2, rad: (o.rad || 8) * 2 }); };
  K.tube = function (p, r, o = {}) { return tube.call(this, p, r, { ...o, seg: (o.seg || 12) * 2, rad: (o.rad || 8) * 2 }); };
})();`;

export async function studio() {
  const site = await serve(),
    browser = await playwright.chromium.launch({
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    });
  return {
    site,
    /** The game, ready on its title. `save` is a game to go on with; `quick` draws coarsely until the photo; `edges` leaves room for a notch. */
    async game({ width = 1024, height = 1024, dpr = 1, touch = true, fine = false, quick = false, save, edges = {} } = {}) {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: touch });
      if (fine) {
        const toys = await readFile(new URL('../game/js/toys.js', import.meta.url), 'utf8');
        await context.route('**/js/toys.js', r => r.fulfill({ contentType: 'text/javascript', body: toys + SMOOTH }));
      }
      await context.addInitScript(
        ([edges, save, quick]) => {
          localStorage.setItem('karo2.told', '1'); // no opening story
          if (save) localStorage.setItem('karo2.save', save);
          if (quick) Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.7 });
          addEventListener('DOMContentLoaded', () => {
            for (const [side, px] of Object.entries(edges)) document.documentElement.style.setProperty(side, px + 'px', 'important');
          });
        },
        [edges, save, quick]
      );
      const page = await context.newPage();
      page.on('pageerror', e => {
        throw e;
      });
      await page.goto(site.url);
      await page.waitForFunction(() => document.body.dataset.s === 'title' && !document.getElementById('load'), null, { timeout: 90000 });
      return page;
    },
    /** Lays out a picture with HTML and saves it in exactly this size, without transparency unless `clear` is set. */
    async print(file, width, height, html, { clear = false, quality } = {}) {
      const context = await browser.newContext({ viewport: { width, height } }),
        page = await context.newPage();
      await context.route('**/print.html', r =>
        r.fulfill({
          contentType: 'text/html',
          body: `<!DOCTYPE html><link rel="stylesheet" href="css/font.css"><style>*{box-sizing:border-box;margin:0}body{width:${width}px;height:${height}px;overflow:hidden;position:relative;font-family:Grandstander}</style>${html}`
        })
      );
      await page.goto(site.url + 'print.html');
      await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]));
      await page.screenshot({ path: file, omitBackground: clear, ...(/jpe?g$/.test(file) && { type: 'jpeg', quality: quality ?? 90 }) });
      await context.close();
    },
    async close() {
      await browser.close();
      await site.close();
    }
  };
}
