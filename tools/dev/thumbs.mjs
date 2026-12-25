// Presses the steering buttons with adult-sized thumbs and reports which way the game steers.
// A thumb reaching in from the lower left leaves a contact patch whose centre sits left of and below the spot that was aimed at.
import { chromium } from 'playwright-core';
const sizes = [[844, 390], [667, 375], [932, 430], [390, 780]];
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--use-angle=vulkan', '--ignore-gpu-blocklist', '--disable-features=WebGPU'] });
let bad = 0;
await Promise.all(sizes.map(async ([w, h]) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), p = await c.newPage(), cdp = await c.newCDPSession(p);
  await p.goto(`http://localhost:${process.env.PORT ?? 5199}/?webgl&q=low&track=bedroom-blitz`); await p.waitForFunction(() => window.game && !game.busy, null, { timeout: 50000 }); await p.evaluate(() => document.body.classList.add('upright'));
  const boxes = await p.evaluate(() => [...document.querySelectorAll('.steer .tb')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }));
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id = 0, r = 30]) => ({ x: Math.max(1, x), y: Math.min(h - 1, y), radiusX: r, radiusY: r * 1.25, id })) });
  const read = () => p.evaluate(() => { const o = game.input.read({}); return o.steer; });
  const rows = [];
  for (const [side, [x, y, bw, bh]] of boxes.entries()) for (const [name, ox, oy] of [['fingertip', 0, 0], ['adult thumb', -12, 8]]) {
    let ok = 0, n = 0; const map = [];
    for (let j = 0; j < 4; j++) { let line = ''; for (let i = 0; i < 9; i++) { const px = x + bw * (0.04 + 0.115 * i), py = y + bh * (0.15 + 0.23 * j); await touch('touchStart', [[px + ox, py + oy, 0, ox ? 32 : 12]]); const s = await read(); await touch('touchEnd', []); const good = side ? s > 0 : s < 0; ok += good; n++; line += s > 0 ? 'R' : s < 0 ? 'L' : '.'; } map.push(line); }
    rows.push(`${w}x${h} aimed at ${side ? 'RIGHT' : 'LEFT '} with ${name.padEnd(11)} ${ok}/${n}  ${map.join(' ')}`); bad += n - ok;
  }
  const [L, R] = boxes.map(([x, y, bw, bh]) => [x + bw / 2, y + bh / 2]), seq = {};
  await touch('touchStart', [L]); await touch('touchStart', [L, [...R, 1]]); seq['right pressed before left is lifted'] = await read(); await touch('touchEnd', [L]); seq['left lifted, right still held'] = await read(); await touch('touchEnd', []);
  await touch('touchStart', [R]); await touch('touchStart', [R, [...L, 1]]); await touch('touchEnd', [[...L, 1]]); seq['tapped left while holding right'] = await read(); await touch('touchEnd', []);
  await touch('touchStart', [R]); for (const d of [4, 9, 14]) await touch('touchMove', [[R[0] - d, R[1] + d]]); seq['thumb rolls 14 px while holding right'] = await read(); await touch('touchEnd', []); seq['released (want 0)'] = await read();
  await touch('touchStart', [L]); for (let i = 1; i <= 5; i++) await touch('touchMove', [[L[0] + ((R[0] - L[0]) * i) / 5, L[1]]]); seq['slide from left to right'] = await read(); await touch('touchEnd', []);
  for (const [k, v] of Object.entries(seq)) { const good = k.startsWith('released') ? v === 0 : v > 0; bad += !good; rows.push(`${w}x${h} ${good ? 'ok  ' : 'FAIL'} ${k}: ${v.toFixed(2)}`); }
  console.log(rows.join('\n')); await c.close();
}));
console.log('wrong presses:', bad); await b.close(); process.exit(bad ? 1 : 0);
