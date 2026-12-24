// Controllers and wheels without hardware: fake gamepads fed to js/input.js. node tests/input.test.mjs
import assert from 'node:assert/strict';
let pads = []; const L = {}; globalThis.matchMedia = () => ({ matches: false }); globalThis.localStorage = { getItem: () => null, setItem() {} }; globalThis.addEventListener = (n, f) => { (L[n] ||= []).push(f); }; globalThis.document = { activeElement: null };
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
const { poll, input, settings, setupWheel } = await import('../js/input.js'), S = input.state;
const pad = (id, na, nb) => ({ id, connected: true, axes: Array(na).fill(0), buttons: Array.from({ length: nb }, () => ({ pressed: false, value: 0 })) }), press = (p, i, v = 1) => { p.buttons[i] = { pressed: v > .5, value: v }; };
// Xbox
const x = pad('Xbox 360 Controller (XInput STANDARD GAMEPAD)', 4, 17); pads = [x]; poll(.016, true); assert.equal(S.gas, 0); press(x, 7, .6); x.axes[0] = 1; press(x, 5); press(x, 4); poll(.016, true); assert.equal(S.gas, .6); assert.equal(S.steer, 1); assert(S.drift && S.item); assert.equal(input.device, 'pad'); x.axes[0] = .1; poll(.016, true); assert.equal(S.steer, 0, 'dead zone');
press(x, 9); assert(poll(.016, true).pause); assert(!poll(.016, true).pause, 'pause fires once');
// G29 as Chrome reports it on Windows: pedals read 0 until first moved, then rest at +1
const g = pad('G29 Driving Force Racing Wheel (Vendor: 046d Product: c24f)', 10, 25); g.axes[9] = 3.28; pads = [g]; poll(.016, true); assert.equal(S.gas, 0, 'untouched pedals must not mean half gas'); assert.equal(S.brake, 0);
g.axes[2] = 1; g.axes[5] = 1; poll(.016, true); assert.equal(S.gas, 0); g.axes[2] = -1; g.axes[0] = .15; poll(.016, true); assert.equal(S.gas, 1); assert(Math.abs(S.steer - .5) < .01, 'steer ' + S.steer); assert.equal(S.gear, 0); press(g, 4); poll(.016, true); assert(S.drift, 'paddle drifts in automatic'); press(g, 4, 0);
settings.manual = true; for (let n = 1; n <= 6; n++) { for (let i = 12; i < 18; i++) press(g, i, 0); press(g, 11 + n); poll(.016, true); assert.equal(S.gear, n, 'shifter slot ' + n); } press(g, 17, 0); poll(.016, true); assert.equal(S.gear, 6, 'keeps gear in neutral'); press(g, 5); poll(.016, true); poll(.016, true); assert.equal(S.gear, 5, 'left paddle down one'); press(g, 5, 0); press(g, 4); poll(.016, true); assert.equal(S.gear, 6); assert(!S.drift); press(g, 4, 0); press(g, 0); poll(.016, true); assert(S.drift); press(g, 0, 0); settings.manual = false;
g.axes[9] = -1; assert(poll(.016, false).up, 'D-pad up moves in menus'); g.axes[9] = 3.28;
// pedal set-up on a wheel that reports different axes
const w = pad('Racing Wheel', 4, 12); w.axes[1] = -1; w.axes[3] = -1; pads = [w]; let said, ok = false, now = 0; performance.now = () => now; setupWheel(t => { said = t; }, () => { ok = true; }); now = 1600; poll(.016, false); for (const a of [3, 1]) { for (const v of [0, 1, 1, 0, -1]) { w.axes[a] = v; poll(.016, false); } } assert(ok, said); w.axes[3] = 1; poll(.016, true); assert(S.gas > .95); assert.equal(S.brake, 0); console.log('input ok');
