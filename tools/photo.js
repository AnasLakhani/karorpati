// photo.js: looks at a photo of a simulated phone, for android-photo.sh and ios-photo.sh. Needs nothing but Node.
//   node tools/photo.js photo.png          how much of it has one and the same colour, in percent. Empty, loading and error screens
//                                          have 90 and more, the toy town about 20
//   node tools/photo.js photo.png --like other.png   how much of it looks the same as on another photo, in percent
//   node tools/photo.js photo.png --show   a small copy for the log: paste it into the address bar of a browser to see it
import { readFileSync } from 'node:fs';
import { crc32, deflateSync, inflateSync } from 'node:zlib';

/** Reads a PNG in full colour. */
function open(name) {
  const file = readFileSync(name),
    packed = [];
  if (file.toString('latin1', 1, 4) !== 'PNG') throw new Error(`${name} holds no photo.`); // for example because the phone had just crashed
  let head;
  for (let at = 8, size; at < file.length; at += size + 12) {
    size = file.readUInt32BE(at);
    const kind = file.toString('latin1', at + 4, at + 8),
      body = file.subarray(at + 8, at + 8 + size);
    if (kind === 'IHDR') head = body;
    if (kind === 'IDAT') packed.push(body);
  }
  const colours = { 2: 3, 6: 4 }[head[9]];
  if (!colours) throw new Error('This photo is not in full colour.');
  const one = head[8] / 8, // bytes for one number
    px = colours * one,
    w = head.readUInt32BE(0),
    row = w * px,
    data = inflateSync(Buffer.concat(packed)),
    lines = [];
  let last = Buffer.alloc(row); // a PNG describes numbers by their neighbours: on the left (a), above (b) and above on the left (c)
  for (let at = 0; at < data.length; at += row + 1) {
    const line = data.subarray(at + 1, at + 1 + row),
      way = data[at];
    for (let x = 0; way && x < row; x++) {
      const a = x < px ? 0 : line[x - px],
        b = last[x],
        c = x < px ? 0 : last[x - px];
      if (way === 1) line[x] += a;
      else if (way === 2) line[x] += b;
      else if (way === 3) line[x] += (a + b) >> 1;
      else {
        const da = Math.abs(b - c),
          db = Math.abs(a - c),
          dc = Math.abs(a + b - 2 * c);
        line[x] += da <= db && da <= dc ? a : db <= dc ? b : c;
      }
    }
    lines.push(line);
    last = line;
  }
  return { w, h: lines.length, at: (x, y, c) => lines[y][x * px + c * one] };
}

function plain({ w, h, at }) {
  const seen = new Map();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x += 3) {
      const colour = ((at(x, y, 0) >> 4) << 8) | ((at(x, y, 1) >> 4) << 4) | (at(x, y, 2) >> 4);
      seen.set(colour, (seen.get(colour) ?? 0) + 1);
    }
  const counts = [...seen.values()];
  return Math.round((100 * Math.max(...counts)) / counts.reduce((a, b) => a + b));
}

/** The animals move a little, so two photos of the same screen are never quite the same. */
function alike(one, other) {
  if (one.w !== other.w || one.h !== other.h) return 0;
  let same = 0,
    all = 0;
  for (let y = 0; y < one.h; y += 4)
    for (let x = 0; x < one.w; x += 4, all++) if ([0, 1, 2].every(c => Math.abs(one.at(x, y, c) - other.at(x, y, c)) < 24)) same++;
  return Math.round((100 * same) / all);
}

/** The same photo, 240 dots wide and with fewer colours, as an address that every browser can show. */
function small({ w, h, at }) {
  const W = 240,
    k = w / W,
    H = Math.floor(h / k),
    data = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (const dy of [0.2, 0.5, 0.8])
          for (const dx of [0.2, 0.5, 0.8]) sum += at(Math.floor((x + dx) * k), Math.floor((y + dy) * k), c);
        data[y * (W * 3 + 1) + 1 + x * 3 + c] = Math.round(sum / 9 / 17) * 17;
      }
  const part = (kind, body) => {
    const b = Buffer.concat([Buffer.alloc(4), Buffer.from(kind, 'latin1'), body, Buffer.alloc(4)]);
    b.writeUInt32BE(body.length, 0);
    b.writeUInt32BE(crc32(b.subarray(4, -4)), b.length - 4);
    return b;
  };
  const head = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 2, 0, 0, 0]);
  head.writeUInt32BE(W, 0);
  head.writeUInt32BE(H, 4);
  const png = [part('IHDR', head), part('IDAT', deflateSync(data, { level: 9 })), part('IEND', Buffer.alloc(0))];
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), ...png]).toString('base64');
}

const [name, what, other] = process.argv.slice(2),
  photo = open(name);
console.log(what === '--show' ? small(photo) : what === '--like' ? alike(photo, open(other)) : plain(photo));
