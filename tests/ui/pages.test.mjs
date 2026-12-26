import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, open, CHROME } from './harness.mjs';

const BASE = '/MinicarMayhem/'; // GitHub Pages serves a project from a folder named after the repository

describe('served from a subfolder', { skip: CHROME ? false : 'set CHROME' }, () => {
  before(() => setup({ base: BASE })); after(teardown);

  it('finds every file, races and keeps the save', async () => {
    const got = [], g = await open({ watch: (p) => p.on('response', (r) => got.push([new URL(r.url()), r.headers()['content-type'] ?? ''])) }), { p } = g;
    assert.equal(new URL(p.url()).pathname, BASE); await g.race('bedroom-blitz'); await p.keyboard.down('ArrowUp'); await g.wait(1500); assert.ok((await g.me()).speed > 5); await p.keyboard.up('ArrowUp');
    const files = got.filter(([u]) => u.protocol.startsWith('http')); assert.ok(files.length > 10, `${files.length} files`);
    assert.deepEqual(files.filter(([u]) => !u.pathname.startsWith(BASE)).map(([u]) => u.pathname), [], 'files outside the folder');
    assert.deepEqual(files.filter(([u, type]) => u.pathname !== BASE && type.includes('text/html')).map(([u]) => u.pathname), [], 'missing files answered with the page'); // the test server never says 404
    await g.finish(); await g.reload(); assert.ok(await g.saved()); await g.done();
  });
});
