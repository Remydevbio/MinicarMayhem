import { save } from '../save.js';
import { chassis } from '../data/garage.js';
import { PLAYERS, secondCar, secondLook } from '../data/duo.js';
import { KEYS } from '../input/input.js';
import { fmt } from './hud.js';

/** Two players at one screen: who drives what with which controls, and who won. */
export class Duo {
  constructor(menus) { this.m = menus; this.app = menus.app; this.how = null; this.swap = false; this.score = [0, 0]; this.front = Math.random() < 0.5 ? 0 : 1; }
  /** It takes a screen with room for two pictures, and keys or gamepads for two. */
  get possible() { return Math.min(screen.width, screen.height) >= 600 && (!matchMedia('(pointer: coarse)').matches || [...(navigator.getGamepads?.() ?? [])].filter(Boolean).length > 1); }
  get rivals() { return save.settings.duo?.rivals ?? true; }
  keep(o) { save.settings.duo = { ...save.settings.duo, ...o }; save.write(); }

  /** The sets of controls there are right now: [id, name, [player 1, player 2]]. */
  ways() {
    const p = this.app.input.pads.map((g) => `pad${g.index ?? 0}`), l = [['keys', 'One keyboard', ['left', 'right']]];
    if (p.length) l.unshift(['mixed', 'Keyboard and gamepad', ['keys', p[0]]]); if (p.length > 1) l.unshift(['pads', 'Two gamepads', [p[0], p[1]]]); return l;
  }
  devices() { const w = this.ways(), d = (w.find(([id]) => id === this.how) ?? w[0])[2]; return this.swap ? [d[1], d[0]] : d; }
  /** The controls in words: [[what, keys]...]. */
  legend(who) {
    const { input } = this.app, k = (n) => input.key(KEYS[who][n][0]); if (who.startsWith('pad')) return [['Steer', 'Left stick'], ['Drive', 'RT or A'], ['Drift', 'X'], ['Boost', 'B']];
    return who === 'keys' ? [['Drive', 'Arrows'], ['Drift', 'Space'], ['Boost', 'Shift']] : [['Drive', [k('gas'), k('left'), k('brake'), k('right')].join(' ')], ['Drift', k('drift')], ['Boost', k('boost')]];
  }
  tip(i) { return `${PLAYERS[i].name}: ${this.legend(this.devices()[i]).map(([a, b]) => `${a} ${b}`).join(', ')}`; }

  lobby(focus = true) {
    const { m, app } = this, dev = this.devices(), ways = this.ways(), now = ways.find((w) => w[2].every((d) => dev.includes(d)))[0], cars = [save.current, secondCar(save)]; app.showroom.pair(secondLook(save)); this.pads = app.input.pads.length;
    const side = (p, i) => `<div class="seat" style="--p:${p.color}"><h3>${p.name}</h3><div class="pickcar"><button class="btn" data-a="duocar" data-v="${i}:-1" aria-label="${p.name}, previous car">‹</button><b class="disp">${chassis(cars[i]).name}</b><button class="btn" data-a="duocar" data-v="${i}:1" aria-label="${p.name}, next car">›</button></div><dl>${this.legend(dev[i]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></div>`;
    m.html(`<section class="lobby"><header class="head"><button class="btn" data-a="home">Back</button><h2>2 players</h2><span class="tag">You share this garage and its coins</span></header>
      <div class="seats">${PLAYERS.map(side).join('')}</div>
      <footer><div class="opts">${ways.map(([id, n]) => `<button class="opt ${id === now ? 'on' : ''}" data-a="duohow" data-v="${id}">${n}</button>`).join('')}<button class="opt" data-a="duoswap">Swap controls</button></div><div class="opts">${[[true, 'With rivals'], [false, 'Just us two']].map(([v, n]) => `<button class="opt ${v === this.rivals ? 'on' : ''}" data-a="duorivals" data-v="${v}">${n}</button>`).join('')}</div><button class="btn main" data-a="duotracks" data-first>Pick a track</button>
      <small>${now === 'keys' ? `Many keyboards miss keys when several are held down. A gamepad helps: plug it in and press a button.` : `Any gamepad opens the pause menu with Start.`}</small></footer></section>`, 'duo', focus);
  }
  /** A gamepad came or went. */
  watch() { if (this.m.view === 'duo' && this.app.input.pads.length !== this.pads) this.lobby(false); }

  results(race, seats, out, first) {
    const e = seats.map((s) => race.entrants[s.slot]), rows = race.order.map((q) => `<tr class="${this.m.app.mark(q.slot)}"><td>${q.place}</td><td>${q.name}</td><td>${q.finish !== null ? fmt(q.finish) : 'racing'}</td></tr>`).join(''), gap = Math.abs(e[0].finish - e[1].finish);
    this.m.html(`<section class="modal" style="background:none;place-items:end center;padding-bottom:max(16px,4dvh)"><div class="box res"><div class="l"><div class="disp big duo" style="color:${first ? '#2aa9c4' : 'var(--orange)'}">${PLAYERS[first].name} wins</div><div class="score">${PLAYERS.map((p, i) => `<span style="--p:${p.color}">${p.name}<b class="disp">${this.score[i]}</b></span>`).join('')}</div><div>${gap.toFixed(2)} seconds ahead<br>Best laps ${e.map((q) => fmt(q.best)).join(' and ')}${out.record ? ', new record!' : ''}<br>${out.earned} coins for your garage: ${out.prize} prize${out.bonus ? `, ${out.bonus} first win` : ''}, ${e[0].coins + e[1].coins} on track${out.medal ? `, ${out.medalCoins} for a ${out.medal.toLowerCase()} lap` : ''}</div>${out.opened ? `<div class="open"><b>New track open:</b> ${out.opened.name}</div>` : ''}<div class="btns"><button class="btn" data-a="restart" data-first style="background:var(--yellow)">Race again</button><button class="btn" data-a="quit">Tracks</button></div></div><table>${rows}</table></div></section>`, 'results');
  }
  act(a, v) {
    const { m, app } = this, F = {
      duo: () => { m.duo = true; app.input.duo = true; this.lobby(); }, duotracks: () => { app.showroom.pair(null); m.group = null; m.tracks(); }, duohow: () => { this.how = v; this.lobby(false); }, duoswap: () => { this.swap = !this.swap; this.lobby(false); }, duorivals: () => { this.keep({ rivals: v === 'true' }); this.lobby(false); },
      duocar: () => { const [i, step] = v.split(':').map(Number), own = save.owned, from = own.indexOf(i ? secondCar(save) : save.current), id = own[(from + step + own.length) % own.length]; if (i) this.keep({ car: id }); else { save.current = id; save.write(); app.showroom.setCar(save.look()); } this.lobby(false); app.showroom.pop(); },
    }; if (!F[a]) return false; F[a](); return true;
  }
}
