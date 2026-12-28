import { save } from '../save.js';
import { TRACKS, STUNTS, groupOf } from '../sim/tracks.js';
import { Builder } from './builder.js';
import { Carry } from './carry.js';
import { Reset } from './reset.js';
import { Duo } from './duo.js';
import OUTLINES from '../data/outlines.json';
import { THEMES } from '../data/themes.js';
import { CHASSIS, UPGRADES, UPGRADE_COST, MAX_LEVEL, STEP, PAINTS, SLOTS, MEDALS, medalTimes, partPrice, chassis, defaultCar } from '../data/garage.js';
import { isTouch } from '../render/engine.js';
import { fmt, ord } from './hud.js';
import { dailyBonus } from '../sim/daily.js';
import { CUPS, POINTS, cupById, cupField, cupOpen, cupTable } from '../data/cups.js';
const STEER = [['stick', 'Stick'], ['buttons', 'Buttons']];
const LOCK = '<svg viewBox="0 0 40 44"><path d="M10 20v-7a10 10 0 0 1 20 0v7" fill="none" stroke="#fff4dc" stroke-width="6"/><rect x="3" y="18" width="34" height="25" rx="6" fill="#ffc914" stroke="#1b1430" stroke-width="3"/><circle cx="20" cy="29" r="3.6" fill="#1b1430"/><path d="M18.4 30h3.2l1 7h-5.200z" fill="#1b1430"/></svg>';

