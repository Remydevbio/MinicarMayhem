import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_OWN, NAME_MAX, WORLDS, cleanName, cleanOwn, decode, decodeAll, encode, randomName, shelfFile } from '../src/data/own.js';
import { PIECES, piece } from '../src/sim/kit.js';
import { TRACKS } from '../src/sim/tracks.js';
import { rng } from '../src/sim/rng.js';
import { prize } from '../src/data/garage.js';

const store = new Map(), load = async (data) => { store.clear(); if (data) store.set('minicar-mayhem-v1', JSON.stringify(data)); globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }; globalThis.matchMedia = () => ({ matches: false }); return new (await import('../src/save.js')).Save(); };
const mine = (more = {}) => ({ name: 'Loopy Sock', theme: 'beach', laps: 2, pieces: [piece('T'), piece('O'), piece('J')], ...more });

test('codes: there and back for any track', () => { const r = rng(4), K = Object.keys(PIECES); for (let i = 0; i < 200; i++) { const t = cleanOwn({ name: i % 3 ? randomName(r) : ['Zoé + 1/2', '東京 🚗', 'a  b', '%41'][i % 4], theme: WORLDS[i % WORLDS.length], laps: 1 + (i % 5), pieces: Array.from({ length: i % 33 }, () => { const k = K[Math.floor(r() * K.length)]; return [k, ...PIECES[k].opts.map((o) => Math.floor(r() * o.of.length))]; }) }), c = encode(t); assert.match(c, /^[\x21-\x7e]+$/); assert.deepEqual(decode(c), t); assert.deepEqual(decode(`try this one: ${c} , it is fun`), t); } });
test('codes: one wrong letter is noticed, rubbish is refused', () => {
  const c = encode(mine()); let missed = 0; for (let i = 4; i < c.length; i++) for (const x of '0T/a') { if (c[i] === x) continue; if (decode(c.slice(0, i) + x + c.slice(i + 1))) missed++; } assert.ok(missed <= 1, `${missed} mistakes went unnoticed`);
  for (const s of ['', null, undefined, 'hello', 'MM1/', 'MM1/03//x/00', 'MM2/03/P1/x/00', c.slice(0, -4), 'MM1/03/' + 'P1'.repeat(5000) + '/x/00']) assert.equal(decode(s), null);
});
test('a file with the whole shelf: there and back, with damage noticed', () => {
  const r = rng(9), K = Object.keys(PIECES), list = Array.from({ length: MAX_OWN }, (_, i) => cleanOwn({ name: i % 4 ? `${randomName(r).slice(0, 16)} ${i}` : `東京 ${i} 🚗`, theme: WORLDS[i % WORLDS.length], laps: 1 + (i % 5), pieces: Array.from({ length: 32 }, () => { const k = K[Math.floor(r() * K.length)]; return [k, ...PIECES[k].opts.map((o) => Math.floor(r() * o.of.length))]; }) })), f = shelfFile(list);
  assert.deepEqual(decodeAll(f), { tracks: list, bad: 0 }); for (const s of [f.replace(/\n/g, '\r\n'), f.replace(/\n/g, ''), list.map(encode).join(' '), f + f, `\ufeff${f}`]) assert.deepEqual(decodeAll(s), { tracks: list, bad: 0 }, 'other line ends, no line ends, doubles');
  const hurt = decodeAll(f.replace(encode(list[3]), encode(list[3]).slice(0, -5))); assert.equal(hurt.bad, 1); assert.equal(hurt.tracks.length, MAX_OWN - 1); for (const s of ['', null, undefined, 'hello', '\0\u0001PNG', 'x'.repeat(1e6)]) assert.deepEqual(decodeAll(s), { tracks: [], bad: 0 }); const t0 = performance.now(); decodeAll('MM1/'.repeat(5e5)); decodeAll('MM1/00/' + 'S1'.repeat(1e5)); assert.ok(performance.now() - t0 < 2000, 'a hostile file does not hang the game');
});
test('loading adds, never replaces, and stops when the shelf is full', async () => {
  const s = await load(), a = s.keepOwn(mine()); s.best[a.id] = 20; a.ref = 21; const twin = cleanOwn(mine()), fresh = (i) => cleanOwn(mine({ name: `Number ${i}` }));
  assert.deepEqual(s.addOwn([twin, fresh(1), fresh(1), fresh(2)]), { added: 2, same: 2, left: 0 }); assert.deepEqual(s.own.map((t) => t.id), ['own-1', 'own-2', 'own-3']); assert.equal(s.best['own-1'], 20); assert.equal(s.own[0].ref, 21); assert.deepEqual(JSON.parse(store.get('minicar-mayhem-v1')).own, s.own, 'stored at once');
  assert.deepEqual(s.addOwn(Array.from({ length: 50 }, (_, i) => fresh(i + 1))), { added: MAX_OWN - 3, same: 2, left: 50 - 2 - (MAX_OWN - 3) }); assert.equal(s.own.length, MAX_OWN); assert.equal(new Set(s.own.map((t) => t.id)).size, MAX_OWN); assert.deepEqual(s.addOwn([]), { added: 0, same: 0, left: 0 });
});
test('names can never carry markup', () => { assert.ok(!/[<>&"'`]/.test(cleanName('<b>&"\'`x'))); assert.equal(cleanName('  a \n\t b '), 'a b'); assert.equal([...cleanName('🚗'.repeat(60))].length, NAME_MAX); assert.equal(cleanOwn({ name: '<>' }).name, 'My track'); });

