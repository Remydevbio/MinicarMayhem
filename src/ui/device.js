/** What this browser can do about filling the screen. Read once at the start, before the page itself goes full screen. */
const nav = globalThis.navigator ?? {}, media = (q) => !!globalThis.matchMedia?.(q)?.matches;
export const isApple = /iPhone|iPad|iPod/.test(nav.userAgent ?? '') || (/Macintosh/.test(nav.userAgent ?? '') && nav.maxTouchPoints > 1); // an iPad calls itself a Mac
export const isPhoneApple = /iPhone|iPod/.test(nav.userAgent ?? '');
/** Opened from the home screen or as an app window, without browser bars. */
export const installed = nav.standalone === true || media('(display-mode: standalone)') || media('(display-mode: fullscreen)');
/** Shown inside another page, which decides about installing and full screen. */
export const framed = (() => { try { return globalThis.self !== globalThis.top; } catch { return true; } })();
/** iPhones only let videos fill the screen; there the way to lose the bars is the home screen. */
export const canFull = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const now = () => document.fullscreenElement ?? document.webkitFullscreenElement;
/** Fills the screen and turns it sideways. With `toggle` it also goes back. */
export async function fullscreen(toggle) {
  const d = document, e = d.documentElement;
  try { if (now()) { if (toggle) await (d.exitFullscreen ?? d.webkitExitFullscreen).call(d); return; } await (e.requestFullscreen ?? e.webkitRequestFullscreen)?.call(e, { navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* refused: the page is laid out to fit beside the bars as well */ }
}
let offer = null;
globalThis.addEventListener?.('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; });
globalThis.addEventListener?.('appinstalled', () => { offer = null; });
/** Asks the browser to install the game. Returns false when it has no such question to ask. */
export async function install() { const e = offer; if (!e) return false; offer = null; await e.prompt(); return (await e.userChoice).outcome === 'accepted'; }
export const canInstall = () => !!offer;
/** iOS 27 lays out an app that was opened sideways one status bar too short, until the phone has been upright once. */
export const isShort = () => installed && isApple && innerWidth > innerHeight && Math.min(screen.width, screen.height) - innerHeight > 30;
/** The colour behind the page, which shows in browser bars and in that strip. */
export function backdrop(racing) { document.documentElement.classList.toggle('racing', racing); document.querySelector('meta[name=theme-color]')?.setAttribute('content', racing ? '#1b1430' : '#ff7a1a'); }

/** Keeps what has been loaded, so the game starts without a connection. Files on the server always win over kept ones. */
export async function keepOffline() {
  if (framed || !nav.serviceWorker || !globalThis.isSecureContext) return;
  try {
    await nav.serviceWorker.register('./sw.js'); const reg = await nav.serviceWorker.ready;
    const send = () => reg.active?.postMessage({ keep: [location.origin + location.pathname, ...performance.getEntriesByType('resource').map((r) => r.name)].filter((u) => u.startsWith(location.origin)) });
    send(); addEventListener('pagehide', send);
  } catch { /* private window or storage off: the game simply needs a connection */ }
}