/** All menu screens. `app` supplies actions; every control is a real button, so mouse, touch, keys and pads share one path. */
export class Menus {
  constructor(root, app) {
    this.root = root; this.app = app; this.stack = []; this.tab = 'car'; this.mode = 'race'; this.builder = new Builder(this); this.carry = new Carry(this); this.carry.watch(); this.wipe = new Reset(this); this.pair = new Duo(this); this.duo = false;
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [a, v] = [b.dataset.a, b.dataset.v]; if (!b.dataset.quiet) app.audio.play('ok'); this.act(a, v, b); });
    root.addEventListener('input', (e) => { const k = e.target.dataset?.range; if (k) this.range(k, +e.target.value); const f = e.target.dataset?.field; if (f) { this.builder.field(f, e.target.value); this.carry.field(f, e.target.value); } });
    root.addEventListener('keydown', (e) => { if (e.target.dataset?.field && e.key === 'Enter') { ({ code: () => this.act('codego'), progress: () => this.act('pasteprogress') })[e.target.dataset.field]?.() ?? e.target.blur(); } });
    addEventListener('keydown', (e) => { if (e.target.tagName !== 'INPUT') this.builder.key(e); });
    root.addEventListener('focusin', () => this.app.audio.play('nav'));
  }
  html(h, view, focus = true) {
    const old = document.activeElement?.dataset, key = old?.a ? `[data-a="${old.a}"]${old.v ? `[data-v="${CSS.escape(old.v)}"]` : ''}` : null, sc = this.root.querySelector('.scroll')?.scrollTop;
    this.root.innerHTML = h; this.view = view; const { showroom } = this.app, stage = { mine: 'tracks', code: 'tracks', files: 'tracks', cups: 'tracks', cup: 'garage', won: 'garage' }[view] ?? view; if (['home', 'garage', 'tracks', 'duo'].includes(stage)) showroom.view = stage;
    if (this.guest && !['cup', 'won'].includes(view)) { this.guest = false; showroom.setCar(save.look()); }
    if (!focus && sc) this.root.querySelector('.scroll').scrollTop = sc;
    const el = (!focus && key && this.root.querySelector(key)) || this.root.querySelector('[data-first]') || this.root.querySelector('button'); if (this.app.input.source !== 'touch') el?.focus({ preventScroll: !focus, focusVisible: this.app.input.source === 'pad' || undefined });
  }
  /** Puts somebody else's car on the turntable until the next screen. */
  show(look) { this.guest = true; this.app.showroom.setCar(look); }
  clear() { this.root.innerHTML = ''; this.view = null; }

  home() {
    this.duo = this.app.input.duo = false; this.app.showroom.pair(null); const two = this.pair.possible;
    this.html(`<section class="home"><h1 class="logo">Minicar<span>Mayhem</span></h1>
      ${two ? '<div class="row first"><button class="btn main" data-a="tracks" data-first>Race</button><button class="btn two" data-a="duo">2 players</button></div>' : '<button class="btn main" data-a="tracks" data-first>Race</button>'}<div class="row"><button class="btn day" data-a="daily">Daily race${save.daily.won === this.app.daily().key ? '' : '<i class="new"></i>'}</button><button class="btn" data-a="cups">Cups</button></div><div class="row"><button class="btn" data-a="garage">Garage</button><button class="btn" data-a="mine">My tracks</button></div><div class="row"><button class="btn" data-a="settings">Settings</button><button class="btn" data-a="controls">Controls</button></div></section>
      <div class="corner"><span class="chip">${save.coins}</span>${this.carry.corner()}</div>${this.carry.note()}`, 'home');
  }
  daily() {
    const d = this.app.daily(), th = THEMES[d.track.theme], o = OUTLINES[d.trackId], done = save.daily.won === d.key, run = save.streak(d.key), n = new Date(), left = Math.ceil((new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n) / 6e4), today = save.daily.key === d.key ? save.daily.place : null;
    this.html(`<section class="modal"><div class="box daily" style="--c:${th.night ? '#2a1f55' : th.deck}"><div class="map"><svg class="mm" viewBox="0 0 100 100"><path d="${o}" fill="none" stroke="#1b1430" stroke-width="6.500" stroke-linecap="round" stroke-linejoin="round"/><path d="${o}" fill="none" stroke="#fff4dc" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="tag">${d.track.name}</span></div>
      <div class="d"><h2>${d.name}</h2><p>${d.loaner ? `Everyone drives the ${chassis(d.loaner).name}, fully tuned.` : d.blurb}</p><p>${done ? `Done for today, best place ${today}${ord(today)}.` : `Finish in the top 3 for <b>${dailyBonus(run + 1)} extra coins</b>.${today ? ` So far ${today}${ord(today)}.` : ''}`}</p><div class="days">${[1, 2, 3, 4, 5, 6].map((k) => `<i class="${k <= run ? 'on' : ''}"></i>`).join('')}<span>${run ? `${run} day${run > 1 ? 's' : ''} in a row` : 'Come back daily for more'}</span></div>
      <div class="btns"><button class="btn main" data-a="today" data-first>${done ? 'Race again' : 'Race'}</button><button class="btn" data-a="home">Back</button></div><small>Next race in ${left >= 60 ? `${Math.floor(left / 60)} h ` : ''}${left % 60} min</small></div></div></section>`, 'daily');
  }
  cups() {
    const card = (c, i) => {
      const lock = !cupOpen(i, save.cups), on = save.cup?.id === c.id, won = save.cups[c.id]?.boss, o = OUTLINES[c.final], car = chassis(c.boss.car).name;
      return `<button class="tcard cup ${lock ? 'lock' : ''}" style="--c:${c.color}" data-a="${lock ? 'locked' : 'cup'}" data-v="${c.id}" ${lock ? 'data-quiet="1"' : ''} ${on || (!save.cup && !lock && !won) || i === 0 ? 'data-first' : ''} aria-label="${c.name}${lock ? ', locked' : ''}">${lock ? `<span class="pad">${LOCK}</span>` : ''}<div class="map"><span class="disp no">${i + 1}</span>${won ? '<span class="medal m1">✓</span>' : ''}<svg class="mm" viewBox="0 0 100 100"><path d="${o}" fill="none" stroke="#1b1430" stroke-width="6.500" stroke-linecap="round" stroke-linejoin="round"/><path d="${o}" fill="none" stroke="#fff4dc" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
        <div class="txt"><h3>${c.name}</h3><p>${lock ? `Beat ${CUPS[i - 1].boss.name} to open` : on ? (save.cup.over ? 'Not enough points this time' : save.cup.round < c.tracks.length ? `Race ${save.cup.round + 1} of ${c.tracks.length} is next` : `${c.boss.name} is waiting`) : won ? `You won the ${car}` : `Beat ${c.boss.name} and win the ${car}`}</p></div></button>`;
    };
    this.html(`<section class="tracks cups"><header class="head"><button class="btn" data-a="home">Back</button><h2>Pick a cup</h2><button class="btn" data-a="garage">Garage</button><span class="chip">${save.coins}</span></header><div class="rail">${CUPS.map(card).join('')}</div></section>`, 'cups');
    const f = [...this.root.querySelectorAll('[data-first]')].at(-1); f?.scrollIntoView({ inline: 'center', block: 'nearest' }); if (this.app.input.source !== 'touch') f?.focus({ preventScroll: true });
  }
  /** One cup: its races, the standings, and the boss with the car you can win. */
  cup(id = save.cup?.id) {
    const c = cupById(id); if (!c) return this.cups(); const st = save.cup?.id === id ? save.cup : null, k = st?.round ?? 0, n = c.tracks.length, duel = st && k >= n && !st.over, car = chassis(c.boss.car).name, name = (t) => TRACKS.find((q) => q.id === t).name; this.cupId = id; this.show({ ...defaultCar(c.boss.car) });
    const table = st && k ? cupTable(st) : [], mine = table.findIndex((q) => q.me) + 1, other = save.cup && !st ? cupById(save.cup.id) : null;
    const quote = duel ? c.boss.intro : st?.over ? c.boss.lose : `Finish in the top 3, then beat me. Win and the ${car} is yours.`;
    const rounds = [...c.tracks, c.final].map((t, i) => `<li class="${st && !st.over && i === k ? 'now' : ''}"><span>${i < n ? i + 1 : '★'}</span>${i < n ? name(t) : `${c.boss.name} on ${name(t)}`}<b>${st?.places[i] ? st.places[i] + ord(st.places[i]) : ''}</b></li>`).join('');
    const go = !st ? 'Start the cup' : st.over ? 'Start again' : duel ? `Race ${c.boss.name}` : `Race ${k + 1}: ${name(c.tracks[k])}`;
    this.html(`<section class="garage"><div class="stage"><button class="btn" data-a="cups">Back</button><blockquote class="quote"><b>${c.boss.name}</b>${quote}</blockquote><div class="name disp">${car}</div></div>
      <aside class="panel cupp"><h2 style="background:${c.color}">${c.name}</h2><div class="scroll"><ol class="rounds">${rounds}</ol>${table.length ? `<table>${table.map((q, i) => `<tr class="${q.me ? 'me' : ''}"><td>${i + 1}</td><td>${q.name}</td><td>${q.pts}</td></tr>`).join('')}</table>` : `<p>Four races, points for every place. Top 3 pays ${c.coins.join(', ')} coins${save.cups[id]?.paid ? ', less from the second time on' : ''}.</p>`}</div><div class="buy"><span><small>${st?.over ? `You came ${mine}${ord(mine)}. The top 3 meet the boss.` : other ? `This ends your ${other.name}.` : duel ? 'One on one. Try as often as you like.' : ''}</small></span><button class="btn go" data-a="cupgo" data-first>${go}</button></div></aside></section>`, 'cup');
  }
  won(id) {
    const c = cupById(id), car = chassis(c.boss.car), next = CUPS[CUPS.indexOf(c) + 1]; this.cupId = id; this.show(save.look(c.boss.car)); this.app.showroom.pop(); this.app.audio.play('win');
    this.html(`<section class="garage"><div class="stage"><blockquote class="quote"><b>${c.boss.name}</b>${c.boss.win}</blockquote><div class="name disp">${car.name}</div></div><aside class="panel cupp"><h2 style="background:${c.color}">${c.name} won!</h2><div class="scroll"><p>The ${car.name} is in your garage now.</p>${next ? `<p><b>${next.name}</b> is open. ${next.boss.name} is waiting.</p>` : '<p>That was the last boss. The whole house is yours.</p>'}</div><div class="buy"><button class="btn" data-a="cups">Cups</button><span></span><button class="btn go" data-a="drive" data-v="${car.id}" data-first>Drive it</button></div></aside></section>`, 'won');
  }
  cupResults(race, e, out, cup, names) {
    const duel = this.app.view.cfg.cup.duel, extra = `${out.earned} coins: ${out.prize} prize${out.bonus ? `, ${out.bonus} ${duel ? 'for the rematch' : `for ${out.standing}${ord(out.standing)} in the cup`}` : ''}${e.coins ? `, ${e.coins} on track` : ''}${out.medal ? `, ${out.medalCoins} for a ${out.medal.toLowerCase()} lap` : ''}`;
    const rows = duel ? '' : names.map((n, i) => `<tr class="${i === e.place - 1 ? 'me' : ''}"><td>${i + 1}</td><td>${n}</td><td>+${POINTS[i] ?? 0}</td></tr>`).join('');
    const text = duel ? (out.won ? `<b>You beat ${cup.boss.name}!</b>${out.car ? ` The ${chassis(out.car).name} is yours.` : ''}` : `<b>${cup.boss.name}:</b> ${cup.boss.lose}`) : `${out.points} points. You are ${out.standing}${ord(out.standing)} in the ${cup.name}.`;
    const btns = duel && !out.won ? '<button class="btn" data-a="restart" data-first style="background:var(--yellow)">Rematch</button><button class="btn" data-a="quit">Leave</button>' : `<button class="btn" data-a="quit" data-first style="background:var(--yellow)">${duel ? 'Collect the car' : 'Standings'}</button>`;
    this.html(`<section class="modal" style="background:none;place-items:end center;padding-bottom:max(16px,4dvh)"><div class="box res"><div class="l"><div class="disp big">${duel ? (out.won ? 'Won!' : 'Lost') : `${e.place}<sup style="font-size:.4em">${ord(e.place)}</sup>`}</div><div>${text}<br>Best lap ${fmt(e.best)}${out.record ? ', new record!' : ''}<br>${extra}</div><div class="btns">${btns}</div></div>${rows ? `<table>${rows}</table>` : ''}</div></section>`, 'results');
  }
  /** The lap medal of a track, and the time that wins the next one. */
  lapMedal(id) { const n = save.medal(id), next = MEDALS[n]; return { n, disc: n ? `<i class="lm" style="--m:${MEDALS[n - 1][3]}" title="${MEDALS[n - 1][0]} lap"></i>` : '', next: next ? `${next[0]} at ${fmt(medalTimes(save.ref(id))[n])}` : 'All medals won' }; }
  tracks() {
    if (this.group === 'own') { if (this.duo && this.builder.ready().length) return this.ownTracks(); this.group = null; } const list = this.group ??= groupOf(save.last) ?? TRACKS, fun = list === STUNTS, open = save.open(list), { duo } = this, trial = !duo && this.mode === 'trial', here = list.some((t) => t.id === save.last) ? save.last : list[open - 1].id;
    const card = (t, i) => {
      const lock = i >= open, th = THEMES[t.theme], o = OUTLINES[t.id], m = trial ? 0 : save.podiums[t.id], lm = this.lapMedal(t.id);
      return `<button class="tcard ${lock ? 'lock' : ''}" style="--c:${th.night ? '#2a1f55' : th.deck}" data-a="${lock ? 'locked' : 'race'}" data-v="${t.id}" ${lock ? 'data-quiet="1"' : ''} ${t.id === here ? 'data-first' : ''} aria-label="${t.name}${lock ? ', locked' : ''}">
        ${lock ? `<span class="pad">${LOCK}</span>` : ''}<div class="map"><span class="disp no">${i + 1}</span>${m ? `<span class="medal m${m}">${m}</span>` : ''}<svg class="mm" viewBox="0 0 100 100"><path d="${o}" fill="none" stroke="#1b1430" stroke-width="6.500" stroke-linecap="round" stroke-linejoin="round"/><path d="${o}" fill="none" stroke="#fff4dc" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
        <div class="txt"><h3>${t.name}</h3><p>${lock ? `Finish top 3 on ${i > open ? `${i - open + 1} new` : 'a new'} ${fun ? 'stunt ' : ''}track${i > open ? 's' : ''} to open` : trial ? lm.next : t.blurb}</p><div class="meta"><span class="pips" aria-label="Difficulty ${t.stars} of 5">${'●'.repeat(t.stars)}<i>${'●'.repeat(5 - t.stars)}</i></span><span>${lm.disc}${save.best[t.id] ? 'Best ' + fmt(save.best[t.id]) : `${th.label}, ${t.laps} laps`}</span></div></div></button>`;
    };
    this.html(`<section class="tracks ${trial ? 'trial' : ''}"><header class="head two"><button class="btn" data-a="${duo ? 'duo' : 'home'}">Back</button><h2>${trial ? 'Beat the clock' : 'Pick a track'}</h2>${this.groups(fun ? 'fun' : 'all')}${duo ? '<span class="tag">2 players</span>' : `<div class="seg" role="tablist">${[['race', 'Race'], ['trial', 'Time trial']].map(([k, n]) => `<button role="tab" aria-selected="${k === this.mode}" data-a="mode" data-v="${k}">${n}</button>`).join('')}</div>`}<span class="tag">${open} of ${list.length} open</span>${duo ? '' : '<button class="btn" data-a="garage">Garage</button>'}<span class="chip">${save.coins}</span></header><div class="rail">${list.map(card).join('')}</div></section>`, 'tracks');
    this._rail();
  }
  /** Your own tracks as a list to race on with two; the builder has its own shelf. */
  ownTracks() {
    const card = ({ t, d }) => `<button class="tcard" style="--c:${THEMES[t.theme].night ? '#2a1f55' : THEMES[t.theme].deck}" data-a="race" data-v="${t.id}" ${t.id === save.last ? 'data-first' : ''}><div class="map"><svg class="mm" viewBox="0 0 100 100"><path d="${d}" fill="none" stroke="#1b1430" stroke-width="6.500" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff4dc" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div><div class="txt"><h3>${t.name}</h3><div class="meta"><span>${THEMES[t.theme].label}, ${t.laps} lap${t.laps > 1 ? 's' : ''}</span></div></div></button>`;
    this.html(`<section class="tracks"><header class="head two"><button class="btn" data-a="duo">Back</button><h2>Pick a track</h2>${this.groups('own')}<span class="tag">2 players</span><span class="chip">${save.coins}</span></header><div class="rail">${this.builder.ready().map(card).join('')}</div></section>`, 'tracks'); this._rail();
  }
  groups(on) { const own = this.duo && this.builder.ready().length; return `<div class="seg" role="tablist">${[['all', 'Circuits'], ['fun', 'Stunts'], ...(own ? [['own', 'My tracks']] : [])].map(([k, n]) => `<button role="tab" aria-selected="${k === on}" data-a="group" data-v="${k}">${n}${k === 'fun' && k !== on && !STUNTS.some((t) => save.best[t.id]) ? '<i class="new"></i>' : ''}</button>`).join('')}</div>`; }
  _rail() {
    this.root.querySelector('[data-first]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    const rail = this.root.querySelector('.rail'); rail.addEventListener('wheel', (e) => { rail.scrollLeft += e.deltaY + e.deltaX; }, { passive: true });
  }
  garage(focus = true) {
    // `trial` is something shown on the car but not bought yet: { car } or { slot, id }
    const T = this.trial, look = this.trialLook(), c = chassis(look.chassis), lv = save.lv();
    const sws = (key, list, none) => `<div class="sws">${none ? `<button class="sw none ${look[key] ? '' : 'on'}" data-a="look" data-v="${key}:" aria-label="None"></button>` : ''}${list.map(([n, h]) => `<button class="sw ${look[key] === h ? 'on' : ''}" style="background:${h}" data-a="look" data-v="${key}:${h}" aria-label="${n}" title="${n}"></button>`).join('')}</div>`;
    const opts = (key) => `<div class="opts">${SLOTS[key].map(([id, n, p]) => { const own = save.has(key, id), on = look[key] === id; return `<button class="opt ${on ? (own ? 'on' : 'try') : ''}" data-a="${own ? 'look' : 'try'}" data-v="${key}:${id}">${n}${own ? '' : `<em class="coin">${p}</em>`}</button>`; }).join('')}</div>`;
    const sec = (l, h) => `<div><div class="lab">${l}</div>${h}</div>`, rng = (l, k, v, a, b, s) => sec(l, `<input type="range" min="${a}" max="${b}" step="${s}" value="${v}" data-range="${k}" aria-label="${l}">`);
    const body = {
      car: () => [...CHASSIS].sort((p, q) => save.owned.includes(q.id) - save.owned.includes(p.id) || (p.price || 1e6) - (q.price || 1e6)).map((q) => { const own = save.owned.includes(q.id), st = UPGRADES.map((u) => [u.info.split(' ')[0] === 'Top' ? 'Speed' : u.stat === 'accel' ? 'Pickup' : u.stat === 'grip' ? 'Grip' : 'Boost', Math.min(1, q.stats[u.stat] + (lv[u.id] ?? 0) * STEP)]); return `<button class="crow ${q.id === c.id ? (own ? 'on' : 'try') : ''}" data-a="${own ? 'pick' : 'trycar'}" data-v="${q.id}"><span><h3>${q.name}</h3><small>${q.kind}</small></span>${own ? '' : `${q.prize ? '<span class="tag">Cup prize</span>' : `<span class="chip">${q.price}</span>`}`}<span class="bars">${st.map(([n, v]) => `<span style="--v:${v.toFixed(2)}">${n}</span>`).join('')}</span></button>`; }).join(''),
      paint: () => sec('Body', sws('paint', PAINTS)) + sec('Finish', opts('finish')) + sec('Decal', opts('decal')) + sec('Second colour', sws('accent', PAINTS)) + sec('Race number', `<div class="num"><button class="opt" data-a="num" data-v="-1" aria-label="Lower">−</button><span class="disp">${look.number || 'Off'}</span><button class="opt" data-a="num" data-v="1" aria-label="Higher">+</button></div>`),
      body: () => sec('Engine', opts('engine')) + sec('Spoiler', opts('spoiler')) + sec('Exhaust', opts('exhaust')) + sec('Front bumper', opts('front')) + sec('Topper', opts('topper')),
      wheels: () => sec('Wheels', opts('wheels')) + sec('Rim colour', sws('rim', PAINTS)) + rng('Wheel size', 'size', look.size, 0, 1, 0.05) + rng('Ride height', 'ride', look.ride, 0, 1, 0.05) + sec('Underglow', sws('glow', PAINTS.filter(([n]) => !['Coal', 'Navy', 'Silver', 'Cream', 'Forest'].includes(n)), true)),
      tune: () => UPGRADES.map((u) => { const n = lv[u.id] ?? 0, cost = UPGRADE_COST[n]; return `<button class="crow" data-a="up" data-v="${u.id}" ${n >= MAX_LEVEL ? 'disabled' : ''}><span><h3>${u.name}</h3><small>${u.info}${n ? `, level ${n}` : ''}</small></span>${n >= MAX_LEVEL ? '<span>Maxed</span>' : `<span class="chip">${cost}</span>`}<span class="lv">${UPGRADE_COST.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span></button>`; }).join('') + '<p style="margin:0">Upgrades fit every car you own, and rivals tune their cars as well. Coins come from pickups, clean drifts and good finishes.</p>',
    }[this.tab]();
    const price = T && (T.car ? chassis(T.car).price : partPrice(T.slot, T.id)), name = T && (T.car ? chassis(T.car).name : SLOTS[T.slot].find((p) => p[0] === T.id)[1]), gap = price - save.coins;
    const boss = T?.car && CUPS.find((q) => q.boss.car === T.car);
    const bar = boss ? `<div class="buy"><span><b>${name}</b><small>Beat ${boss.boss.name} in the ${boss.name}</small></span><button class="btn" data-a="untry">Cancel</button><button class="btn go" data-a="cups">Cups</button></div>` : T ? `<div class="buy"><span><b>${name}</b>${gap > 0 ? `<small>${gap} coins short</small>` : '<small>Trying it on</small>'}</span><button class="btn" data-a="untry">Cancel</button><button class="btn go" data-a="buy" ${gap > 0 ? 'aria-disabled="true"' : ''}>Buy<span class="chip">${price}</span></button></div>` : '';
    this.html(`<section class="garage"><div class="stage"><div style="display:flex;gap:12px;align-items:center"><button class="btn" data-a="${this.from === 'tracks' ? 'tracks' : 'home'}">Back</button><span class="chip">${save.coins}</span></div><div class="name disp">${c.name}</div></div>
      <aside class="panel"><div class="tabs" role="tablist">${[['car', 'Cars'], ['paint', 'Paint'], ['body', 'Parts'], ['wheels', 'Wheels'], ['tune', 'Tuning']].map(([k, n]) => `<button role="tab" aria-selected="${k === this.tab}" data-a="tab" data-v="${k}" ${k === this.tab ? 'data-first' : ''}>${n}</button>`).join('')}</div><div class="scroll">${body}</div>${bar}</aside></section>`, 'garage', focus);
  }
  /** Another garage came in: forget what was picked in the old one. */
  fresh() { this.trial = null; this.group = null; this.mode = 'race'; this.app.showroom.setCar(save.look()); }
  trialLook() { const T = this.trial; return !T ? save.look() : T.car ? { ...defaultCar(T.car), ...save.cars[T.car], chassis: T.car } : { ...save.look(), [T.slot]: T.id }; }
  /** Puts the current look (or trial) on the turntable and redraws the panel. */
  dress(sound = 'clunk') { const { app } = this; app.showroom.setCar(this.trialLook()); app.showroom.pop(); app.audio.play(sound); this.garage(false); }
  untry() { if (this.trial) { this.trial = null; this.app.showroom.setCar(save.look()); } }
  /** A row of choices for one setting. */
  opt(k, list) { return `<div class="opts">${list.map(([v, n]) => `<button class="opt ${String(save.settings[k]) === String(v) ? 'on' : ''}" data-a="set" data-v="${k}:${v}">${n}</button>`).join('')}</div>`; }
  settings(from = 'home') {
    const s = save.settings, opt = this.opt; this.back = from; const yn = [['true', 'On'], ['false', 'Off']];
    this.html(`<section class="modal"><div class="box"><h2>Settings</h2><div class="set"><span>Graphics</span>${opt('quality', [['auto', 'Auto'], ['low', 'Fast'], ['medium', 'Balanced'], ['high', 'Best']])}<span>Music</span><input type="range" min="0" max="1" step=".05" value="${s.music}" data-range="music" aria-label="Music"><span>Sound effects</span><input type="range" min="0" max="1" step=".05" value="${s.sfx}" data-range="sfx" aria-label="Sound effects"><span>Touch steering</span>${opt('steer', STEER)}<span>Touch auto-throttle</span>${opt('autoGas', yn)}<span>Tilt to steer</span>${opt('tilt', yn)}${from === 'home' ? this.carry.row() : ''}</div><small>Running on ${this.app.engine.backend}</small><button class="btn main" data-a="back" data-first>Done</button></div></section>`, 'settings', false);
  }
  controls() {
    this.back = 'home'; const r = (a, k, g, t) => `<tr><td>${a}</td><td>${k}</td><td>${g}</td><td>${t}</td></tr>`;
    this.html(`<section class="modal"><div class="box"><h2>Controls</h2><div class="res" style="display:block"><table style="background:none"><tr class="me"><td></td><td>Keyboard</td><td>Gamepad</td><td>Touch</td></tr>${r('Steer', 'Arrows or WASD', 'Left stick', save.settings.steer === 'buttons' ? 'Arrow buttons' : 'Slide left thumb')}${r('Throttle', 'Up or W', 'RT or A', 'Automatic')}${r('Brake', 'Down or S', 'LT', 'Brake')}${r('Drift, roll in the air', 'Space', 'X or RB', 'Drift')}${r('Boost', 'Shift', 'B or LB', 'Boost')}${r('Camera, reset car', 'C, R', 'Y, Select', '')}${r('Pause', 'Esc', 'Start', 'II')}</table></div><p style="margin:0">Drifts, air time, rolls and coins fill the boost bar. Clean drifts pay coins, and so do chains of drifts, rolls and near misses. Boost on GO for a perfect start.</p><button class="btn main" data-a="back" data-first>Done</button></div></section>`, 'controls');
  }
  pause(focus = true) { this.html(`<section class="modal"><div class="box"><h2>Paused</h2><button class="btn main" data-a="resume" data-first>Resume</button><button class="btn" data-a="restart">Restart race</button>${isTouch && !this.app.view.duo ? `<div class="optrow"><span>Steering</span>${this.opt('steer', STEER)}</div>` : ''}<button class="btn" data-a="pset">Settings</button><button class="btn" data-a="quit">Leave race</button></div></section>`, 'pause', focus); }
  trialResults(race, e, out) {
    const id = race.def.id, lm = this.lapMedal(id), laps = e.laps.map((t, i) => `<tr class="${t === e.best ? 'me' : ''}"><td>Lap ${i + 1}</td><td>${fmt(t)}</td></tr>`).join('');
    this.html(`<section class="modal" style="background:none;place-items:end center;padding-bottom:max(16px,4dvh)"><div class="box res"><div class="l"><div class="disp big">${fmt(e.best)}</div><div>${out.record ? 'New best lap!' : `Your best is ${fmt(save.best[id])}`}${out.medal ? `<br><b>${out.medal} medal${out.medalCoins ? `, ${out.medalCoins} coins` : '!'}</b>` : ''}<br>${lm.disc}${lm.next}</div><div class="btns"><button class="btn" data-a="restart" data-first style="background:var(--yellow)">Go again</button><button class="btn" data-a="quit">${race.def.own ? 'Builder' : 'Tracks'}</button></div></div><table>${laps}</table></div></section>`, 'results');
  }
  results(race, me, out) {
    const e = race.entrants[me], list = groupOf(race.def.id) ?? TRACKS, i = list.findIndex((t) => t.id === race.def.id), next = list[i + 1], day = this.app.view.cfg.day, own = race.def.own, can = !day && !own && next && i + 1 < save.open(list);
    const want = CHASSIS.filter((q) => !q.prize && !save.owned.includes(q.id)).sort((p, q) => p.price - q.price)[0], goal = !want ? '' : want.price <= save.coins ? `<br><b>You can buy the ${want.name} now.</b>` : `<br>${want.price - save.coins} more for the ${want.name}`;
    const rows = race.order.map((q) => `<tr class="${q.slot === me ? 'me' : ''}"><td>${q.place}</td><td>${q.name}</td><td>${q.finish !== null ? fmt(q.finish) : 'racing'}</td></tr>`).join('');
    this.html(`<section class="modal" style="background:none;place-items:end center;padding-bottom:max(16px,4dvh)"><div class="box res"><div class="l"><div class="disp big">${e.place}<sup style="font-size:.4em">${ord(e.place)}</sup></div><div>Best lap ${fmt(e.best)}${out.record ? ', new record!' : ''}<br>${out.earned} coins: ${out.prize} prize${out.bonus ? `, ${out.bonus} ${day ? `for day ${out.streak} in a row` : 'first win'}` : ''}${e.coins ? `, ${e.coins} on track` : ''}${out.medal ? `, ${out.medalCoins} for a ${out.medal.toLowerCase()} lap` : ''}${e.stats.combo > 2 ? `<br>Longest chain ×${e.stats.combo}` : ''}${goal}</div>${out.opened ? `<div class="open"><b>New track open:</b> ${out.opened.name}</div>` : e.place > 3 && !own ? `<div>Finish in the top 3 ${day ? 'for the daily bonus' : 'to open the next track'}.</div>` : ''}<div class="btns">${can && e.place <= 3 ? `<button class="btn" data-a="race" data-v="${next.id}" data-first style="background:var(--yellow)">Next track</button><button class="btn" data-a="restart">Race again</button>` : '<button class="btn" data-a="restart" data-first style="background:var(--yellow)">Race again</button>'}<button class="btn" data-a="quit">${day ? 'Done' : own ? 'Builder' : 'Tracks'}</button></div></div><table>${rows}</table></div></section>`, 'results');
  }

  act(a, v, el) {
    const { app } = this, look = (p) => { this.trial = null; save.setLook(p); this.dress(); };
    if (['home', 'tracks', 'tab', 'race', 'cups', 'mine'].includes(a)) this.untry();
    if (this.builder.act(a, v, el) || this.carry.act(a, v, el) || this.wipe.act(a, v, el) || this.pair.act(a, v)) return;
    const F = {
      home: () => this.home(), daily: () => this.daily(), cups: () => this.cups(), cup: () => this.cup(v), cupgo: () => { if (save.cup?.id !== this.cupId || save.cup.over) save.startCup(this.cupId); app.race(cupField(cupById(this.cupId), save.cup.round).trackId, 'cup'); }, drive: () => { save.current = v; save.write(); this.from = 'home'; this.tab = 'car'; this.garage(); }, today: () => app.race(app.daily().trackId, 'daily'), tracks: () => this.tracks(), garage: () => { this.from = this.view; this.garage(); }, settings: () => this.settings('home'), pset: () => this.settings('pause'), controls: () => this.controls(), back: () => this[this.back](),
      tab: () => { this.tab = v; this.garage(false); this.root.querySelector('.scroll').scrollTop = 0; }, race: () => app.race(v, this.duo ? 'duo' : this.mode), group: () => { this.group = { fun: STUNTS, own: 'own' }[v] ?? TRACKS; this.tracks(); this.root.querySelector(`[data-a=group][data-v=${v}]`).focus({ preventScroll: true }); }, mode: () => { this.mode = v; this.tracks(); this.root.querySelector(`[data-a=mode][data-v=${v}]`).focus({ preventScroll: true }); }, locked: () => { app.audio.play('deny'); el.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 90, iterations: 3 }); },
      look: () => { const i = v.indexOf(':'); look({ [v.slice(0, i)]: v.slice(i + 1) }); }, num: () => look({ number: (save.look().number + +v + 100) % 100 }), pick: () => { save.current = v; look({}); },
      try: () => { const [slot, id] = v.split(':'); this.trial = { slot, id }; this.dress(); }, trycar: () => { this.trial = { car: v }; this.dress(); }, untry: () => { this.untry(); this.garage(false); },
      buy: () => { const T = this.trial; if (!(T.car ? save.buyCar(T.car) : save.buyPart(T.slot, T.id))) return this.poor(el); this.trial = null; if (T.slot) save.setLook({ [T.slot]: T.id }); this.dress('cash'); app.audio.play('trickDone'); },
      up: () => { if (!save.upgrade(v)) return this.poor(el, UPGRADE_COST[save.lv()[v] ?? 0]); app.audio.play('trickDone'); app.showroom.pop(); this.garage(false); },
      set: () => { const [k, x] = v.split(':'); save.settings[k] = x === 'true' ? true : x === 'false' ? false : x; save.write(); if (k === 'quality') app.engine.setQuality(x); if (k === 'tilt' && x === 'true') app.input.enableTilt(); if (k === 'steer') app.input.steerWith(x); this.view === 'pause' ? this.pause(false) : this.settings(this.back); },
      resume: () => app.pause(false), restart: () => app.race(app.view.race.def.id, app.view.cfg.mode), quit: () => app.quit(),
    }; F[a]?.();
  }
  /** Not enough coins: shake, and show how many are missing for a moment. */
  poor(el, cost) { this.app.audio.play('deny'); el.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 90, iterations: 3 }); const c = cost && el.querySelector('.chip'); if (!c) return; c.textContent = `${cost - save.coins} short`; setTimeout(() => { if (c.isConnected) c.textContent = cost; }, 1200); }
  range(k, v) { if (k === 'music' || k === 'sfx') { save.settings[k] = v; save.write(); this.app.audio.volumes(); } else { save.setLook({ [k]: v }); this.app.showroom.setCar(this.trialLook()); } }

  /** Directional focus for keys and gamepads. Returns true when handled. */
  nav(d) {
    if (!this.view) return false; const cur = document.activeElement, all = [...this.root.querySelectorAll('button:not([disabled]),input')].filter((e) => e.offsetParent !== null);
    if (d === 'ok') { if (cur?.tagName === 'BUTTON' && this.root.contains(cur)) { if (this.app.input.source === 'pad') cur.click(); return this.app.input.source === 'pad'; } all[0]?.focus(); return true; }
    if (d === 'back') { const b = { tracks: this.duo ? 'duo' : 'home', duo: 'home', daily: 'home', mine: 'home', build: 'mine', code: 'mine', files: 'mine', cups: 'home', cup: 'cups', won: 'cups', garage: this.from === 'tracks' ? 'tracks' : 'home', settings: 'back', controls: 'back', install: 'carryback', progress: 'carryback', reset: 'resetno', pause: 'resume', results: 'quit' }[this.view]; if (b) { this.app.audio.play('nav'); this.act(b); } return !!b; }
    if (!this.root.contains(cur) || cur === document.body) { (this.root.querySelector('[data-first]') ?? all[0])?.focus(); return true; }
    if (cur.type === 'range' && (d === 'left' || d === 'right')) { cur.value = +cur.value + (d === 'right' ? 1 : -1) * +cur.step * 2; cur.dispatchEvent(new Event('input', { bubbles: true })); return true; }
    const a = cur.getBoundingClientRect(), ax = (a.left + a.right) / 2, ay = (a.top + a.bottom) / 2, h = d === 'left' || d === 'right', sg = d === 'right' || d === 'down' ? 1 : -1; let best = null, bs = 1e9;
    for (const e of all) { if (e === cur) continue; const r = e.getBoundingClientRect(), dx = (r.left + r.right) / 2 - ax, dy = (r.top + r.bottom) / 2 - ay, m = (h ? dx : dy) * sg, o = h ? Math.max(0, Math.abs(dy) - (r.height + a.height) / 2 + 4) : Math.max(0, Math.abs(dx) - (r.width + a.width) / 2 + 4); if (m < 4) continue; const s = m + o * 4; if (s < bs) { bs = s; best = e; } }
    if (best) { best.focus({ focusVisible: true }); best.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); } return true;
  }
}
