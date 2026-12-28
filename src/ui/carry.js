import { save } from '../save.js';
import { copyText } from './files.js';
import { canFull, canInstall, framed, fullscreen, install, installed, isApple, isPhoneApple, isShort } from './device.js';
import { describe, packProgress, unpackProgress } from '../data/progress.js';
const SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>', PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4zM12 8v8M8 12h8"/></svg>', CAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 16v-3l4-1 3-4h5l3 4 3 1v3zM7 16a2 2 0 1 0 .1 0M17 16a2 2 0 1 0 .1 0"/></svg>';

/** Getting rid of the browser bars, and taking your progress along: the installed game on an iPhone starts with a store of its own. */
export class Carry {
  constructor(menus) { this.m = menus; this.got = null; this.back = 'home'; }
  /** What stands in the corner of the home screen. */
  corner() { return installed ? '' : canFull() ? '<button class="btn" data-a="full">Full screen</button>' : isPhoneApple && !framed ? '<button class="btn" data-a="install">Full screen</button>' : ''; }
  /** A line at the foot of the home screen, for the two moments an installed game needs one. */
  note() { return `${installed && save.blank ? '<button class="btn foot2" data-a="progress">Played before? Bring your progress</button>' : ''}<span class="foot short">Not filling the screen? Turn your phone upright and back.</span>`; }
  watch() { const f = () => document.body.classList.toggle('short', isShort()); addEventListener('resize', f); f(); }
  row() { return `${installed || framed ? '' : '<span>App</span><div class="opts"><button class="opt" data-a="install">Install the game</button></div>'}<span>Progress</span><div class="opts"><button class="opt" data-a="progress">Copy or paste</button>${save.blank ? '' : '<button class="opt" data-a="reset">Reset</button>'}</div>`; }

  install(note = '') {
    const step = (icon, text) => `<li>${icon}<span>${text}</span></li>`;
    const how = isApple ? `<p>${isPhoneApple ? 'iPhones keep the browser bars on every web page. Put the game on your Home Screen and it gets the whole screen:' : 'Put the game on your Home Screen and it opens like an app:'}</p><ol class="steps">${step(SHARE, 'Tap <b>Share</b> in the browser bar. No Share button? It is in the <b>•••</b> menu.')}${step(PLUS, 'Choose <b>Add to Home Screen</b>, then <b>Add</b>.')}${step(CAR, 'Open <b>Minicar</b> from your Home Screen.')}</ol>`
      : canInstall() ? '<p>The game gets its own icon and window, and starts without a connection.</p>' : '<p>Open the menu of your browser and choose <b>Install</b> or <b>Add to Home screen</b>. The game gets its own icon and starts without a connection.</p>';
    const take = isApple && !save.blank ? '<p>The installed game starts with an empty garage. Copy your progress now and paste it there.</p>' : '';
    this.m.html(`<section class="modal"><div class="box install"><h2>${isPhoneApple ? 'Full screen' : 'Install the game'}</h2>${how}${take}${note ? `<b class="note" role="status">${note}</b>` : ''}<div class="btns"><button class="btn" data-a="carryback">Back</button>${take ? '<button class="btn go" data-a="copyprogress" data-first>Copy my progress</button>' : ''}${canInstall() ? '<button class="btn go" data-a="installgo" data-first>Install</button>' : ''}</div></div></section>`, 'install');
  }
  progress(note = '', bad = false) {
    const { got } = this, now = { coins: save.coins, owned: save.owned, podiums: save.podiums, own: save.own };
    const body = got ? `<p>Found ${describe(got)}.</p>${save.blank ? '' : `<p>This replaces what is here: ${describe(now)}.</p>`}<div class="btns"><button class="btn" data-a="progressno">Cancel</button><button class="btn go" data-a="progressyes" data-first>${save.blank ? 'Use it' : 'Replace'}</button></div>`
      : `<p>${save.blank ? 'Copy your progress in the browser or on the other device (Settings, Progress), then paste it here.' : 'Take your coins, cars, medals and tracks to the installed game or another device.'}</p>
        ${save.blank ? '' : `<div class="namer"><input class="field code" readonly value="${packProgress(save)}" aria-label="My progress as a code"><button class="btn go" data-a="copyprogress" data-first>Copy my progress</button></div>`}
        <div class="namer"><input class="field code" data-field="progress" placeholder="Paste a progress code" aria-label="Paste a progress code" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn ${save.blank ? 'go' : ''}" data-a="pasteprogress">Paste</button></div>
        <b class="note ${bad ? 'warn' : ''}" role="status">${note}</b><small>Ghosts and settings stay on this device.</small><div class="btns"><button class="btn" data-a="carryback">Back</button></div>`;
    this.m.html(`<section class="modal"><div class="box install"><h2>${got ? 'Use this progress?' : 'Take your progress along'}</h2>${body}</div></section>`, 'progress');
  }
  /** Looks for a code in a text. An empty text is a paste the browser did not allow. */
  read(text) { this.got = unpackProgress(text); this.m.app.audio.play(this.got ? 'ok' : 'deny'); this.progress(this.got ? '' : text.trim() ? 'That code does not work. Check that all of it was copied.' : 'Nothing to paste. Copy your progress first, or paste into the field.', !this.got); if (!this.got && text.trim()) this.m.root.querySelector('[data-field=progress]').value = ''; }
  field(k, v) { if (k === 'progress' && v.includes('MMP1.')) this.read(v); }
  act(a, v, el) {
    const { m } = this, F = {
      full: () => fullscreen(true), install: () => { if (m.view !== 'progress') this.back = m.view === 'settings' ? 'settings' : 'home'; this.install(); }, progress: () => { if (m.view !== 'install') this.back = m.view === 'settings' ? 'settings' : 'home'; this.got = null; this.progress(); },
      carryback: () => { this.got = null; this.back === 'settings' ? m.settings(m.back) : m.home(); }, installgo: async () => { if (await install()) m.home(); else this.install('Not installed.'); },
      copyprogress: async () => { const f = m.root.querySelector('.code[readonly]'), ok = await copyText(packProgress(save), f); if (el.isConnected) el.textContent = ok ? 'Copied' : f ? 'Press copy' : 'Not allowed here'; },
      pasteprogress: async () => { const f = m.root.querySelector('[data-field=progress]'); let t = f.value; if (!t.trim()) try { t = await navigator.clipboard.readText(); } catch { t = ''; } if (m.view === 'progress') this.read(t); },
      progressno: () => { this.got = null; this.progress(); }, progressyes: () => { if (!save.adopt(this.got)) return; this.got = null; m.fresh(); m.app.audio.play('trickDone'); m.home(); },
    }; if (!F[a]) return false; F[a](); return true;
  }
}
