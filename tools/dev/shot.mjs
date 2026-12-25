// Headless checks: node tools/dev/shot.mjs <outPrefix> <url query> <seconds,seconds,...> [webgl] [phone] [js to run after load]
import { chromium } from 'playwright-core';
const [out, query, times, ...f] = process.argv.slice(2), js = f.find((x) => x.startsWith('js:'))?.slice(3);
const phone = f.includes('phone'), b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--disable-vulkan-surface', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const c = await b.newContext(phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } }), p = await c.newPage(); const errs = new Map();
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.set(m.text().slice(0, 600), (errs.get(m.text().slice(0, 600)) ?? 0) + 1); }); p.on('pageerror', (e) => errs.set('PAGE ' + e.stack.slice(0, 600), 1));
// headless Chrome's GPU process can restart once at launch; wait for a stable real adapter first
await p.goto(`http://localhost:${process.env.PORT ?? 5199}/icon.svg`);
for (let i = 0, ok = 0; i < 24 && ok < 4; i++) { const v = await p.evaluate(async () => { try { const a = await navigator.gpu.requestAdapter(); await (await a.requestDevice()).queue.onSubmittedWorkDone(); return a.info.vendor; } catch (e) { return String(e); } }); ok = v === 'nvidia' ? ok + 1 : 0; await p.waitForTimeout(250); }
await p.goto(`http://localhost:${process.env.PORT ?? 5199}/?${query}${f.includes('webgl') ? '&webgl' : ''}`);
await p.waitForFunction(() => window.game && !window.game.busy, null, { timeout: 45000 }).catch((e) => errs.set('LOAD TIMEOUT ' + e.message, 1));
if (js) await p.evaluate(js).catch((e) => errs.set('JS ' + e.message, 1));
let t = 0; for (const s of times.split(',').map(Number)) { await p.waitForTimeout((s - t) * 1000); t = s;
  // WebGPU canvases are not composited headless: copy the frame into an <img> under the interface
  await p.evaluate(() => new Promise((done) => { const g = window.game; if (!g) return done(); const r = g.engine.render; g.engine.render = function (dt) { r.call(this, dt); g.engine.render = r; const c = document.getElementById('view'), u = c.toDataURL('image/jpeg', 0.92); let i = document.getElementById('grab'); if (!i) { i = new Image(); i.id = 'grab'; i.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; c.after(i); } i.src = u; i.decode().then(done, done); }; }));
  await p.screenshot({ path: `${out}-${s}.png` }).catch((e) => errs.set('SHOT ' + e.message, 1)); }
console.log(out, JSON.stringify(await p.evaluate(async () => { const g = window.game; if (!g) return 'no game'; const a = g.frames, t0 = performance.now(); await new Promise((r) => setTimeout(r, 1500)); const i = g.engine.renderer.info; return { backend: g.engine.backend, level: g.engine.level, fps: Math.round((g.frames - a) / (performance.now() - t0) * 1000), draws: i.render.drawCalls, tris: i.render.triangles, time: g.view?.race.time.toFixed(1), place: g.view?.race.entrants[g.view.me].place }; })));
for (const [k, n] of errs) console.log(`  [${n}x]`, k); await b.close();
