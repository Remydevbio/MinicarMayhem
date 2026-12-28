import { save } from '../save.js';
import { copyText } from './files.js';
import { describe, packProgress } from '../data/progress.js';
const WAIT = 1500; // the last button sleeps this long, so that a double tap cannot reach it

/** Starting over. Two warnings, each with a way out as the first choice; nothing is touched before the second yes. */
export class Reset {
  constructor(menus) { this.m = menus; this.step = 0; }
  first() { this.step = 1; this.page('Start over?', `<p>You would lose everything you earned and built: <b>${describe({ coins: save.coins, owned: save.owned, podiums: save.podiums, own: save.own })}</b>, with all tuning, parts, medals, cups, lap times and ghosts.</p><p>Not sure? Copy your progress first and keep the code. It brings everything back except ghosts.</p>`,
    '<button class="btn go" data-a="resetno" data-first>Keep my progress</button><button class="btn" data-a="resetcopy">Copy my progress</button><button class="btn danger" data-a="reset2">Reset</button>'); }
  second() { this.step = 2; this.page('Last warning', '<p>This cannot be undone. Your garage, coins and tracks on this device will be erased for good. Sound, graphics and control settings stay as they are.</p>', '<button class="btn danger" data-a="resetyes" disabled>Erase everything</button><button class="btn go" data-a="resetno" data-first>No, keep it</button>');
    const b = this.m.root.querySelector('[data-a=resetyes]'); setTimeout(() => { if (b.isConnected) b.disabled = false; }, WAIT); }
  page(title, text, buttons) { this.m.html(`<section class="modal"><div class="box install reset"><h2>${title}</h2>${text}<div class="btns">${buttons}</div></div></section>`, 'reset'); }
  act(a, v, el) {
    const { m } = this, F = {
      reset: () => this.first(), reset2: () => { if (this.step === 1) { m.app.audio.play('deny'); this.second(); } }, resetno: () => { this.step = 0; m.settings(m.back); },
      resetcopy: async () => { if (await copyText(packProgress(save))) { if (el.isConnected) el.textContent = 'Copied'; } else if (m.view === 'reset') { m.carry.back = 'settings'; m.carry.progress(); } } /* the page with the code in a field, to copy by hand */,
      resetyes: () => { if (this.step !== 2) return; this.step = 0; save.reset(); m.fresh(); m.tab = 'car'; m.app.audio.play('clunk'); m.home(); },
    }; if (!F[a]) return false; F[a](); return true;
  }
}
