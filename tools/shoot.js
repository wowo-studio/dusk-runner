// Renders the 4 entry screenshots with the game's own engine (no browser needed:
// the same software rasterizer the browser runs). Writes real PNG files.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { FB, newGame, update, render } = require('../game/engine.js').DuskRunner;

function crc32(buf) { let t = crc32.t; if (!t) { t = crc32.t = [];
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } }
  let c = 0xffffffff; for (const b of buf) c = t[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]); }
function writePNG(file, fb) {
  const raw = Buffer.alloc((fb.w * 4 + 1) * fb.h);
  for (let y = 0; y < fb.h; y++) { raw[y * (fb.w * 4 + 1)] = 0;
    for (let x = 0; x < fb.w; x++) { const p = fb.px[y * fb.w + x], o = y * (fb.w * 4 + 1) + 1 + x * 4;
      raw[o] = p & 255; raw[o + 1] = (p >> 8) & 255; raw[o + 2] = (p >> 16) & 255; raw[o + 3] = 255; } }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(fb.w, 0); ihdr.writeUInt32BE(fb.h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]));
}
const outDir = path.join(__dirname, '..', 'screenshots');
fs.mkdirSync(outDir, { recursive: true });
function shot(name, setup) {
  const g = newGame(); setup(g);
  for (let i = 0; i < 30; i++) update(g, 1 / 30, {}); // settle animation state
  setup(g, true); // re-pin pose after warm-up so the frame is exact
  const fb = new FB(1280, 720); const t0 = Date.now(); render(fb, g);
  writePNG(path.join(outDir, name), fb);
  console.log(name, 'rendered in', Date.now() - t0, 'ms, state=' + g.state);
}
shot('01-menu.png', g => { g.state = 'menu'; g.t = 2.4; });
shot('02-chase-rings.png', (g, pin) => { g.state = 'fly';
  g.pos = [40, 430, -1280]; g.heading = 0.06; g.pitch = -0.03; g.roll = 0.18;
  g.speed = 88; g.throttle = 0.72; g.rings[0].got = false; g.score = 0; g.t = 9.3; });
shot('03-cockpit.png', g => { g.state = 'fly'; g.cockpit = true;
  g.pos = [420, 380, 420]; g.heading = -0.85; g.pitch = -0.04; g.roll = -0.22;
  g.speed = 96; g.throttle = 0.8; g.rings[0].got = true; g.rings[1].got = true;
  g.score = 2000; g.t = 21.7; });
shot('04-landing.png', g => { g.state = 'fly';
  g.pos = [6, 96, -620]; g.heading = 0.01; g.pitch = -0.07; g.roll = 0.05;
  g.speed = 52; g.throttle = 0.3; g.rings.forEach(r => r.got = true);
  g.score = 6000; g.msg = 'ALL RINGS CLEAR - LAND ON THE RUNWAY'; g.msgT = 3; g.t = 40.2; });
