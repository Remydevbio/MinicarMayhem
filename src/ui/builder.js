import { save } from '../save.js';
import { THEMES } from '../data/themes.js';
import { MAX_LAPS, MAX_OWN, NAME_MAX, WORLDS, cleanName, decode, decodeAll, encode, randomName, shelfFile } from '../data/own.js';
import { MAX_PIECES, PIECES, assemble, piece, repair, surprise } from '../sim/kit.js';
import { outline } from './hud.js';
import { copyText, saveText } from './files.js';

const svg = (d, flip) => `<svg viewBox="0 0 24 24" class="ic" ${flip ? 'style="transform:scaleX(-1)"' : ''} aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  S: 'M9 21V3M15 21V3', T: 'M6 21v-7a8 8 0 0 1 8-8h6M12 21v-6a3 3 0 0 1 3-3h5', H: 'M4 20c9 2 17-1 17-7S13 4 9 7s-2 9 4 9 6-6 2-7', O: 'M2 20h9c6 0 9-3 9-8a7.500 7.500 0 0 0-15 0c0 5 3 8 9 8h8', C: 'M3 7c6 0 6 10 12 10 4 0 6-3 6-5M3 17c6 0 6-10 12-10 4 0 6 3 6 5', J: 'M2 19h4l4-7M22 19h-4l-3-5M10.500 8.500c1.500-2 3.500-2 5 1',
  B: 'M2 18c4 0 3-10 6.500-10S11 18 12 18s1-10 4.500-10S19 18 22 18', Z: 'M7 21c0-6 10-5 10-10S7 8 7 3', P: 'M5 13l7-7 7 7M5 20l7-7 7 7',
  R: 'M2.500 12h5M16.500 12h5M12 5a7 7 0 1 1-6.300 4M5 4.500V9h4.500', U: 'M2 5h20M7 5v4a3 3 0 0 0 3 3h4a3 3 0 0 0 3-3V5M8 20l4-4 4 4', I: 'M3 20h9.500a7.500 7.500 0 0 0 0-15H5M9 1.500L5 5l4 3.500', V: 'M2 5h6c3 0 3 2 3 5v4c0 3 0 5 3 5h8', F: 'M12 2.500c1 4.500 6.500 6 6.500 11.500a6.500 6.500 0 0 1-13 0c0-3 2-4 2-7 2 1 3 2 3 4 1.500-2 2-5 1.500-8.500',
  M: 'M2 12h4M6 8v8M6 9c0-3 3-4.500 7-4.500 5 0 8 3 8 7.500s-3 7-7 7H9c-2 0-3-1-3-3M11 11.500h3c2 0 3 1 3 2.500', N: 'M3 20v-7a9 9 0 0 1 18 0v7M8 20v-6.500a4 4 0 0 1 8 0V20', K: 'M9.500 21V3M14.500 21V3M2 12h4M22 12h-4', W: 'M3 7l18 9M12 11.500V20M7 20h10',
};
/** The palette. Left and right turns are the same piece, but nobody should have to look for them. */
const BOX = [['S', 'Straight'], ['T', 'Left', { 0: 0 }], ['T', 'Right', { 0: 1 }], ['H', 'Spiral'], ['O', 'Loop'], ['C', 'Corkscrew'], ['J', 'Jump'], ['B', 'Hills'], ['Z', 'Chicane'], ['P', 'Boost'], ['R', 'Barrel roll'], ['U', 'Upside down'], ['I', 'Half loop'], ['V', 'Cliff'], ['F', 'Fire jump'], ['M', 'Gloves'], ['N', 'Tunnel'], ['K', 'Plank'], ['W', 'Wobble']];
/** Which of them are on which tab. */
const TABS = { kit: [0, 1, 2, 3, 7, 8, 16, 17, 18, 9], fun: [4, 5, 10, 11, 12, 6, 14, 13, 15] };
const flips = ([k, v]) => (k === 'T' || k === 'H' || k === 'Z') && v === 0, icon = (p) => svg(ICON[p[0]], flips(p)), label = (p) => (p[0] === 'T' ? `${PIECES.T.opts[0].of[p[1]]} turn` : PIECES[p[0]].name);
const plan = (d) => `<svg class="mm" viewBox="0 0 100 100"><path d="${d}" fill="none" stroke="#1b1430" stroke-width="6.500" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff4dc" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const some = (n) => `${n} track${n === 1 ? '' : 's'}`;
const PROBLEM = { clash: 'The road runs into itself.', back: 'The way back is blocked.', long: 'Too long to get back.', high: 'Too far up or down to get back.' };

