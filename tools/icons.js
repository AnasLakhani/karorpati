// icons.js: draws the app icon, the opening pictures and the share picture from the game's own toys: npm run icons
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { studio } from './studio.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url)),
  ANDROID = 'android/app/src/main/res/',
  IOS = 'ios/App/App/Assets.xcassets/',
  TEAL = '#4fb3aa';

/** Sheru, who looks out of the cardboard box where everybody starts. */
const pose = ({ coin, size }) => {
  const { kit, animal } = Toys,
    all = new THREE.Group(),
    tiger = animal('tiger'),
    [side, light, dark] = [0xd29a5c, 0xe6bb83, 0xa9733f];
  all.add(
    kit(k => {
      k.box(1.56, 0.62, 0.06, { z: 0.5, r: 0.02, seg: 3, c: side });
      k.box(1.5, 0.62, 0.05, { z: -0.5, r: 0.012, c: dark });
      [-1, 1].forEach(d => {
        k.box(0.05, 0.62, 1, { x: d * 0.755, r: 0.012, c: side });
        k.at({ x: d * 0.775, y: 0.62, rz: d * -0.5 }, q => q.box(0.4, 0.05, 1.02, { x: d * 0.2, mid: 1, r: 0.016, seg: 3, c: light }));
      });
    })
  );
  tiger.rig.children[0].visible = false; // the rest of the tiger is inside the box
  tiger.g.scale.setScalar(1.5);
  tiger.g.position.set(0, -0.6, 0.02);
  [
    [tiger.armL, -1],
    [tiger.armR, 1]
  ].forEach(([arm, d]) => {
    arm.position.set(d * 0.33, 0.855, 0.2);
    arm.rotation.set(-1.25, 0, d * 0.16);
  });
  all.add(tiger.g);
  if (coin)
    all.add(
      kit(k => k.at({ x: 0.0, y: 0.2, z: 0.56, rx: -0.1 }, q => q.at({ y: -0.46 * 0.78, s: 0.78 }, c => Things.pic('coin')(c))), { ao: 0 })
    );
  const stand = new THREE.Group();
  stand.add(all);
  return World.thumb(stand, { az: 0, el: 0.2, size, pad: 0 });
};

const s = await studio(),
  save = async (name, ...rest) => {
    await mkdir(dirname(ROOT + name), { recursive: true });
    await s.print(ROOT + name, ...rest);
    console.log(name);
  };
const page = await s.game({ width: 600, height: 600, fine: true });
const [tiger, plainTiger] = await page.evaluate(
  ([pose, size]) => {
    const draw = eval(pose);
    World.R.setPixelRatio(1);
    World.R.setSize(size, size, false);
    const out = [draw({ coin: true, size }), draw({ size })];
    World.size();
    return out;
  },
  [`(${pose})`, 2048]
);
await page.context().close();

/** The tiger on a square of `size`; `scale` 1 fills it from edge to edge, `lift` moves it up. */
const icon = (size, { scale = 1.02, lift = 0.034, ground = true, round = 0, src = tiger } = {}) => {
  const w = size * scale,
    back = ground ? `background:radial-gradient(circle at 50% 42%,#83d3c9,${TEAL} 62%);` : '';
  return `<div style="position:absolute;inset:0;overflow:hidden;border-radius:${size * round}px;${back}"><img src="${src}" style="position:absolute;width:${w}px;left:${(size - w) / 2}px;top:${(size - w) / 2 - size * lift}px"></div>`;
};
// one colour, for the themed icons of Android: white shapes, and black gaps between them
const outline = `<svg viewBox="-73 -44 914 914" width="432" height="432" style="position:absolute;inset:0"><mask id="m">
<g fill="#fff"><circle cx="286" cy="277" r="42"/><circle cx="482" cy="277" r="42"/><ellipse cx="384" cy="377" rx="138" ry="126"/></g>
<g fill="#000"><circle cx="286" cy="277" r="19"/><circle cx="482" cy="277" r="19"/><ellipse cx="322" cy="396" rx="17" ry="23"/><ellipse cx="446" cy="396" rx="17" ry="23"/><ellipse cx="384" cy="425" rx="21" ry="14"/>
<path d="M377 265h14l5 62h-24zM352 275l12 2 2 54h-18zM416 275l-12 2-2 54h18z"/><path d="M0 456h768v312H0z"/></g>
<path fill="#fff" d="M222 470h324v128H222zM206 424v48l-74 40v-50zM562 424v48l74 40v-50z"/><g fill="#fff" stroke="#000" stroke-width="13"><circle cx="265" cy="462" r="34"/><circle cx="503" cy="462" r="34"/><circle cx="384" cy="548" r="74"/></g>
<text x="384" y="589" font-size="112" font-weight="900" font-family="Grandstander" text-anchor="middle">$</text></mask><path fill="#fff" mask="url(#m)" d="M0 0h768v768H0z"/></svg>`;

await save(IOS + 'AppIcon.appiconset/AppIcon-512@2x.png', 1024, 1024, icon(1024));
await save('store/google/en-US/images/icon.png', 512, 512, icon(512), { clear: true });
await save('game/icons/icon-512.png', 512, 512, icon(512, { round: 0.22 }), { clear: true });
await save('game/icons/icon-192.png', 192, 192, icon(192, { round: 0.22 }), { clear: true });
await save('game/icons/icon-180.png', 180, 180, icon(180));
await save('game/icons/icon-maskable-512.png', 512, 512, icon(512, { scale: 0.86, lift: 0.028 }));
await save(ANDROID + 'mipmap-xxxhdpi/ic_launcher_foreground.png', 432, 432, icon(432, { scale: 0.6, lift: 0.02, ground: false }), {
  clear: true
});
await save(ANDROID + 'mipmap-xxxhdpi/ic_launcher_monochrome.png', 432, 432, outline, { clear: true });
await save(ANDROID + 'drawable-xxhdpi/splash.png', 864, 864, icon(864, { scale: 0.62, lift: 0.01, ground: false, src: plainTiger }), {
  clear: true
});
for (const n of [1, 2, 3])
  await save(
    `${IOS}Splash.imageset/splash@${n}x.png`,
    260 * n,
    260 * n,
    icon(260 * n, { scale: 1, lift: 0, ground: false, src: plainTiger }),
    {
      clear: true
    }
  );

/** The town with everybody in front of it and the sign above, without buttons. */
async function town(width, height) {
  const page = await s.game({ width, height, dpr: 2, fine: true });
  await page.evaluate(async () => {
    document.querySelector('#dock').remove();
    for (const side of 'trbl') World.pad[side] = 0;
    for (let i = 0; i < 90; i++) World.frame(1 / 30, true);
    window.requestAnimationFrame = () => 0;
    await new Promise(ok => setTimeout(ok, 300));
    World.R.setPixelRatio(2);
    World.R.setSize(World.W, World.H, false);
    World.frame(0.001);
  });
  const shot = await page.screenshot({ type: 'png' });
  await page.context().close();
  return `<img src="data:image/png;base64,${shot.toString('base64')}" style="width:${width}px;height:${height}px;display:block">`;
}
await save('store/google/en-US/images/featureGraphic.png', 1024, 500, await town(1024, 500));
await save('game/icons/share.jpg', 1200, 630, await town(1200, 630));
await s.close();
