// Touch, keyboard, Xbox (and other) controllers, and racing wheels, all reduced to one set of race inputs.
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'drift', ShiftLeft: 'drift', ShiftRight: 'item', KeyE: 'item', KeyX: 'item', KeyC: 'look', Escape: 'pause', KeyP: 'pause', KeyQ: 'down', KeyR: 'up' };
const WHEEL = /wheel|g29|g920|g923|g27|g25|driving force|c24f|c260|c262|c266|c26e|c29b|thrustmaster|fanatec/i, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), STORE = 'dogkart-input';
export const settings = { autoGas: true, manual: false, lock: 270, sound: true, music: true, side: 'right', tilt: false, tiltMax: 28, cal: {} };
try { Object.assign(settings, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch { /* private mode */ }
export const saveSettings = () => { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* private mode */ } };

// ---- steering by tilting the phone, like a wheel held in both hands ----
/** steer: -1..1 from the motion sensor; live: readings are coming in; say: why it does not work */
export const tilt = { steer: 0, live: false, on: false, say: '' };
const DO = globalThis.DeviceOrientationEvent; export const canTilt = () => !!DO && globalThis.isSecureContext !== false && matchMedia('(pointer: coarse)').matches;
/** Which way is up, seen from the phone, gives how far the screen is turned: works held upright or nearly flat, and needs no centring. */
export function tiltAngle(beta, gamma, screenAngle) { const r = Math.PI / 180, b = beta * r, g = gamma * r, t = screenAngle * r; return Math.asin(Math.min(1, Math.max(-1, Math.cos(b) * Math.sin(g) * Math.cos(t) + Math.sin(b) * Math.sin(t)))) / r; }
function onTilt(e) { if (e.beta === null || e.gamma === null || e.beta === undefined) return; const a = tiltAngle(e.beta, e.gamma, globalThis.screen?.orientation?.angle ?? globalThis.orientation ?? 0), m = Math.abs(a), s = Math.sign(a) * Math.min(1, Math.max(0, m - 1.5) / (settings.tiltMax - 1.5)); tilt.live = true; tilt.say = ''; tilt.steer += (s - tilt.steer) * .55; }
/** Must be called from a tap: iPhones ask the player for permission. */
export async function startTilt() {
  if (!settings.tilt || tilt.on || !canTilt()) return tilt.on; tilt.on = true; tilt.say = ''; try { if (DO.requestPermission && await DO.requestPermission() !== 'granted') throw new Error('no'); } catch { tilt.on = false; tilt.say = 'The phone did not allow motion. Close this tab, open the game again and choose Allow.'; return false; }
  globalThis.addEventListener('deviceorientation', onTilt); setTimeout(() => { if (!tilt.live) tilt.say = 'No motion readings from this phone. Touch steering still works.'; }, 1500); return true;
}
export function stopTilt() { globalThis.removeEventListener?.('deviceorientation', onTilt); Object.assign(tilt, { steer: 0, live: false, on: false, say: '' }); }
const tilting = () => settings.tilt && tilt.live;

const keys = new Set(), touch = { steer: 0, held: {} }, seen = {}; let dig = 0, prev = {}, queue = [], gear = 1, prevPad = {}, wiz = null, showSteer = null;
export const input = { device: matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard', state: { steer: 0, gas: 0, brake: 0, drift: false, item: false, back: false, gear: 0, look: false }, onDevice: null, wheelName: '', padName: '' };
const setDevice = d => { if (input.device !== d) { input.device = d; input.onDevice?.(d); } };
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; const a = KEYS[e.code]; if (!a) return; if (e.code === 'Space' || e.code.startsWith('Arrow')) { if (!(e.code === 'Space' && document.activeElement?.tagName === 'BUTTON')) e.preventDefault(); } if (!e.repeat) { if (a === 'pause') queue.push('pause'); if (a === 'up' || a === 'down') queue.push(a); } keys.add(e.code); setDevice('keyboard'); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); touch.held = {}; touch.steer = 0; });

