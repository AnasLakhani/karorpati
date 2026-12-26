// ui.js: cards, progress holes, the helping hand and the round wipe. Everything waits for the child.
const UI = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'),
    $ = id => document.getElementById(id);
  const el = html => {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  {
    // Android's web view enlarges every letter when the system asks for large text, up to twice the size. The letters here are big
    // from the start, so the style sheets decide how much of it leaves room for the pictures: see --grown in ui.css
    const i = el('<i style="position:fixed;font:100px/1 sans-serif">A</i>');
    document.body.append(i);
    const zoom = i.offsetHeight / 100;
    i.remove();
    const less = rules => {
      for (const r of rules) {
        if (r.cssRules) less(r.cssRules);
        if (r.style?.fontSize) r.style.fontSize = `calc(${r.style.fontSize} * var(--grown) / ${zoom})`;
      }
    };
    if (zoom > 1) {
      document.documentElement.style.setProperty('--zoom', zoom);
      [...document.styleSheets].forEach(s => less(s.cssRules));
    }
  }
  {
    // planks for wooden parts of the screen, drawn once
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 320;
    const x = c.getContext('2d');
    let s = 5;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    x.fillStyle = '#e3b57b';
    x.fillRect(0, 0, 640, 320);
    for (let i = 0; i < 320; i++) {
      const y = r() * 320,
        a = r() * 640,
        l = 120 + r() * 360;
      x.strokeStyle = r() < 0.6 ? `rgba(150,92,40,${0.04 + r() * 0.13})` : `rgba(255,236,200,${0.05 + r() * 0.16})`;
      x.lineWidth = 0.7 + r() * 2.2;
      for (const o of [0, -640]) {
        x.beginPath();
        x.moveTo(a + o, y);
        x.bezierCurveTo(a + o + l * 0.3, y + r() * 5 - 2.5, a + o + l * 0.7, y + r() * 5 - 2.5, a + o + l, y);
        x.stroke();
      }
    }
    document.documentElement.style.setProperty('--grain', `url(${c.toDataURL('image/jpeg', 0.86)})`);
  }
  const dock = () => $('dock');
  function padding() {
    // tells the camera which part of the screen is free
    const d = dock();
    if (!d) return;
    const b = d.getBoundingClientRect(),
      side = b.left > 40 && b.height > innerHeight * 0.8,
      h = [...d.children].reduce((m, e) => (e.offsetHeight ? Math.min(m, e.getBoundingClientRect().top) : m), innerHeight); // what is not shown takes no room
    World.pad.r = side && h < innerHeight ? Math.min(b.width, innerWidth * 0.6) : 0; // a wide keypad may cover a part of the town
    World.pad.b = side ? 0 : innerHeight - h;
    World.pad.t = parseFloat(getComputedStyle(d).getPropertyValue('--st')) || 0; // a notch at the top
  }
  new ResizeObserver(padding).observe(document.documentElement);

  // a card with a picture, a few words and one or two buttons; resolves with the number of the button
  function card({ pic, title, text, say, buttons = [{ label: 'Next' }], keep } = {}) {
    return new Promise(done => {
      const c = el(
        `<section class="card say pop" role="dialog" aria-label="${esc(title || text)}">${pic ? `<img src="${pic}" alt="">` : ''}<div class="txt">${title ? `<h2>${esc(title)}</h2>` : ''}${text ? `<p>${esc(text)}</p>` : ''}</div><div class="row">${buttons.map((b, i) => `<button class="btn ${b.color || (i ? 'white' : 'green')}" id="card${i}">${b.pic ? `<img src="${b.pic}" alt="">` : ''}<span>${esc(b.label)}${b.sub ? `<small>${esc(b.sub)}</small>` : ''}</span></button>`).join('')}</div></section>`
      );
      const old = dock().querySelector('.say');
      if (old) old.remove();
      dock().prepend(c);
      padding();
      Sound.say(say || [title, text].filter(Boolean).join('. '));
      const bs = [...c.querySelectorAll('button')];
      let over = false;
      bs.forEach((b, i) => {
        b.disabled = !!buttons[i].off;
        b.onclick = () => {
          if (over) return;
          over = true;
          Sound.unlock();
          Sound.play('tap');
          Sound.hush();
          if (!keep) {
            c.remove();
            padding();
          }
          done(i);
        };
      }); // the first button takes the focus for keyboards, without stealing a finger's tap
      if (matchMedia('(hover:hover)').matches) bs[0]?.focus({ preventScroll: true });
      card.close = () => {
        c.remove();
        padding();
      };
    });
  }
  function progress(n, pic) {
    $('prog')?.remove();
    const p = el(
      `<div id="prog" style="--n:${n};--half:${n > 6 ? Math.ceil(n / 2) : n}" role="img" aria-label="0 of ${n}">${'<i></i>'.repeat(n)}</div>`
    );
    let k = 0,
      g = 0;
    document.body.append(p);
    return {
      good() {
        const h = p.children[k++];
        if (h) h.innerHTML = `<img src="${pic}" alt="">`;
        p.setAttribute('aria-label', `${++g} of ${n}`);
      },
      miss() {
        p.children[k++]?.classList.add('no');
      },
      end() {
        p.remove();
      }
    };
  }
  function hand(kind, at) {
    $('hand')?.remove();
    const h = el(`<div id="hand" class="${kind}"><img src="${World.pic('hand')}" alt=""></div>`);
    document.body.append(h);
    const move = () => {
      const p = at();
      if (p) h.style.transform = `translate(${p.x}px,${p.y}px)`;
    };
    move();
    const stop = World.every(move);
    return () => {
      stop();
      h.remove();
    };
  }
  async function iris(fn) {
    // a sheet of plywood with a round hole that closes and opens
    const s = el('<div id="iris"></div>'),
      R = Math.hypot(innerWidth, innerHeight) / 2 + 4,
      set = r => {
        const m = `radial-gradient(circle ${Math.max(0, r)}px at 50% 50%, transparent calc(100% - 1px), #000)`;
        s.style.webkitMaskImage = s.style.maskImage = r <= 0 ? 'none' : m;
      };
    set(R);
    document.body.append(s);
    Sound.play('whoosh');
    await World.tween(still ? 0.05 : 0.55, k => set(R * (1 - k)), 'io');
    set(0);
    await new Promise(r => setTimeout(r, 30));
    try {
      await fn();
    } finally {
      await World.wait(0.12);
      await World.tween(still ? 0.05 : 0.65, k => set(R * k), 'io');
      s.remove();
    }
  }
  return { esc, el, $, card, progress, hand, iris, padding, still };
})();
