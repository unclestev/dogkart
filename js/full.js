// Full screen. Browsers only allow it from a tap, click or key press. iPhones don't allow it for web pages at all: there the game fills the screen when it is opened from the Home Screen.
const D = globalThis.document, el = () => D.documentElement, req = () => el().requestFullscreen || el().webkitRequestFullscreen;
/** Already opened as an app from the Home Screen: nothing to offer. */
export const asApp = () => globalThis.navigator.standalone === true || (!isFull() && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches && matchMedia('(pointer: coarse)').matches);
export const isFull = () => !!(D.fullscreenElement || D.webkitFullscreenElement);
export const canFull = () => !!req() && (D.fullscreenEnabled ?? D.webkitFullscreenEnabled ?? true);
export const isPhoneApple = () => /iPhone|iPod/.test(globalThis.navigator.userAgent);
/** Resolves to whether it worked. On a phone or tablet it also asks to stay sideways. */
export async function setFull(on) {
  try { if (on && !isFull()) { await req().call(el(), { navigationUI: 'hide' }); if (matchMedia('(pointer: coarse)').matches) await screen.orientation?.lock?.('landscape').catch(() => {}); } else if (!on && isFull()) await (D.exitFullscreen || D.webkitExitFullscreen).call(D); } catch { return false; }
  return true;
}
export const onFull = f => { for (const n of ['fullscreenchange', 'webkitfullscreenchange']) D.addEventListener(n, f); };