let thumb = () => false;
/** Left half: slide a thumb left and right to steer. Buttons do the rest. */
export function bindTouch(root) {
  const pad = root.querySelector('.steer'), knob = root.querySelector('.knob'), ptr = new Map(); const R = () => Math.min(70, pad.clientWidth * .3);
  const place = () => { knob.style.transform = `translate(${(touch.steer * R()).toFixed(1)}px,0)`; root.classList.toggle('steering', [...ptr.values()].some(p => p.steer)); };
  showSteer = () => { const t = tilting(); root.classList.toggle('tilting', t); if (t && !thumb()) knob.style.transform = `translate(${(tilt.steer * 70).toFixed(1)}px,0)`; }; thumb = () => [...ptr.values()].some(p => p.steer);
  root.addEventListener('pointerdown', e => { const b = e.target.closest('[data-act]'); e.preventDefault(); setDevice('touch'); if (b) { ptr.set(e.pointerId, { act: b.dataset.act, b }); b.classList.add('on'); if (b.dataset.act === 'pause') queue.push('pause'); else touch.held[b.dataset.act] = true; try { b.setPointerCapture(e.pointerId); } catch { /* gone */ } } else if (e.target.closest('.steer')) { ptr.set(e.pointerId, { steer: 1, x: e.clientX }); const r = pad.getBoundingClientRect(); root.style.setProperty('--sx', (e.clientX - r.left) + 'px'); root.style.setProperty('--sy', (e.clientY - r.top) + 'px'); touch.steer = 0; try { pad.setPointerCapture(e.pointerId); } catch { /* gone */ } place(); } });
  root.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p?.steer) return; const r = R(); let d = (e.clientX - p.x) / r; if (d > 1.15) { p.x = e.clientX - r * 1.15; d = 1.15; } if (d < -1.15) { p.x = e.clientX + r * 1.15; d = -1.15; } const a = clamp(Math.abs(d) - .06, 0, 1) / .94; touch.steer = Math.sign(d) * Math.min(1, a * (.65 + .35 * a) * 1.04); place(); });
  const up = e => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if (p.steer) { touch.steer = 0; place(); } else { p.b.classList.remove('on'); touch.held[p.act] = [...ptr.values()].some(q => q.act === p.act); } };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(n, up); root.addEventListener('contextmenu', e => e.preventDefault());
}
const pads = () => { try { return [...(navigator.getGamepads?.() || [])].filter(p => p && p.connected); } catch { return []; } };
const btn = (p, i) => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > .5)), val = (p, i) => (p.buttons[i] ? p.buttons[i].value || +p.buttons[i].pressed : 0);
export const isWheel = p => WHEEL.test(p.id) || !!settings.cal[p.id];
const profile = p => settings.cal[p.id] || (p.axes.length >= 6 ? { gas: { i: 2, rest: 1, full: -1 }, brake: { i: 5, rest: 1, full: -1 } } : { gas: { i: 1, rest: 1, full: -1 }, brake: { i: 2, rest: 1, full: -1 } });
function pedal(p, a) { const v = p.axes[a.i], k = p.id + a.i; if (v === undefined) return 0; if (v !== 0) seen[k] = 1; if (!seen[k]) return 0; const n = clamp((v - a.rest) / (a.full - a.rest || 1), 0, 1); return n < .05 ? 0 : Math.min(1, n * 1.05); } // pedals read 0 until first touched
function hat(p) { for (let a = 9; a < p.axes.length; a++) { const v = p.axes[a]; if (v < -1.05 || v > 1.05) continue; const k = Math.round((v + 1) * 3.5); if (Math.abs(v + 1 - k / 3.5) < .06) return { up: k < 2 || k === 7, right: k > 0 && k < 4, down: k > 2 && k < 6, left: k > 4 }; } return {}; }