test('the shelf: keep, change, copy, delete', async () => {
  const s = await load(), a = s.keepOwn(mine()); assert.equal(a.id, 'own-1'); s.best[a.id] = 20; store.set('minicar-ghost-own-1', '{}'); a.ref = 21;
  s.keepOwn({ id: a.id, ...mine({ name: 'Other', theme: 'moon', laps: 5 }) }); assert.equal(s.best[a.id], 20, 'a new name or world keeps the times'); assert.equal(s.own.length, 1); assert.equal(s.own[0].name, 'Other');
  s.keepOwn({ id: a.id, ...mine({ pieces: [piece('O')] }) }); assert.equal(s.best[a.id], undefined, 'another road starts from scratch'); assert.equal(s.own[0].ref, null); assert.ok(!store.has('minicar-ghost-own-1'));
  const b = s.keepOwn(mine()); assert.equal(b.id, 'own-2'); s.dropOwn('own-1'); assert.deepEqual(s.own.map((t) => t.id), ['own-2']); assert.equal(s.keepOwn(mine()).id, 'own-3', 'numbers are not used twice');
  const t = await load(JSON.parse(store.get('minicar-mayhem-v1'))); assert.deepEqual(t.own, s.own); while (t.own.length < MAX_OWN) t.keepOwn(mine()); assert.equal(t.keepOwn(mine()), null); t.reset(); assert.deepEqual(t.own, []);
});
test('old and damaged saves load', async () => { let s = await load({ coins: 7, owned: ['bolt'], podiums: {}, best: {} }); assert.deepEqual(s.own, []); s = await load({ own: [null, 5, { id: 'bedroom-blitz' }, { id: 'own-4', name: 3, theme: 'x', laps: 99, pieces: [['Q'], ['P', 1]], ref: 'a' }] }); assert.deepEqual(s.own, [{ id: 'own-4', ref: null, name: '3', theme: 'playroom', laps: 3, pieces: [['P', 1]] }]); assert.deepEqual((await load({ own: 'x' })).own, []); });
test('money: fair for the distance, never better than a real track, no medal coins', async () => {
  const s = await load(), t = { ...s.keepOwn(mine({ laps: 3 })), own: true }, easy = prize(1, TRACKS[0].stars), full = s.ownResult(t, 2500, 1, 30, 40); assert.ok(full.prize > 0 && full.prize <= easy * 0.6 + 3); assert.equal(full.earned, full.prize + 40); assert.equal(s.coins, full.earned); assert.ok(full.record);
  assert.ok(s.ownResult({ ...t, laps: 1 }, 800, 1, 31, 0).prize <= easy * 0.08); s.own[0].ref = 30; const before = s.coins, out = s.trial(t, 25); assert.equal(out.medal, 'Gold'); assert.equal(out.medalCoins, 0); assert.equal(s.coins, before); assert.equal(s.trial(t, 26).medal, null); assert.deepEqual(s.podiums, {}); assert.equal(s.unlocked, 3); assert.deepEqual(s.medalPaid, {});
});
