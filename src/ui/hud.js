import { F_GAP } from '../sim/trackBuilder.js';
import { COMBO_TIME } from '../data/garage.js';
import { PLAYERS } from '../data/duo.js';
export const fmt = (t) => (t == null ? '–' : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`);
export const ord = (n) => ['st', 'nd', 'rd'][n - 1] ?? 'th';
const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };

/** Top-down outline used by the menu cards and the race minimap. */
export function outline(track, size = 100, pad = 6) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const { pos, n } = track; for (let i = 0; i < n; i++) { x0 = Math.min(x0, -pos[i * 3]); x1 = Math.max(x1, -pos[i * 3]); z0 = Math.min(z0, -pos[i * 3 + 2]); z1 = Math.max(z1, -pos[i * 3 + 2]); }
  const s = (size - pad * 2) / Math.max(x1 - x0, z1 - z0), ox = (size - (x1 - x0) * s) / 2, oz = (size - (z1 - z0) * s) / 2, map = (x, z) => [ox + (-x - x0) * s, oz + (-z - z0) * s];
  const segs = []; let cur = []; for (let i = 0; i <= n; i += 4) { const k = i % n; if (track.flags[k] & F_GAP) { if (cur.length) segs.push(cur); cur = []; continue; } cur.push(map(pos[k * 3], pos[k * 3 + 2]).map((v) => v.toFixed(1)).join(' ')); } if (cur.length) { cur.push(map(pos[0], pos[2]).map((v) => v.toFixed(1)).join(' ')); segs.push(cur); }
  return { map, d: segs.map((q) => 'M' + q.join('L')).join('') };
}

export class Hud {
  constructor(root) {
    this.root = root;
    root.innerHTML = `<div class="pos"><span class="disp p"></span><span class="of out"></span></div><div class="cc out"></div><div class="times out"><span class="lap"></span><b class="t"></b></div><canvas class="mini" width="256" height="256"></canvas><div class="dash"><span class="disp v">0</span><small class="out">km/h</small><div class="bar"><i></i></div></div><div class="chain"><b class="disp n"></b><span class="out w"></span><i></i></div><div class="split out"></div><div class="say disp"></div><div class="tip"></div><div class="cnt disp"></div>`;
    for (const k of ['p', 'of', 'cc', 'lap', 't', 'mini', 'v', 'bar', 'chain', 'split', 'say', 'tip', 'cnt']) this[k + 'El'] = root.querySelector('.' + k);
    this.fill = this.barEl.firstChild; this.c = {}; [this.chainN, this.chainW, this.chainBar] = this.chainEl.children;
  }
  set(k, v) { if (this.c[k] !== v) { this.c[k] = v; this[k + 'El'].textContent = v; } }
  /** `players` are the slots of both people on a split screen: each has their colour on the map and on their own place. */
  begin(race, me, theme, players = null) {
    this.players = players; this.root.style.setProperty('--mine', players ? PLAYERS[players.indexOf(me)].color : '');
    this.c = {}; this.me = me; this.o = outline(race.track, 256, 16); this.path = new Path2D(this.o.d); this.cols = race.entrants.map((e, i) => PLAYERS[players?.indexOf(i)]?.color ?? e.look.paint); this.set('of', `/${race.entrants.length}`); this.root.hidden = false; this.root.classList.toggle('solo', race.solo); this.splitEl.innerHTML = ''; this.sayEl.className = 'say disp'; this.tick = 0; this.chainEl.className = 'chain'; this.tip('');
    const b = document.createElement('canvas'); b.width = b.height = 256; const x = b.getContext('2d'); x.lineJoin = x.lineCap = 'round'; x.lineWidth = 15; x.strokeStyle = '#1b1430'; x.stroke(this.path); x.lineWidth = 7; x.strokeStyle = '#fff4dc'; x.stroke(this.path); this.base = b;
  }
  replay(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  say(t, tone = '') { this.sayEl.textContent = t; this.sayEl.className = `say disp ${tone}`; this.replay(this.sayEl, 'go'); }
  count(n) { this.cntEl.textContent = n || 'GO!'; this.replay(this.cntEl, 'go'); }
  /** A line of advice low on the screen; empty hides it. */
  tip(t) { this.tipEl.textContent = t; this.tipEl.classList.toggle('on', !!t); }
  chain(what, n) { this.chainN.textContent = n > 1 ? `×${n}` : ''; this.chainW.textContent = what; this.chainEl.className = 'chain on'; this.replay(this.chainEl, 'hit'); }
  /** The chain is over: paid out, broken, or just a single move. */
  chainEnd(kind, text) { if (text) this.chainW.textContent = text; this.chainEl.className = `chain ${kind}`; }
  /** Time trial: the gap to each ghost, minus is ahead. */
  splits(list) {
    const fresh = this.splitEl.childElementCount !== list.length; if (fresh) this.splitEl.innerHTML = list.map(() => '<span><i></i><em></em><b></b></span>').join('');
    if (this.tick % 6 && !fresh) return; list.forEach((q, i) => { const [dot, name, gap] = this.splitEl.children[i].children; dot.style.background = q.color; name.textContent = q.name; gap.textContent = q.gap == null ? '' : `${q.gap < 0 ? '−' : '+'}${Math.abs(q.gap).toFixed(2)}`; gap.className = q.gap == null ? '' : q.gap < 0 ? 'up' : 'down'; });
  }
  placeUp() { this.replay(this.pEl, 'pop'); }
  coin() { this.replay(this.ccEl, 'pop'); }
  lap(e, race) { const left = race.laps - e.lap + 1; if (left === 1) this.say('Final lap!', 'hot'); else if (left > 1) this.say(`Lap ${fmt(e.time)}`); }
  update(dt, race, me) {
    const e = race.entrants[me], car = e.car, t = Math.max(0, race.solo ? (e.finish !== null ? e.laps.at(-1) : e.lap ? race.time - e.lapStart : 0) : e.finish ?? race.time);
    if (this.c.place !== e.place) { this.c.place = e.place; this.pEl.innerHTML = `${e.place}<sup>${ord(e.place)}</sup>`; }
    this.set('lap', `Lap ${Math.max(1, Math.min(race.laps, e.lap))}/${race.laps}`); this.set('t', fmt(t)); this.set('v', String(Math.round(Math.max(0, car.speed) * 3.6))); this.set('cc', String(e.coins));
    this.fill.style.transform = `scaleX(${car.boost.toFixed(3)})`; this.barEl.classList.toggle('hot', car.boosting);
    if (e.combo.n) this.chainBar.style.transform = `scaleX(${Math.max(0, e.combo.t / COMBO_TIME).toFixed(3)})`; else if (this.chainEl.classList.contains('on')) this.chainEnd('');
    if (this.tick++ % 3) return; const x = this.miniEl.getContext('2d'); x.clearRect(0, 0, 256, 256); x.drawImage(this.base, 0, 0);
    const rank = (q) => (q.slot === me ? 2 : this.players?.includes(q.slot) ? 1 : 0); [...race.entrants].sort((a, b) => rank(a) - rank(b)).forEach((q) => { const [a, b] = this.o.map(q.car.p[0], q.car.p[2]), big = rank(q); x.beginPath(); x.arc(a, b, [7, 9.5, 11][big], 0, 7); x.fillStyle = big === 2 && !this.players ? '#ffc914' : this.cols[q.slot]; x.strokeStyle = '#1b1430'; x.lineWidth = 3.5; x.fill(); x.stroke(); });
  }
}
export { $ };