/** Call once per frame. Returns menu presses: any of up down left right ok back pause. */
export function poll(dt, racing) {
  const S = input.state, held = {}, nav = {}; for (const c of keys) held[KEYS[c]] = true; let steer = 0, gas = held.gas ? 1 : 0, brake = held.brake ? 1 : 0, direct = 0; input.wheelName = input.padName = ''; const padNow = {};
  let digital = (held.right ? 1 : 0) - (held.left ? 1 : 0);
  for (const p of pads()) {
    if (isWheel(p)) {
      input.wheelName = p.id; const c = profile(p); let s = clamp((p.axes[0] || 0) * 900 / settings.lock, -1, 1); if (Math.abs(s) < .012) s = 0; if (Math.abs(s) > Math.abs(steer)) steer = s; const g = pedal(p, c.gas), b = pedal(p, c.brake); gas = Math.max(gas, g); brake = Math.max(brake, b);
      // G29 buttons: 0 cross, 1 square, 2 circle, 3 triangle, 4/5 right/left paddle, 6 R2, 7 L2, 9 options, 12-17 shifter 1-6
      let sh = 0; for (let i = 0; i < 6; i++) if (btn(p, 12 + i)) sh = i + 1; if (sh) direct = sh; if (settings.manual) { padNow.up = btn(p, 4); padNow.down = btn(p, 5); if (btn(p, 0) || btn(p, 6)) held.drift = true; } else if (btn(p, 4) || btn(p, 0) || btn(p, 6)) held.drift = true;
      if (btn(p, 2) || btn(p, 1) || btn(p, 7) || (!settings.manual && btn(p, 5))) held.item = true; if (btn(p, 3)) held.look = true; padNow.pause = btn(p, 9); const h = hat(p); Object.assign(nav, { up: h.up, down: h.down, left: h.left || s < -.6 && !racing, right: h.right || s > .6 && !racing, ok: btn(p, 0), back: btn(p, 2) }); if (h.down && racing) held.back = true;
      if (Math.abs(s) > .15 || g > .2 || b > .2 || p.buttons.some(q => q.pressed)) setDevice('wheel');
    } else {
      input.padName = p.id; let x = p.axes[0] || 0, y = p.axes[1] || 0; x = Math.abs(x) < .14 ? 0 : Math.sign(x) * (Math.abs(x) - .14) / .86; const s = x * (.72 + .28 * x * x); if (Math.abs(s) > Math.abs(steer)) steer = s; if (btn(p, 14)) digital = -1; if (btn(p, 15)) digital = 1;
      // Xbox: RT gas, LT brake, A gas, B or RB drift, X or LB item, Y look back, stick down while using = behind you
      gas = Math.max(gas, val(p, 7), btn(p, 0) ? 1 : 0); brake = Math.max(brake, val(p, 6)); if (btn(p, 5) || btn(p, 1)) held.drift = true; if (btn(p, 4) || btn(p, 2)) held.item = true; if (btn(p, 3)) held.look = true; if (y > .6 || btn(p, 13)) held.back = true; padNow.pause = padNow.pause || btn(p, 9);
      Object.assign(nav, { up: nav.up || btn(p, 12) || y < -.6, down: nav.down || btn(p, 13) || y > .6, left: nav.left || btn(p, 14) || x < -.6, right: nav.right || btn(p, 15) || x > .6, ok: nav.ok || btn(p, 0), back: nav.back || btn(p, 1) }); if (Math.abs(x) > .3 || p.buttons.some(q => q.pressed)) setDevice('pad');
    }
  }
  for (const a of ['up', 'down', 'pause']) if (padNow[a] && !prevPad[a]) queue.push(a); prevPad = padNow;
  if (!digital) dig = Math.abs(dig) < dt * 9 ? 0 : dig - Math.sign(dig) * dt * 9; else { if (dig * digital <= 0) dig = digital * .35; dig = clamp(dig + digital * dt * 4.2, -1, 1); } if (Math.abs(dig) > Math.abs(steer)) steer = dig; if (Math.abs(touch.steer) > Math.abs(steer)) steer = touch.steer; if (input.device === 'touch' && racing && tilting() && !thumb()) steer = Math.abs(tilt.steer) > Math.abs(steer) ? tilt.steer : steer; showSteer?.();
  for (const a in touch.held) if (touch.held[a]) held[a] = true; if (touch.held.brake) brake = 1; if (touch.held.gas) gas = 1; if (input.device === 'touch' && settings.autoGas && !brake) gas = input.counting ? (touch.held.drift || touch.held.item ? 1 : 0) : 1;
  const out = {}; for (const q of queue) { if (q === 'pause') out.pause = true; if (settings.manual && q === 'up') gear = Math.min(6, gear + 1); if (settings.manual && q === 'down') gear = Math.max(1, gear - 1); } queue = []; if (direct) gear = direct;
  Object.assign(S, { steer, gas, brake, drift: !!held.drift, item: !!held.item, back: !!(held.back || (input.device === 'keyboard' && held.brake)), gear: settings.manual ? gear : 0, look: !!held.look });
  for (const a of ['up', 'down', 'left', 'right', 'ok', 'back']) if (nav[a] && !prev[a]) out[a] = true; prev = { ...nav }; if (wiz) wizard(); return out;
}
export const resetGear = () => { gear = 1; };

/** Wheel set-up: learns which axis is each pedal. say(text) shows instructions; done() when finished. */
export function setupWheel(say, done) { const p = pads().find(isWheel) || pads()[0]; if (!p) { say('No wheel found. Plug it in, press any button on it, then try again.'); return; } wiz = { id: p.id, step: 'rest', t: performance.now(), say, done, cal: {} }; say('Take your feet off the pedals…'); }
export const cancelWizard = () => { wiz = null; };
function wizard() { const p = pads().find(q => q.id === wiz.id), now = performance.now(); if (!p) return; if (wiz.step === 'rest') { if (now - wiz.t > 1500) { wiz.base = [...p.axes]; wiz.step = 'gas'; wiz.best = null; wiz.say('Now press the GAS all the way down and let go.'); } return; }
  p.axes.forEach((v, i) => { if (i === 0 || i >= 9 || wiz.cal.gas?.i === i) return; const d = Math.abs(v - wiz.base[i]); if (d > .6 && (!wiz.best || d > Math.abs(wiz.best.full - wiz.best.rest))) wiz.best = { i, full: v, rest: wiz.base[i] }; }); const b = wiz.best; if (!b || Math.abs(p.axes[b.i] - b.full) < .5 * Math.abs(b.full - b.rest)) return; if (Math.abs(b.rest) < .02 && Math.abs(b.full) > .9) b.rest = p.axes[b.i]; wiz.cal[wiz.step] = b; wiz.best = null; if (wiz.step === 'gas') { wiz.step = 'brake'; wiz.say('Good. Now press the BRAKE all the way down and let go.'); } else { settings.cal[wiz.id] = wiz.cal; saveSettings(); const d = wiz.done; wiz.say('Your wheel is ready.'); wiz = null; d?.(); } }
export function rumble(strong, ms) { for (const p of pads()) p.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * .6 }).catch(() => {}); if (input.device === 'touch') navigator.vibrate?.(Math.min(60, ms * .5)); }