/** The screens for home-made tracks: the shelf, the builder and the box for a friend's code. */
export class Builder {
  constructor(menus) { this.m = menus; this.outlines = new Map(); }
  get app() { return this.m.app; }

  shelf() {
    const card = (t) => {
      const th = THEMES[t.theme], o = this.outlines.get(JSON.stringify(t.pieces)) ?? { d: '', ok: true, wait: true }, lm = o.ok && t.ref ? this.m.lapMedal(t.id) : null;
      return `<button class="tcard" style="--c:${th.night ? '#2a1f55' : th.deck}" data-a="build" data-v="${t.id}" ${o.wait ? 'data-wait' : ''} ${t.id === this.id ? 'data-first' : ''}><div class="map">${plan(o.d)}</div><div class="txt"><h3>${t.name}</h3><div class="meta"><span>${o.ok ? `${th.label}, ${t.laps} lap${t.laps > 1 ? 's' : ''}` : 'Needs fixing'}</span>${lm ? `<span>${lm.disc}</span>` : ''}</div></div></button>`;
    };
    const full = save.own.length >= MAX_OWN, tool = (a, d, name, text, no = full) => `<button class="tcard tool ${no ? 'lock' : ''}" style="--c:#ffc914" data-a="${no ? 'locked' : a}" ${no ? 'data-quiet="1"' : ''}><div class="map">${svg(d)}</div><div class="txt"><h3>${name}</h3><p>${no ? 'The shelf is full. Delete a track first.' : text}</p></div></button>`;
    this.m.html(`<section class="tracks cups"><header class="head"><button class="btn" data-a="home">Back</button><h2>My tracks</h2><button class="btn" data-a="garage">Garage</button><span class="chip">${save.coins}</span></header><div class="rail">${tool('build', 'M12 4v16M4 12h16', 'New track', 'Snap it together piece by piece')}${save.own.map(card).reverse().join('')}${tool('lucky', 'M4 8c5 0 9 8 16 8M4 16c5 0 9-8 16-8M17 5l3 3-3 3M17 13l3 3-3 3', 'Surprise me', 'A random track that fits')}${tool('code', 'M9 7l-6 5 6 5M15 7l6 5-6 5', 'Enter a code', 'Race a track a friend made')}${tool('files', 'M4 14v6h16v-6M8 11V3M5 6l3-3 3 3M16 3v8M13 8l3 3 3-3', 'Save or load', 'All your tracks in one file', false)}</div></section>`, 'mine');
    const f = this.m.root.querySelector('[data-first]'); f?.scrollIntoView({ inline: 'center', block: 'nearest' }); this._draw1();
  }
  /** The tracks that can be raced, with their maps: [{ t, d }], newest first. */
  ready() {
    return save.own.map((t) => { const k = JSON.stringify(t.pieces); let o = this.outlines.get(k); if (!o) { const a = assemble(t.pieces); this.outlines.set(k, o = { d: a.track ? outline(a.track).d : '', ok: a.ok }); } return o.ok ? { t, d: o.d } : null; }).filter(Boolean).reverse();
  }
  /** Works out the little maps one at a time, so a full shelf opens at once on a phone too. */
  _draw1() {
    const el = this.m.view === 'mine' && this.m.root.querySelector('[data-wait]'); if (!el) return;
    setTimeout(() => { if (!el.isConnected) return; const t = save.own.find((q) => q.id === el.dataset.v), a = assemble(t.pieces); this.outlines.set(JSON.stringify(t.pieces), { d: a.track ? outline(a.track).d : '', ok: a.ok }); const now = this.outlines.get(JSON.stringify(t.pieces)); el.querySelector('.map').innerHTML = plan(now.d); if (!now.ok) el.querySelector('.meta span').textContent = 'Needs fixing'; el.removeAttribute('data-wait'); this._draw1(); }, 0);
  }
  code(wrong = '') {
    this.m.html(`<section class="modal"><div class="box"><h2>Enter a code</h2><p style="margin:0">Paste the code of a track, or several at once. A code starts with MM1.</p><input class="field" data-field="code" placeholder="MM1/..." aria-label="Track code" autocomplete="off" autocapitalize="off" spellcheck="false" data-first><small class="warn" role="alert">${wrong}</small><div class="btns"><button class="btn" data-a="mine">Cancel</button><button class="btn go" data-a="codego">Build it</button></div></div></section>`, 'code');
    this.m.root.querySelector('[data-field]').focus();
  }
  /** The whole shelf in and out: as a file, or as text for places where files are awkward. */
  files(note = '', bad = false) {
    const n = save.own.length, no = n ? '' : 'disabled';
    this.m.html(`<section class="modal"><div class="box files"><h2>Save or load tracks</h2><p>${n ? `You have ${some(n)}. Keep a copy, or take them to another device.` : 'Your shelf is empty. Load a file to fill it.'}</p>
      <div class="two"><button class="btn go" data-a="fsave" ${no} ${n ? 'data-first' : ''}>Save to a file</button><button class="btn go" data-a="fload" ${n ? '' : 'data-first'}>Load a file</button></div>${n ? `<div class="namer"><input class="field code" readonly value="${save.own.map(encode).join(' ')}" aria-label="All track codes"><button class="btn" data-a="fcopy">Copy all codes</button></div>` : ''}
      <small>Lap times and ghosts stay on this device.</small><b class="note ${bad ? 'warn' : ''}" role="status">${note}</b><input type="file" accept=".txt,text/plain" hidden><div class="btns"><button class="btn" data-a="mine">Back</button></div></div></section>`, 'files', false);
    this.m.root.querySelector('[type=file]').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; let text = ''; try { text = await f.slice(0, 200000).text(); } catch { /* reported below as a file without tracks */ } if (this.m.view === 'files') this.unpack(text); };
  }
  /** Puts every track of a text on the shelf and says what happened. */
  unpack(text) {
    const { tracks, bad } = decodeAll(text), r = save.addOwn(tracks), l = []; if (r.added) l.push(`${some(r.added)} added.`); if (r.same) l.push(`${r.same} already here.`); if (r.left) l.push(`No room for ${r.left}: ${MAX_OWN} is the limit.`); if (bad) l.push(`${bad} damaged.`);
    this.app.audio.play(r.added ? 'trickDone' : 'deny'); this.files(l.join(' ') || 'No tracks in that file.', !r.added && !r.same || r.left > 0 || bad > 0);
  }
  /** Opens a stored track by id, a new one from `from` ({ name, theme, laps, pieces }), or an empty one. */
  open(id = null, from = null) {
    const t = save.own.find((q) => q.id === id); if (!t && this.full()) return this.shelf(); this.id = t?.id ?? null; const s = t ?? from ?? {};
    this.t = { name: s.name ?? randomName(), theme: s.theme ?? 'playroom', laps: s.laps ?? 3, pieces: (s.pieces ?? []).map((p) => [...p]) }; this.sel = this.t.pieces.length - 1; this.past = []; this.next = []; this.tab = 'kit'; this.sure = false; this.note = ''; this.app.showroom.table(true, (i) => this.tap(i)); if (from) this.store(); this.lay(); this.draw();
  }
  /** Opens a track that came as a code; the same one twice stays one track. */
  receive(got) { const c = encode(got), old = save.own.find((q) => encode(q) === c); old ? this.open(old.id) : this.open(null, got); this.tab = 'about'; if (this.m.view === 'build') this.draw(); }
  full() { if (save.own.length < MAX_OWN) return false; this.app.audio.play('deny'); return true; }
  store() { const n = save.keepOwn({ id: this.id, ...this.t }); if (n) this.id = n.id; }
  /** Works the road out again and shows it on the table. */
  lay() { const a = this.a = assemble(this.t.pieces); if (a.track) this.app.showroom.model.set(a.track, THEMES[this.t.theme], a.marks); this.paint(); return a; }
  paint() { if (this.a.track) this.app.showroom.model.paint(this.sel, this.a.bad); }
  /** One change to the pieces, which can be undone. A change that leaves nothing to draw is refused. */
  edit(pieces, sel, sound = 'clunk') {
    const was = [this.t.pieces, this.sel]; this.t.pieces = pieces; this.sel = Math.min(sel, pieces.length - 1); if (pieces.length > MAX_PIECES || !this.lay().track) { [this.t.pieces, this.sel] = was; this.lay(); this.note = 'That is as long as a track can get.'; this.app.audio.play('deny'); return this.draw(false); }
    this.past.push(was); if (this.past.length > 100) this.past.shift(); this.next = []; this.note = ''; this.store(); this.app.audio.play(this.a.ok ? sound : 'wall', 8); this.draw(false);
  }
  step(a, b) { if (!a.length) return this.app.audio.play('deny'); b.push([this.t.pieces, this.sel]); [this.t.pieces, this.sel] = a.pop(); this.note = ''; this.lay(); this.store(); this.draw(false); }
  tap(i) { if (this.m.view !== 'build') return; this.sel = Math.min(i, this.t.pieces.length - 1); this.pieces(); this.app.audio.play('nav'); this.paint(); this.draw(false); }

  /** Back to the pieces, on whichever of the two tabs was open last. */
  pieces() { if (this.tab === 'about') this.tab = this.last ?? 'kit'; }
  draw(focus = true) {
    const { t, a, sel } = this, p = t.pieces[sel], n = t.pieces.length, th = THEMES[t.theme], opt = (act, list, on) => `<div class="opts">${list.map(([v, name]) => `<button class="opt ${on === v ? 'on' : ''}" data-a="${act}" data-v="${v}" aria-pressed="${on === v}">${name}</button>`).join('')}</div>`, sec = (l, h) => `<div><div class="lab">${l}</div>${h}</div>`;
    const kit = () => `<div class="box10">${TABS[this.tab].map((i, at) => { const [k, name, set] = BOX[i]; return `<button class="pc" data-a="add" data-v="${i}" ${at === 0 ? 'data-first' : ''} ${n >= MAX_PIECES ? 'disabled' : ''}>${icon(piece(k, set))}<span>${name}</span></button>`; }).join('')}</div>${p ? `<div class="sel"><h3>${label(p)}</h3>${PIECES[p[0]].opts.map((o, i) => `<div class="optrow"><span>${o.name}</span>${opt('opt', o.of.map((x, v) => [`${i}:${v}`, x]), `${i}:${p[i + 1]}`)}</div>`).join('')}</div>` : `<p class="hint">${n ? 'Pick a piece to add it at the start.' : 'Tap a piece to snap it on. The pale road back to the start is built for you.'}</p>`}`;
    const about = () => sec('Name', `<div class="namer"><input class="field" data-field="name" maxlength="${NAME_MAX}" value="${t.name}" aria-label="Track name" autocomplete="off" spellcheck="false"><button class="btn" data-a="rename">Shuffle</button></div>`) + sec('World', opt('world', WORLDS.map((w) => [w, THEMES[w].label]), t.theme)) + sec('Laps', opt('laps', Array.from({ length: MAX_LAPS }, (_, i) => [String(i + 1), String(i + 1)]), String(t.laps)))
      + sec('Share', `<div class="namer"><input class="field code" readonly value="${encode(t)}" aria-label="Track code"><button class="btn" data-a="copy">Copy code</button></div>`) + `<div class="namer"><button class="btn" data-a="twin" ${this.id ? '' : 'disabled'}>Make a copy</button><button class="btn ${this.sure ? 'danger' : ''}" data-a="bin" ${this.id ? '' : 'disabled'}>${this.sure ? 'Really delete it?' : 'Delete track'}</button></div>`;
    const at = this.m.root.querySelector('.strip')?.scrollLeft ?? 0, secs = Math.round((a.track?.length ?? 0) / 76), state = this.note || (a.ok ? `About ${secs} s a lap` : PROBLEM[a.problem]);
    const foot = a.ok ? `<span><small>${state}</small></span><button class="btn" data-a="ownrace" data-v="trial">Time trial</button><button class="btn go" data-a="ownrace" data-v="race">Race</button>` : `<span><b>${state}</b><small>${a.bad.length ? 'The red pieces are in the way.' : 'Try another height or turn.'}</small></span><button class="btn go" data-a="fix">Fix it</button>`;
    this.m.html(`<section class="garage build"><div class="stage"><button class="btn" data-a="mine">Back</button></div><div class="bench"><div class="tools"><button class="btn" data-a="undo" ${this.past.length ? '' : 'disabled'}>Undo</button><button class="btn" data-a="redo" ${this.next.length ? '' : 'disabled'}>Redo</button><button class="btn" data-a="take" ${p ? '' : 'disabled'}>Remove</button></div><div class="strip" role="group" aria-label="Pieces"><button class="pc ${sel < 0 ? 'on' : ''}" data-a="sel" data-v="-1" aria-label="Start">Start</button>${t.pieces.map((q, i) => `<button class="pc ${i === sel ? 'on' : ''} ${a.bad.includes(i) ? 'bad' : ''}" data-a="sel" data-v="${i}" aria-label="${i + 1}: ${label(q)}">${icon(q)}</button>`).join('')}</div></div>
      <aside class="panel" style="--c:${th.night ? '#2a1f55' : th.deck}"><div class="tabs" role="tablist">${[['kit', 'Road'], ['fun', 'Stunts'], ['about', 'Track']].map(([k, name]) => `<button role="tab" aria-selected="${k === this.tab}" data-a="btab" data-v="${k}">${name}</button>`).join('')}</div><div class="scroll">${this.tab === 'about' ? about() : kit()}</div><div class="buy ${a.ok ? '' : 'trouble'}" role="status">${foot}</div></aside></section>`, 'build', focus); const st = this.m.root.querySelector('.strip'); st.scrollLeft = at; if (focus || this.seen !== sel) st.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); this.seen = sel;
  }

  field(k, v) { if (k === 'name') { this.t.name = cleanName(v) || 'My track'; this.store(); } }
  /** Every action of these screens. Returns false for those that belong to the menus. */
  act(a, v, el) {
    const { app } = this, { t } = this;
    const F = {
      mine: () => { this.leave(); this.shelf(); }, build: () => this.open(v), lucky: () => { if (this.full()) return; this.open(null, { theme: WORLDS[Math.floor(Math.random() * WORLDS.length)], pieces: surprise((Math.random() * 1e9) | 0) }); app.audio.play('trickDone'); },
      code: () => this.code(), codego: () => { const text = this.m.root.querySelector('[data-field=code]').value, got = decode(text); if (decodeAll(text).tracks.length > 1) return this.unpack(text); if (!got) { app.audio.play('deny'); return this.code('That code does not work. Check that all of it was copied.'); } this.receive(got); },
      files: () => this.files(), fload: () => this.m.root.querySelector('[type=file]').click(), fcopy: async () => { const f = this.m.root.querySelector('.code'), ok = await copyText(f.value, f); if (el.isConnected) el.textContent = ok ? 'Copied' : 'Press copy'; },
      fsave: async () => { el.disabled = true; const n = save.own.length, r = await saveText('minicar-tracks.txt', shelfFile(save.own)); if (this.m.view === 'files') this.files({ saved: `${some(n)} saved to minicar-tracks.txt.`, declined: 'Nothing was saved.', no: 'Files cannot be saved here. Copy all codes instead.' }[r], r === 'no'); },
      add: () => { const [k, , set] = BOX[v], at = this.sel + 1; this.edit([...t.pieces.slice(0, at), piece(k, set), ...t.pieces.slice(at)], at); }, sel: () => { this.sel = +v; this.pieces(); this.note = ''; this.paint(); this.draw(false); },
      opt: () => { const [i, x] = v.split(':').map(Number), l = t.pieces.map((p) => [...p]); if (l[this.sel][i + 1] === x) return; l[this.sel][i + 1] = x; this.edit(l, this.sel); }, take: () => { if (this.sel >= 0) this.edit(t.pieces.filter((_, i) => i !== this.sel), Math.max(this.sel - 1, t.pieces.length > 1 ? 0 : -1), 'pop'); },
      undo: () => this.step(this.past, this.next), redo: () => this.step(this.next, this.past), btab: () => { this.tab = v; if (v !== 'about') this.last = v; this.sure = false; this.draw(false); this.m.root.querySelector('.scroll').scrollTop = 0; },
      fix: () => { el.disabled = true; el.textContent = 'Fixing'; setTimeout(() => { const r = repair(t.pieces, { seed: (Math.random() * 1e9) | 0, ms: 1800 }); if (this.m.view !== 'build') return; if (r) this.edit(r.pieces, this.sel, 'trickDone'); else { this.note = 'No luck. Take a red piece out.'; app.audio.play('deny'); this.draw(false); } }, 60); },
      world: () => { t.theme = v; this.store(); this.lay(); this.draw(false); }, laps: () => { t.laps = +v; this.store(); this.draw(false); }, rename: () => { t.name = randomName(); this.store(); this.draw(false); },
      copy: async () => { const f = this.m.root.querySelector('.code'), ok = await copyText(f.value, f); if (el.isConnected) el.textContent = ok ? 'Copied' : 'Press copy'; },
      twin: () => { if (this.full()) return; this.open(null, { ...t, name: cleanName(`${t.name.slice(0, NAME_MAX - 2)} 2`) }); }, bin: () => { if (!this.sure) { this.sure = true; return this.draw(false); } save.dropOwn(this.id); this.id = null; this.leave(); this.shelf(); app.audio.play('pop'); },
      ownrace: () => { this.store(); app.race(this.id, v); },
    };
    if (!F[a]) { if (this.m.view === 'build' || this.m.view === 'mine') this.leave(); return false; } F[a](); return true;
  }
  leave() { this.app.showroom.table(false); }
  /** Keys that only make sense here. */
  key(e) { if (this.m.view !== 'build') return; const z = e.code === 'KeyZ' || e.key === 'z', c = e.ctrlKey || e.metaKey; if (c && z) { this.act(e.shiftKey ? 'redo' : 'undo'); e.preventDefault(); } else if (c && e.key === 'y') { this.act('redo'); e.preventDefault(); } else if (e.key === 'Delete' || e.key === 'Backspace') { this.act('take'); e.preventDefault(); } }
}
