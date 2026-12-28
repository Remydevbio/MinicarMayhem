/** Runs in the page: every control and text that is cut off, hidden by the notch, too small for a thumb, or under another one. */
export function audit() {
  for (const a of document.getAnimations()) if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish(); // everything is measured where it comes to rest
  const n = (v) => parseFloat(v) || 0, d = document.createElement('div'); d.style.cssText = 'position:fixed;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.append(d);
  const q = getComputedStyle(d), L = n(q.paddingLeft), R = innerWidth - n(q.paddingRight), T = n(q.paddingTop), B = innerHeight - n(q.paddingBottom) / 2; d.remove();
  const out = new Set(), name = (e) => (e.getAttribute('aria-label') || e.textContent || e.className).trim().replace(/\s+/g, ' ').slice(0, 26), at = (r) => [r.left, r.top, r.right, r.bottom].map(Math.round).join(' ');
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0'; };
  const scroller = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if ((/auto|scroll/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 1) || (/auto|scroll/.test(s.overflowX) && p.scrollWidth > p.clientWidth + 1)) return p; } return null; }; // what can be scrolled to is not cut off
  const box = [...document.querySelectorAll('#ui button,#ui input,#touch button,#touch .tb')].filter(seen).map((e) => [e, e.getBoundingClientRect(), scroller(e)]);
  for (const [e, r, s] of box) { if (!s && (r.left < L - 1 || r.right > R + 1 || r.top < T - 1 || r.bottom > B + 1)) out.add(`cut off: ${name(e)} ${at(r)}`); if (e.type !== 'range' && !e.closest('.sws') && r.height < 34) out.add(`${Math.round(r.height)} px high: ${name(e)}`); }
  box.forEach(([e, a, s], i) => { for (const [f, c, t] of box.slice(i + 1)) if (s === t && !e.contains(f) && !f.contains(e) && a.left < c.right - 2 && c.left < a.right - 2 && a.top < c.bottom - 2 && c.top < a.bottom - 2) out.add(`on top of each other: ${name(e)} / ${name(f)}`); });
  for (const e of document.querySelectorAll('#ui h1,#ui h2,#ui h3,#ui p,#ui .logo,#ui .tag,#ui .chip,#ui .foot,#ui td,#hud *')) { if (e.closest('.flash,.big') || !seen(e) || scroller(e) || e.children.length > 3) continue; const r = e.getBoundingClientRect(); if (r.top < -1 || r.bottom > innerHeight + 1 || r.left < L - 1 || r.right > R + 1) out.add(`text cut off: ${name(e)} ${at(r)}`); }
  return [...out];
}
