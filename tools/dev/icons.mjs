// Draws the PNG icons for home screens from public/icon.svg. CHROME=<path> node tools/dev/icons.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const at = (p) => new URL(`../../public/${p}`, import.meta.url), svg = fs.readFileSync(at('icon.svg'), 'utf8'), car = svg.indexOf('<path d="M20 80'); if (car < 0) throw new Error('icon.svg changed: find the car again');
const inner = `${svg.slice(0, car)}<g transform="translate(12.8 11) scale(.8)">${svg.slice(car, -'</svg>'.length)}</g></svg>`; // round masks cut the corners off, so the car moves in
fs.mkdirSync(at('icons/'), { recursive: true }); const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
for (const [name, size, art] of [['apple-180', 180, svg], ['icon-192', 192, svg], ['icon-512', 512, svg], ['maskable-512', 512, inner]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } }); await p.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${art}`); await p.screenshot({ path: at(`icons/${name}.png`).pathname }); await p.close();
}
await b.close();
