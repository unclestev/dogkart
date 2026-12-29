import { DOGS, dogIndex } from './dogs.js';
import { look } from './looks.js';
import { COURSES } from './courses.js';
import { OUTLINES } from './outlines.js';
import { loadTrack } from './track.js';
import { createRace, dogStats, step, copyRace, packInput, RULES, TICK, CLASSES, COUNT, ITEMS } from './sim.js';
import { createView, makePictures } from './view.js';
import { loadDogs, loadKarts } from './racer.js';
import { loadHazards } from './hazview.js';
import { loadScenery } from './street.js';
import { asApp, canFull, isFull, isPhoneApple, setFull, onFull } from './full.js';
import { HAZ } from './hazards.js';
import { loadLogo } from './world.js';
import { KARTS, kartIndex } from './karts.js';
import { input, settings, saveSettings, tilt, canTilt, startTilt, stopTilt, bindTouch, poll, resetGear, setupWheel, cancelWizard, rumble } from './input.js';
import * as snd from './audio.js';
import { encodeReplay, scoreOf } from './replay.js';
import { reversed } from './reverse.js';
import { cleanSave, mergeSave } from './save.js';
import { PARTS, TUNE_AT, cleanTune, split, join, tuned, allowed } from './tune.js';
import { Cloud, SAVES, tidy } from './cloud.js';
import { MEDALS, MEDAL_COURSES, TRIAL, LADDER, SHOP, SLOTS, MAX_POINTS, readProgress, points, has, open as isOpen, courseOpen, targets, reward, buy, styleOf, toCode, fromCode, merge } from './progress.js';
import { NetRace, Room, SERVER, newCode, pretty, cleanCode, lastRoom } from './net.js';

const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const Q = new URLSearchParams(location.search), low = Q.get('low') === '1' || (matchMedia('(pointer: coarse)').matches && Q.get('low') !== '0');
const pref = (() => { try { return JSON.parse(localStorage.getItem('dogkart') || '{}'); } catch { return {}; } })(), savePref = () => { try { localStorage.setItem('dogkart', JSON.stringify(pref)); } catch { /* private mode */ } };
if (!/^[0-9a-f]{8}$/.test(pref.me)) pref.me = Array.from(crypto.getRandomValues(new Uint8Array(4)), b => b.toString(16).padStart(2, '0')).join('');      // this device's own bone counter
const prog = readProgress(pref.prog, pref.won, pref.me), saveProg = () => { pref.prog = prog; savePref(); cloud.soon(); }, picked = () => { pref.lookAt = Date.now(); cloud.soon(); }, testing = Q.has('all') && location.hostname === 'localhost', may = id => testing || isOpen(prog, id);      // ?all opens everything on a local copy
const sel = { dog: dogIndex(may(pref.dog) ? pref.dog || 'mutt' : 'mutt'), kart: kartIndex(may(pref.kart) ? pref.kart || 'classic' : 'classic'), tune: cleanTune(pref.tune), rev: false, cls: pref.cls ?? 0, course: [Q.get('course'), Q.get('mode')].find(v => COURSES.some(c => c.id === v)) || 'springlake', trial: false };
const tracks = {}; let G = null, view, pics, screen = 'title', stack = [], mode = 'demo', me = 0, acc = 0, last = 0, msgT = 0, rollT = 0, wrong = 0, endT = 0, mapBg = null, room = null, net = null, queue = [], turnNo = 0, lostT = 0, arcade = null, run = null, tape = [];
const seedHex = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${(Math.floor(s * 100) / 100).toFixed(2)}`; };
async function track(id, rev) { const key = id + (rev ? ':rev' : ''); let T = tracks[key]; if (!T) { const d = (await import(`./tracks/${id}.js`)).default; T = tracks[key] ||= loadTrack(rev ? reversed(d) : d); } await Promise.all([loadHazards(T), loadScenery(T)]); return T; }

// ---------- screens ----------
const SCREENS = ['trophies', 'shop', 'move', 'title', 'dogs', 'karts', 'tune', 'courses', 'friends', 'lobby', 'set', 'pause', 'results'];
function show(id) { screen = id; for (const s of SCREENS) $(s).hidden = s !== id; $('credit').hidden = id !== 'title'; layoutTouch(); if (id) { const f = $(id).querySelector('.on:not(:disabled)') || $(id).querySelector('.go') || $(id).querySelector('button'); f?.focus({ preventScroll: true }); } }
const go = id => { stack.push(screen); show(id); }, back = () => { cancelWizard(); if (screen === 'tune') { tunedUp(); show(stack.pop()); if (room) drawLobby(); return; } if (screen === 'pause') return resume(); if (screen === 'lobby') return; if (stack.length) show(stack.pop()); };
function layoutTouch() { $('touch').hidden = !(input.device === 'touch' && !screen && mode === 'race'); $('touch').classList.toggle('left', settings.side === 'left'); document.querySelector('.t-gas').hidden = settings.autoGas; }
input.onDevice = layoutTouch;
document.querySelectorAll('[data-back]').forEach(b => { b.onclick = back; });
document.addEventListener('click', e => { snd.unlock(); startTilt(); if (e.target.closest('button')) snd.S.click(); }); for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => snd.unlock(), { passive: true });

/** What is on the turntable; a locked dog or kart can be looked at but not taken. */
const peek = { dog: 0, kart: 0, item: null }, needs = id => { const at = LADDER.find(l => l.id === id)?.at; return `Unlocks at ${at} medal points. You have ${points(prog)}.`; };
function pickDog(i, focus) { const shut = !may(DOGS[i].id); peek.dog = i; if (!shut) sel.dog = i; $('bDog').disabled = shut; [...$('dogGrid').children].forEach((b, k) => b.classList.toggle('on', k === i)); const D = DOGS[i]; $('dName').textContent = look(D).name; $('dNote').textContent = shut ? needs(D.id) : D.note || `“${D.nick}”`; $('dStats').replaceChildren(...['Speed', 'Pickup', 'Handling', 'Weight', 'Off-road'].flatMap((n, k) => { const d = el('dd'); d.setAttribute('aria-label', D.s[k] + ' of 5'); for (let q = 0; q < 5; q++) d.append(el('i', q < D.s[k] ? 'f' : '')); return [el('dt', '', n), d]; })); if (focus) snd.bark(D.size, 1, .22); }
function pickKart(i) { const shut = !may(KARTS[i].id); peek.kart = i; if (!shut) sel.kart = i; $('bKart').disabled = shut; [...$('kartGrid').children].forEach((b, k) => b.classList.toggle('on', k === i)); $('kName').textContent = KARTS[i].name; $('kNote').textContent = shut ? needs(KARTS[i].id) : KARTS[i].note; $('bTune').hidden = sel.trial || !!room; $('kFine').textContent = room ? 'Karts are for looks.' : sel.trial ? 'Karts are for looks. Time trials are always stock.' : 'Karts are for looks. Speed and handling come from your dog and the parts you tune.'; }
// ---------- tuning ----------
/** The parts on my kart in the next race. Alone: what my medals have opened. In a room everybody may use every part, so nobody starts behind. */
const parts = () => (room || testing ? sel.tune : allowed(sel.tune, points(prog))), partNames = t => split(t).map((c, i) => (c ? PARTS[i].o[c].name : '')).filter(Boolean).join(', ') || 'Stock';
const GAUGE = [['Speed', s => (s.vmax - 25.95) / .36], ['Pickup', s => (s.acc - 9) / 1.55], ['Handling', s => (s.turn - 1.12) / .085], ['Weight', s => (s.mass - .7) / .2], ['Off-road', s => (s.off - .5) / .045]];
function drawTune() {
  const shut = !room && !testing && points(prog) < TUNE_AT, t = parts(), C = split(t);
  $('parts').replaceChildren(...PARTS.map((P, i) => { const box = el('div', 'part' + (shut ? ' shut' : '')), seg = el('div', 'seg'), o = P.o[C[i]], tx = el('p');
    P.o.forEach((q, c) => { const b = el('button', c === C[i] ? 'on' : '', q.name.split(' ')[0]); b.disabled = shut; b.setAttribute('aria-label', q.name); b.onclick = () => { const w = split(sel.tune); w[i] = c; sel.tune = join(w); drawTune(); $('parts').children[i].querySelector('.on').focus({ preventScroll: true }); }; seg.append(b); });
    if (o.d) tx.append(el('b', 'up', o.good), el('b', 'down', o.bad)); else tx.append(`${P.o[1].name}: ${P.o[1].good.toLowerCase()}. ${P.o[2].name}: ${P.o[2].good.toLowerCase()}.`);
    box.append(el('h3', '', P.name), seg, tx); return box; }));
  const a = dogStats(sel.dog), b = tuned(a, t); $('uName').textContent = look(DOGS[sel.dog]).name; $('uSay').textContent = shut ? `Tuning unlocks at ${TUNE_AT} medal points. You have ${points(prog)}.` : room ? 'In this room everybody can use every part.' : 'Every part gives something and takes something. Time trials are always stock.';
  $('uStats').replaceChildren(...GAUGE.flatMap(([name, f]) => { const x = f(a), y = f(b), at = v => Math.max(3, Math.min(100, (v + 2) * 10)), d = el('dd'), k = el('i'), z = el('u', y > x + .01 ? 'up' : y < x - .01 ? 'down' : ''); k.style.width = at(Math.min(x, y)) + '%'; z.style.left = at(Math.min(x, y)) + '%'; z.style.width = at(Math.max(x, y)) - at(Math.min(x, y)) + '%'; d.setAttribute('aria-label', y > x + .01 ? 'better than stock' : y < x - .01 ? 'worse than stock' : 'as stock'); d.append(k, z); return [el('dt', '', name), d]; }));
}
function buildTune() {
  $('bTune').onclick = $('bMyTune').onclick = () => { drawTune(); go('tune'); };
  $('bTuned').onclick = back;
}
/** Leaving the garage, by any button, keeps what is on. */
function tunedUp() { if (pref.tune === sel.tune) return; pref.tune = sel.tune; savePref(); picked(); if (room) room.sayHello(); }
// ---------- courses that are won ----------
const courseName = id => COURSES.find(c => c.id === id).name, locked = C => !testing && !courseOpen(prog, C);
function padlock() { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'lock'); s.setAttribute('aria-hidden', 'true'); for (const [d, a] of [['M7 11V8a5 5 0 0 1 10 0v3', { fill: 'none', stroke: '#17342b', 'stroke-width': 2.6 }], ['M5 10.5h14v10H5z', { fill: '#ffc81f', stroke: '#17342b', 'stroke-width': 1.6, 'stroke-linejoin': 'round' }], ['M12 14v3', { stroke: '#17342b', 'stroke-width': 2.4, 'stroke-linecap': 'round' }]]) { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); for (const k in a) p.setAttribute(k, a[k]); s.append(p); } return s; }
/** A small round medal, or an empty ring. kind: 0..3 */
function medal(kind, name) { const m = el('i', 'medal ' + (MEDALS[kind] || 'none')); m.setAttribute('role', 'img'); m.setAttribute('aria-label', `${name}: ${MEDALS[kind] || 'no medal yet'}`); return m; }
const SLOT_NAMES = [...CLASSES.map(c => c.name), 'Time trial'];
/** Progress here and progress online (cloud.js): what is sent, and what coming back changes. */
const mySave = () => cleanSave({ medals: prog.medals, earned: prog.earned, own: prog.own, best: pref.best, look: { at: pref.lookAt, dog: DOGS[sel.dog].id, kart: KARTS[sel.kart].id, tune: sel.tune, use: prog.use } });
const cloud = new Cloud({ get: () => pref.cloud || '', set: t => { pref.cloud = t; savePref(); }, pack: mySave, change: () => { if (screen === 'move') drawMove(); }, take: d => {
  const was = mySave(), m = mergeSave(was, cleanSave(d)); if (JSON.stringify(m) === JSON.stringify(was)) return; prog.medals = m.medals; prog.earned = m.earned; prog.own = m.own; pref.best = m.best;
  if (m.look.at > was.look.at) { pref.lookAt = m.look.at; pref.tune = m.look.tune; if (!picking()) sel.tune = m.look.tune; prog.use = readProgress({ ...m, use: m.look.use }).use; const [d, k] = [DOGS.findIndex(q => q.id === m.look.dog), KARTS.findIndex(q => q.id === m.look.kart)]; if (d >= 0 && may(DOGS[d].id)) { pref.dog = DOGS[d].id; if (!picking()) sel.dog = d; } if (k >= 0 && may(KARTS[k].id)) { pref.kart = KARTS[k].id; if (!picking()) sel.kart = k; } }
  pref.prog = prog; savePref(); redraw(); } });
/** A choice is being made or used right now: news from another device must not change it underhand. */
const picking = () => mode !== 'demo' || !!room || ['dogs', 'karts', 'tune', 'courses'].includes(screen);
/** Everything that shows progress. */
function redraw() { drawTracks(); drawLocks(); drawTrophies(); if (screen === 'shop') drawShop(1); for (const o of $('lCourse').options) o.disabled = locked(COURSES.find(c => c.id === o.value)); }
/** Pays out a finished race once: bones, a medal, and whatever that opens. */
let prize = null, paid = null;
function payOut(K) {
  if (mode !== 'race' || paid === (net || G) || !K.done) return; paid = net || G; const T = G.T; prize = reward(prog, { course: T.id, cls: net ? net.go.cls ?? 0 : sel.cls, trial: G.trial, reverse: !!T.rev, place: K.place, time: K.done, bones: K.bones, courses: COURSES }); saveProg(); redraw();
}
const prizeLine = () => { const p = prize; if (!p) return ''; const L = []; if (p.opened.length) L.push(`Unlocked: ${p.opened.join(', ')}!`); if (p.medal) L.push(`New ${MEDALS[p.medal]} medal, ${SLOT_NAMES[p.slot]}.`); L.push(`+${p.bones} bones.`); return L.join(' '); };
function drawTracks() { $('trackList').replaceChildren(); if (locked(COURSES.find(c => c.id === sel.course))) sel.course = COURSES.find(c => c.id === sel.course).after;
  for (const C of COURSES) { const b = el('button', C.id === sel.course ? 'on' : ''), ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); const shut = locked(C); s.setAttribute('viewBox', '0 0 120 120'); for (const [c, w] of [['#4b5054', 11], ['#ffc81f', 1.6]]) { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', OUTLINES[C.id]); p.setAttribute('fill', 'none'); p.setAttribute('stroke', c); p.setAttribute('stroke-width', w); p.setAttribute('stroke-linejoin', 'round'); s.append(p); } b.append(s, el('span', '', C.name), el('small', '', shut ? `Win ${courseName(C.after)} to unlock` : !C.ready ? 'Route chosen, not built yet' : sel.trial ? `Gold: ${fmt(targets(C.id, sel.cls)[2] + .001)}` : C.place)); if (!shut) { const row = el('div', 'pips'); prog.medals[C.id].forEach((m, k) => row.append(medal(m, SLOT_NAMES[k]))); b.append(row); } b.disabled = !C.ready || shut; if (shut) { b.classList.add('shut'); b.append(padlock()); } b.onclick = () => { sel.course = C.id; [...$('trackList').children].forEach(q => q.classList.toggle('on', q === b)); drawWay(); }; $('trackList').append(b); } drawWay();
}
/** Forward or reverse, once reverse is earned. The lake path only goes one way: its rules keep the water on the right. */
const oneWay = id => id === 'lakeshore', turned = () => sel.rev && !oneWay(sel.course) && may('reverse');
function drawWay() { const w = $('way'); w.hidden = !may('reverse'); w.replaceChildren(...['Forward', 'Reverse'].map((n, i) => { const b = el('button', !!i === turned() ? 'on' : '', n); b.disabled = !!i && oneWay(sel.course); b.onclick = () => { sel.rev = !!i; drawWay(); $('way').querySelector('.on').focus(); }; return b; })); }
/** Padlocks on dogs and karts that are still to be earned. */
function drawLocks() { for (const [box, L] of [['dogGrid', DOGS], ['kartGrid', KARTS]]) L.forEach((D, i) => { const b = $(box).children[i], shut = !may(D.id); if (!b) return; b.classList.toggle('shut', shut); b.querySelector('.lock')?.remove(); if (shut) b.append(padlock()); }); }

// ---------- trophies, the shop and moving to another device ----------
function drawTrophies() {
  const n = points(prog); $('tPts').textContent = `${n} of ${MAX_POINTS}`; $('tBones').textContent = prog.bones; $('tBoneImg').src = $('sBoneImg').src = pics.items.bone; const next = LADDER.find(l => l.at > n); $('tNext').textContent = next ? `${next.at - n} more for ${next.name}` : 'You have earned everything!';
  $('ladder').replaceChildren(...LADDER.map(l => { const li = el('li', n >= l.at ? 'got' : ''), s = el('span', '', l.name), bar = el('i', 'bar'), f = el('u'); s.append(el('small', '', l.say)); f.style.width = Math.min(100, n / l.at * 100) + '%'; bar.append(f); li.append(el('b', '', l.at), s, n >= l.at ? el('em', '', 'Open') : bar); return li; }));
  const t = $('medals'), head = el('tr'); head.append(el('th'), ...SLOT_NAMES.map(x => el('th', '', x))); t.replaceChildren(head, ...COURSES.filter(C => MEDAL_COURSES.includes(C.id)).map(C => { const r = el('tr'); r.append(el('th', '', C.name), ...prog.medals[C.id].map((m, k) => { const d = el('td'); d.append(medal(m, SLOT_NAMES[k])); return d; })); return r; }));
}
let slot = 'paint'; const NONE = { id: '', name: 'Original', get own() { const D = DOGS[sel.dog]; return slot === 'flame' ? ['#ff5a12', '#ffb02e', '#fff3c0'] : slot === 'rim' ? [D.trim] : [D.kart, D.trim]; } };
function drawShop(keep) {
  $('sBones').textContent = prog.bones; $('slots').replaceChildren(...SLOTS.map(([id, n]) => { const b = el('button', id === slot ? 'on' : '', n); b.onclick = () => { slot = id; drawShop(); $('slots').querySelector('.on').focus(); }; return b; }));
  const L = [NONE, ...SHOP.filter(s => s.slot === slot)], on = prog.use[slot] || ''; if (!keep) peek.item = L.find(s => s.id === on) || NONE;
  $('shopGrid').replaceChildren(...L.map(s => { const b = el('button', s.id === peek.item.id ? 'on' : ''), w = el('span', 'swatch'); for (const c of s.c || s.own) { const q = el('i'); q.style.background = c; w.append(q); } b.append(w, el('span', '', s.name), el('small', '', s.id === on ? 'In use' : !s.id || has(prog, s) ? 'Yours' : s.at ? `${s.at} medal points` : `${s.price} bones`)); b.onclick = () => { peek.item = s; [...$('shopGrid').children].forEach(q => q.classList.toggle('on', q === b)); drawItem(); }; return b; })); drawItem();
}
function drawItem() {
  const s = peek.item, on = (prog.use[slot] || '') === s.id, mine = !s.id || has(prog, s), K = KARTS[sel.kart], b = $('bBuy'); $('sName').textContent = s.name; b.textContent = on ? 'In use' : mine ? 'Use it' : s.at ? 'Locked' : `Buy for ${s.price}`; b.disabled = on || !mine && (s.at || prog.bones < s.price);
  $('sNote').textContent = !mine && s.at ? `Unlocks at ${s.at} medal points. You have ${points(prog)}.` : !mine && prog.bones < s.price ? `${s.price - prog.bones} more bones to go.` : (slot === 'paint' || slot === 'rim') && (K.metal || K.id === 'chariot') ? `The ${K.name} keeps its own colors. It shows on your other karts.` : 'Looks only. Friends see your usual colors.';
}
const trying = () => { const o = styleOf(prog), s = peek.item; if (s) { delete o[slot]; if (slot === 'flame') delete o.cycle; if (s.c) { o[slot] = s.c; if (s.cycle) o.cycle = 1; } } return o; };
let working = false, sure = false;
/** The dog, kart and looks here become the save's. A device that joins a save keeps lookAt empty instead, so the save's choices win there. */
const chosen = () => { pref.lookAt ||= Date.now(); };
function drawMove() {
  const on = cloud.on; $('cloudBox').hidden = !SAVES; $('mCode').textContent = toCode(prog); $('mLead').textContent = SAVES ? 'Without a connection: this longer code carries your medals, bones and bought looks as they are now.' : 'Your code. It carries your medals, bones and bought looks. Record times stay on this device.';
  $('cSay').textContent = !on ? (cloud.ended ? 'The online save this device used is gone, or this device was unlinked. Everything you have is still here.' : 'Your progress is only on this device. Saved online, it follows you to your other devices. No name, email or password needed.') : cloud.state === 'away' ? 'No connection. Your progress is safe here and goes online later.' : cloud.state === 'busy' ? 'Checking your online save…' : `Saved online${cloud.devices > 1 ? ` and shared by ${cloud.devices} devices` : ''}.${cloud.nostr ? ' Your Nostr sign-in brings it back on any device.' : ''}`;
  $('bCloud').hidden = on; $('bPair').hidden = $('bLeaveSave').hidden = $('bWipe').hidden = !on; $('bNostr').hidden = !arcade?.N || cloud.nostr && on; $('bNostr').textContent = on ? 'Add Nostr sign-in' : 'Sign in with Nostr'; $('bWipe').textContent = sure ? 'Yes, delete it' : 'Delete online save'; for (const id of ['bCloud', 'bPair', 'bNostr', 'bLeaveSave', 'bWipe', 'bLoad']) $(id).classList.toggle('wait', working);
}
function buildTrophies() {
  $('bTrophies').onclick = () => { drawTrophies(); go('trophies'); }; $('bShop').onclick = () => { drawShop(); go('shop'); }; $('bBuy').onclick = () => { const s = peek.item; if (!s.id) delete prog.use[slot]; else if (!buy(prog, s.id)) return; saveProg(); picked(); snd.S.got(); drawTrophies(); drawShop(1); const f = $('shopGrid').querySelector('.on'); f?.focus({ preventScroll: true }); };
  $('bMove').onclick = () => { $('mIn').value = ''; $('mSay').textContent = ''; $('mPair').hidden = true; sure = false; drawMove(); go('move'); cloud.sync(); };
  $('bCopy').onclick = async () => { try { await navigator.clipboard.writeText(toCode(prog)); tell('Copied.'); } catch { tell('Could not copy. Write the code down instead.'); } };
  const tell = t => { $('mSay').textContent = t; }, wait = async (f, busy) => { if (working) return; working = true; $('mPair').hidden = true; tell(busy); drawMove(); try { tell(await f()); } catch (e) { tell(e.message || 'That did not work. Try again.'); } working = false; drawMove(); };
  const here = () => `You have ${points(prog)} medal points and ${prog.bones} bones here.`;
  $('bCloud').onclick = () => wait(async () => { chosen(); await cloud.start(); return 'Your progress is saved online from now on. Link your other devices next.'; }, 'Setting up…');
  $('bPair').onclick = () => wait(async () => { const { code } = await cloud.pair(); $('mPair').textContent = code.slice(0, 4) + '-' + code.slice(4); $('mPair').hidden = false; return 'On your other device open Dog Kart, Trophies, Your save, and type this code there. It works once, for 10 minutes.'; }, 'Getting a code…');
  $('bNostr').onclick = () => { const N = arcade?.N, me = N?.currentSigner(); if (!me) { tell('Sign in first, then press the button again.'); return arcade.openSheet('acct', sel.course); } wait(async () => (await cloud.signIn(me)) ? 'Found your save. ' + here() : (chosen(), cloud.soon(), 'Done.') + ' Signing in on any device brings this save back.', 'Approve the request in your signer…'); };
  $('bLeaveSave').onclick = () => wait(async () => { await cloud.leave(); return 'This device no longer saves online. Everything you have is still here.'; }, 'One moment…');
  $('bWipe').onclick = () => { if (!sure) { sure = true; tell('This deletes the online save for all your devices. Each device keeps what it has. Press again to delete.'); return drawMove(); } wait(async () => { sure = false; await cloud.wipe(); return 'The online save is deleted. Everything you have is still on this device.'; }, 'Deleting…'); };
  const load = () => {
    const t = tidy($('mIn').value); $('mIn').blur(); if (t.length === 8 && SAVES) return wait(async () => { await cloud.join(t); $('mIn').value = ''; return cloud.state === 'ok' ? 'Linked. ' + here() : 'Linked. Your progress comes along as soon as there is a connection.'; }, 'Linking…');
    const q = fromCode(t); if (!q) { tell(SAVES ? 'That code does not look right. A device code has 8 letters and numbers, a progress code 26.' : 'That code does not look right. It has 26 letters and numbers.'); return; } merge(prog, q); saveProg(); redraw(); $('mIn').value = ''; tell('Done. ' + here()); drawMove(); };
  $('bLoad').onclick = load; $('mIn').onkeydown = e => { if (e.key === 'Enter') load(); };
}
function buildMenus() {
  DOGS.forEach((D, i) => { const b = el('button'), im = el('img'); im.src = pics.dogs[D.id]; im.alt = ''; b.append(im, el('span', '', look(D).name)); b.onclick = () => { if (sel.dog === i && b.dataset.seen) return $('bDog').click(); $('dogGrid').querySelectorAll('button').forEach(q => delete q.dataset.seen); b.dataset.seen = 1; pickDog(i, 1); }; $('dogGrid').append(b); }); pickDog(sel.dog);
  KARTS.forEach((K, i) => { const b = el('button'), im = el('img'); im.src = pics.karts[K.id]; im.alt = ''; b.append(im, el('span', '', K.name)); b.onclick = () => { if (sel.kart === i && b.dataset.seen) return $('bKart').click(); $('kartGrid').querySelectorAll('button').forEach(q => delete q.dataset.seen); b.dataset.seen = 1; pickKart(i); }; $('kartGrid').append(b); }); pickKart(sel.kart);
  drawTracks(); drawLocks(); buildTrophies(); buildTune();
  CLASSES.forEach((c, i) => { const b = el('button', i === sel.cls ? 'on' : '', c.name); b.onclick = () => { sel.cls = i; pref.cls = i; savePref(); [...$('cls').children].forEach((q, k) => q.classList.toggle('on', k === i)); if (sel.trial) drawTracks(); }; $('cls').append(b); });
  $('bRace').onclick = () => { sel.trial = false; pickDog(sel.dog); pickKart(sel.kart); go('dogs'); }; $('bTrial').onclick = () => { sel.trial = true; pickDog(sel.dog); pickKart(sel.kart); go('dogs'); }; $('bSet').onclick = () => { buildSettings(); go('set'); };
  $('bDog').onclick = () => { pref.dog = DOGS[sel.dog].id; savePref(); picked(); if (room) { room.sayHello(); stack = []; show('lobby'); return drawLobby(); } go('karts'); }; $('bKart').onclick = () => { drawTracks(); pref.kart = KARTS[sel.kart].id; savePref(); picked(); if (room) { room.sayHello(); stack = []; show('lobby'); return drawLobby(); } go('courses'); };
  $('bTilt').onclick = () => setTilt(!settings.tilt); $('bGo').onclick = () => start(); $('bResume').onclick = () => resume(); $('bRestart').onclick = () => start(); $('bAgain').onclick = () => (room ? lobby() : start()); $('bQuit').onclick = $('bMenu').onclick = () => { leaveRoom(); demo(); };
}
/** Full screen: a button on the title and pause screens, and the F key. On iPhones it explains the Home Screen way. */
async function toggleFull() { if (!canFull()) { if (isPhoneApple()) $('home').showModal(); return; } const on = !isFull(); pref.full = on; savePref(); asked = true; await setFull(on); drawFull(); setTimeout(() => { asked = false; }, 500); }
let asked = false;
function drawFull() { const no = asApp() || !(canFull() || isPhoneApple()); for (const id of ['bFull', 'bFullP']) { $(id).hidden = no; $(id).textContent = isFull() ? 'Exit full screen' : 'Full screen'; } }
$('bSong').onclick = () => { snd.unlock(); snd.nextSong(); snd.music(true); drawSong(); };
$('bFull').onclick = $('bFullP').onclick = toggleFull; $('bHome').onclick = () => $('home').close(); drawFull();
onFull(() => { drawFull(); if (!isFull() && !asked) pause(); });                      // Esc leaves full screen without telling the game, so pause for them
addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && canFull()) toggleFull(); });
/** Tilt steering on or off (from a tap: iPhones ask for permission here). */
async function setTilt(on) { settings.tilt = on; saveSettings(); if (on) await startTilt(); else stopTilt(); if (tilt.say) { settings.tilt = false; saveSettings(); } drawTilt(); if (on) setTimeout(drawTilt, 1700); }
function drawTilt() { const b = $('bTilt'), c = $('oTilt'), m = $('oTiltSay'); b.hidden = !canTilt(); b.textContent = 'Tilt steering: ' + (settings.tilt ? 'on' : 'off'); if (c) c.textContent = settings.tilt ? 'On' : 'Off'; if (m) { m.textContent = tilt.say || (settings.tilt ? 'Hold the phone sideways and turn it like a steering wheel. Your thumb can still steer.' : ''); m.hidden = !m.textContent; } }
function buildSettings() {
  const box = $('opts'); box.replaceChildren(); const say = el('p', 'say', input.wheelName ? 'Wheel found: ' + input.wheelName.slice(0, 48) : input.padName ? 'Controller found: ' + input.padName.slice(0, 48) : 'Plugged-in wheels and controllers show up after you press a button on them.');
  const opt = (name, key, list) => { const l = el('label', '', name), s = el('select'); for (const [v, t] of list) { const o = el('option', '', t); o.value = JSON.stringify(v); o.selected = settings[key] === v; s.append(o); } s.onchange = () => { settings[key] = JSON.parse(s.value); saveSettings(); snd.apply(); layoutTouch(); }; l.append(s); box.append(l); };
  if (canTilt()) { const o = el('div', 'o', 'Steer by tilting the phone'), b = el('button', '', ''), m = el('p', 'say'); b.id = 'oTilt'; m.id = 'oTiltSay'; b.onclick = () => setTilt(!settings.tilt); o.append(b); box.append(o, m); opt('Tilt for full lock', 'tiltMax', [[18, 'A little'], [28, 'Medium'], [40, 'A lot']]); drawTilt(); }
  opt('Touch: gas', 'autoGas', [[true, 'Automatic'], [false, 'Gas button']]); opt('Touch: steer with', 'side', [['right', 'Left thumb'], ['left', 'Right thumb']]); opt('Gears', 'manual', [[false, 'Automatic'], [true, 'Manual (shifter or paddles)']]); opt('Wheel turn for full lock', 'lock', [[180, 'Quarter turn'], [270, 'Three-eighths turn'], [360, 'Half turn'], [540, 'Three-quarter turn'], [900, 'All the way']]); opt('Sounds', 'sound', [[true, 'On'], [false, 'Off']]); opt('Music', 'music', [[true, 'On'], [false, 'Off']]);
  const o = el('div', 'o', 'Racing wheel'), b = el('button', '', 'Set up pedals'); b.onclick = () => setupWheel(t => { say.textContent = t; }); o.append(b); box.append(o, say);
  const H = [['Touch', [['Steer', 'Slide your thumb'], ['Drift, hop, trick', 'Drift'], ['Use item', 'Item']]], ['Keyboard', [['Steer, gas, brake', 'Arrows or WASD'], ['Drift, hop, trick', 'Space or left Shift'], ['Use item', 'E, X or right Shift'], ['Throw behind you', 'Hold down + item'], ['Look back', 'C'], ['Manual gears', 'R up, Q down'], ['Full screen', 'F']]], ['Xbox controller', [['Gas, brake', 'RT or A, LT'], ['Drift, hop, trick', 'RB or B'], ['Use item', 'LB or X'], ['Look back', 'Y']]], ['Logitech G29', [['Drift, hop, trick', 'Right paddle, R2 or ✕'], ['Use item', 'Left paddle, L2, ◯ or ◻'], ['Look back', '△'], ['Manual gears', 'Shifter, or paddles (✕ drifts)']]]];
  $('help').replaceChildren(...H.flatMap(([t, r]) => { const u = el('ul'); for (const [a, c] of r) { const l = el('li', '', a); l.append(el('b', '', c)); u.append(l); } return [el('h3', '', t), u]; }), el('h3', '', 'Thanks to'), credits());
}

function credits() {
  const L = [['Boxer', 'MrMDM', 'https://sketchfab.com/3d-models/boxer-dog-fcbaff6e9aed4768b7992c9eaf449c69', 'CC BY 4.0, changed', 'https://creativecommons.org/licenses/by/4.0/'], ['Golden retriever', 'itzKiiro', 'https://sketchfab.com/3d-models/golden-retriever-textured-dog-a0c58a7f52b74f24a4953cb1bc3a82ec', 'CC BY 4.0, changed', 'https://creativecommons.org/licenses/by/4.0/'], ['Husky', 'iRahulRajput', 'https://sketchfab.com/3d-models/husky-dog-416114c91e3c40e78ed779dab86540ff', 'CC BY 4.0, changed', 'https://creativecommons.org/licenses/by/4.0/'], ['Corgi', 'leijiaoshou', 'https://sketchfab.com/3d-models/corgi-dog-7afb2c8ef92c40819abc690584e6772a', 'CC BY 4.0, changed', 'https://creativecommons.org/licenses/by/4.0/'], ['Spanish mastiff', 'Abrazafarolas', 'https://sketchfab.com/3d-models/spanish-mastiff-d9c1644ffd8b4272af84f8045f59a0c5', 'CC BY 4.0, changed', 'https://creativecommons.org/licenses/by/4.0/'], ['The other dogs (from one Labrador)', 'kenchoo', 'https://sketchfab.com/3d-models/labrador-dog-1f56cfbab07e4fe49b5d9e521c82073a', 'CC BY 4.0, changed', 'https://creativecommons.org/licenses/by/4.0/'], ['Chariot kart', 'David Jávorcsík', 'https://sketchfab.com/3d-models/chariot-go-kart-9aa7755043e542dcaff209eaafe493f7', 'CC BY 4.0, changed', 'https://creativecommons.org/licenses/by/4.0/'], ['Bubble kart, trucks, tractor', 'Kenney', 'https://kenney.nl/assets/car-kit', 'CC0'], ['Racer kart', 'Keith at Fertile Soil Productions', 'https://opengameart.org/content/racing-kart', 'CC0'], ['Music', 'Jason Shaw (Audionautix)', 'https://audionautix.com/', 'CC BY 4.0, shortened', 'https://creativecommons.org/licenses/by/4.0/'], ['Logo lettering', 'Titan One by Rodrigo Fuenzalida', 'https://fonts.google.com/specimen/Titan+One', 'OFL']];
  const u = el('ul', 'thanks'), a = (t, h) => { const q = el('a', '', t); q.href = h; q.target = '_blank'; q.rel = 'noopener'; return q; }; for (const [w, n, h, l, lh] of L) { const i = el('li', '', w), b = el('b'); b.append(a(n, h), ' (', lh ? a(l, lh) : l, ')'); i.append(b); u.append(i); } return u;
}

// ---------- races ----------
async function demo(then = 'title') { const turn = ++turnNo; mode = 'demo'; net = null; stack = []; $('hud').hidden = true; const T = await track('springlake'); if (turn !== turnNo) return; const o = DOGS.map((_, i) => i).sort(() => Math.random() - .5).slice(0, 8); if (!o.includes(sel.dog)) o[3] = sel.dog; G = createRace(T, seedHex(), o.map(d => ({ dog: d })), { cls: 1, laps: 99 }); for (let i = 0; i < 60 * 9; i++) step(G, []); me = o.indexOf(sel.dog); view.load(G, me, null, mine(), styleOf(prog)); snd.engine(0, 0, 0, false); snd.music(true, 1, 'menu'); show(then); }
const mine = () => { const k = []; k[me] = sel.kart; return k; };
async function start() {
  const turn = ++turnNo, T = await track(sel.course, turned()); if (turn !== turnNo) return; net = null; const others = DOGS.map((_, i) => i).filter(i => i !== sel.dog); for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
  const field = sel.trial ? [{ dog: sel.dog, human: true }] : [...others.slice(0, 7).map(d => ({ dog: d })), { dog: sel.dog, human: true, tune: parts() }]; me = field.length - 1; G = createRace(T, seedHex(), field, { cls: sel.cls, trial: sel.trial }); rank(T, field); view.load(G, me, null, mine(), styleOf(prog)); raceOn(T);
}
// ---------- the arcade's leaderboards (time trials) ----------
/** The arcade lives next door on the same site. Without it (a local copy, say) the game simply has no leaderboards. */
async function openArcade() {
  try {
    const at = f => new URL('../arcade/' + f, document.baseURI).href, { createArcade, nostr } = await import(at('kit/arcade.js')), a = createArcade('dogkart', { rules: RULES, onOpen: () => pause() });
    const css = el('link'); css.rel = 'stylesheet'; css.href = at('kit/arcade.css'); document.head.prepend(css); arcade = a; if (nostr && !nostr.framed) { a.N = nostr; nostr.onAuthChange(() => { if (screen === 'move') drawMove(); }); } $('bScores').hidden = $('cArcade').hidden = false; $('bScores').onclick = () => arcade.openSheet('board', sel.course);
  } catch (e) { console.info('No arcade here:', e.message); }
}
/** A trial that can be posted needs the referee's seed; it may come a moment after the countdown began. */
function rank(T, field) {
  run = null; tape = []; $('rPost').hidden = true; if (!sel.trial || !arcade || T.rev) return; const g = G, r = arcade.newRun(sel.course, seed => { if (G !== g || G.tick > 90) return false; copyRace(G, createRace(T, seed, field, { cls: sel.cls, trial: true })); tape = []; return true; }); run = r; copyRace(G, createRace(T, r.seed, field, { cls: sel.cls, trial: true }));
}
function postPanel() {
  const K = G.karts[me], show = !!(run && G.trial && K.done && tape.length); $('rPost').hidden = !show; if (!show) return; const r = run, inputs = tape, cls = sel.cls, dog = K.dog, C = COURSES.find(c => c.id === r.board);
  arcade.showResult($('rPost'), { run: r, score: scoreOf(inputs.length), stats: { lap: Math.round(K.best * 60) }, replay: () => encodeReplay({ board: r.board, seed: r.seed, dog, cls, inputs }), shareText: ok => `${fmt(K.done)} around ${C.name} with my ${look(DOGS[dog]).name} in Dog Kart${ok ? ' (verified)' : ''}!` });
}

function raceOn(T) {
  mode = 'race'; acc = 0; lostT = 0; $('hLine').hidden = true; endT = 0; wrong = 0; resetGear(); snd.unlock(); snd.music(true, 1, T.id, true); songLine(); drawMapBg(T); $('hud').hidden = false; $('hGear').hidden = !settings.manual; stack = []; show(''); document.activeElement?.blur(); shown = {}; if (low && pref.full !== false && canFull() && !isFull()) setFull(true);
}
let songT = 0;
/** Names the song that is on, for a few seconds. */
function songLine() { const t = snd.songTitle(), h = $('hSong'); h.hidden = !(t && settings.music); h.textContent = `♪ ${t}, Jason Shaw`; clearTimeout(songT); songT = setTimeout(() => { h.hidden = true; }, 6000); }
function drawSong() { $('bSong').hidden = !settings.music; $('pSong').textContent = settings.music ? `♪ ${snd.songTitle()}, Jason Shaw` : ''; }
function pause() { if (mode !== 'race' || screen) return; $('pTitle').textContent = net ? 'The race goes on' : 'Paused'; $('bRestart').hidden = !!net; $('bQuit').textContent = net ? 'Leave the room' : 'Quit to menu'; $('hud').hidden = true; drawTilt(); drawSong(); if (!net) { mode = 'paused'; snd.engine(0, 0, 0, false); snd.music(false); } show('pause'); }
function resume() { mode = 'race'; $('hud').hidden = false; snd.music(true, G.karts[me].lap >= G.laps - 1 ? 1.06 : 1); show(''); last = performance.now(); document.activeElement?.blur(); }
addEventListener('online', () => cloud.soon());
document.addEventListener('visibilitychange', () => { if (!document.hidden) cloud.soon(500); if (document.hidden) { if (!net) pause(); snd.music(false); } else if (mode !== 'paused') snd.music(true); });
function results() {
  if (screen === 'results') return; const K = G.karts[me], o = G.karts.slice().sort((a, b) => a.place - b.place); $('rTitle').textContent = G.trial ? 'Time trial' : ['', 'First place! Good dog!', 'Second place', 'Third place'][K.place] || `You finished ${K.place}th`;
  $('bAgain').textContent = net ? 'Back to the room' : 'Race again'; $('bMenu').textContent = net ? 'Leave' : 'Menu'; const key = `${G.T.id}${G.T.rev ? ':rev' : ''}:${G.trial ? 'trial' : sel.cls}`, best = (pref.best ||= {}); let note = 'Best lap ' + fmt(K.best); if (G.trial) { const was = best[key]; if (!was || K.done < was) { best[key] = K.done; savePref(); cloud.soon(); note += was ? `. New record, ${fmt(was - K.done)} faster!` : '. First record set.'; } else note += `. Record ${fmt(was)}`; } payOut(K); if (G.trial && !G.T.rev) { const g = targets(G.T.id, sel.cls), k = g.findIndex(t => K.done > t); if (k >= 0) note = note.replace(/[.!]?$/, m => m || '.') + ` ${MEDALS[k + 1][0].toUpperCase() + MEDALS[k + 1].slice(1)} at ${fmt(g[k] + .001)}`; } $('rPrize').textContent = prizeLine(); prize = null; $('rNote').textContent = note;
  $('rList').replaceChildren(...o.map(k => { const li = el('li', k.k === me ? 'me' : ''), im = el('img'); im.src = pics.dogs[DOGS[k.dog].id]; im.alt = ''; li.append(el('span', '', k.place), im, el('span', '', net?.go.grid[k.k].n || look(DOGS[k.dog]).name), el('span', '', fmt(k.done || 0))); return li; })); $('hud').hidden = true; postPanel(); show('results');
}

// ---------- racing friends ----------
if (!pref.name) pref.name = 'Racer ' + (10 + Math.floor(Math.random() * 90));
const typed = () => { const v = $('fName').value.replace(/\s+/g, ' ').trim().slice(0, 14); if (v) { pref.name = v; savePref(); } $('fName').value = pref.name; };
function joinRoom(code) {
  room?.leave(); room = new Room(code, () => ({ n: pref.name, dog: sel.dog, kart: sel.kart, tune: sel.tune }), { change: drawLobby, go: startOnline, race: m => queue.push(m), stop: () => { if (net) lobby('The host ended the race.'); }, no: () => { $('lSay').textContent = 'Somebody has an older version of the game. Everybody: reload the page.'; },
    closed: why => { room = null; const f = () => { stack = ['title']; show('friends'); $('fSay').textContent = why + '.'; }; if (net) demo('friends').then(f); else f(); } }); stack = []; $('lSay').dataset.note = ''; show('lobby'); drawLobby();
}
function leaveRoom() { room?.leave(); room = null; queue = []; }
function lobby(note) { $('hud').hidden = true; $('lSay').dataset.note = note || ''; if (net) demo('lobby').then(drawLobby); else { show('lobby'); drawLobby(); } }
function drawLobby() {
  if (!room) return; $('lCode').textContent = pretty(room.code); const H = room.isHost; $('lCourse').value = room.set.course; $('lCls').value = room.set.cls; $('lTune').value = room.set.tune ? '1' : ''; $('lCourse').disabled = $('lCls').disabled = $('lTune').disabled = !H; $('myParts').hidden = !room.set.tune; $('bMyTune').textContent = partNames(sel.tune); $('bMyDog').textContent = look(DOGS[sel.dog]).name; $('bMyKart').textContent = KARTS[sel.kart].name;
  $('lList').replaceChildren(...Array.from({ length: room.max }, (_, i) => { const p = room.list[i], li = el('li', p ? (p.id === room.id ? 'me' : '') : 'free'); if (!p) { li.append(el('i'), el('span', '', 'Computer')); return li; } const im = el('img'); im.src = pics.dogs[DOGS[p.dog].id]; im.alt = ''; const s = el('span', '', p.n); s.append(el('small', '', look(DOGS[p.dog]).name + (p.id === room.host ? ', host' : ''))); li.append(im, s); return li; }));
  const host = room.list.find(p => p.id === room.host), note = $('lSay').dataset.note; $('lSay').textContent = room.state === 'wait' ? 'Connecting…' : room.state === 'lost' ? 'No connection. Trying again…' : room.race ? 'A race is running. You are in the next one.' : note ? note : H ? (room.list.length > 1 ? 'You are the host: pick a course and start.' : 'Send the link to friends, or start with computer dogs.') : `Waiting for ${host?.n || 'the host'} to start.`;
  $('bBegin').hidden = !H; $('bBegin').disabled = room.state !== 'on'; $('bBegin').textContent = room.race ? 'End that race' : 'Start race';
}
async function startOnline(g, log) {
  const slot = g.grid.findIndex(q => q.id === room.id); if (slot < 0) return; const q = queue = []; if (log && net?.go.r === g.r) return net.reset();
  const turn = ++turnNo; $('lSay').dataset.note = ''; $('lSay').textContent = 'Here we go…'; const T = await track(g.course); if (turn !== turnNo || !room || q !== queue) return;
  sel.trial = false; me = slot; net = new NetRace(T, g, slot, { now: () => (room ? room.now() : performance.now()), send: m => room?.send(m), perf: () => performance.now(), before: () => view.capture(), nudge: (...a) => view.nudge(...a) }); G = net.shown; view.load(G, me, g.grid.map(p => p.n), g.grid.map(p => (p.id ? p.kart ?? 0 : undefined)), styleOf(prog)); raceOn(T);
}
function buildRooms() {
  $('bOnline').hidden = !SERVER; $('fName').value = pref.name; $('fName').onchange = typed; for (const C of COURSES) if (C.ready) { const o = el('option', '', C.name); o.value = C.id; o.disabled = locked(C); $('lCourse').append(o); } CLASSES.forEach((c, i) => { const o = el('option', '', c.name); o.value = i; $('lCls').append(o); });
  $('lCourse').onchange = $('lCls').onchange = $('lTune').onchange = () => room?.send({ t: 'set', course: $('lCourse').value, cls: +$('lCls').value, tune: !!$('lTune').value });
  const join = () => { const c = cleanCode($('fCode').value); if (!c) { $('fSay').textContent = 'A room code has 8 letters and numbers, like ABCD-2345.'; return; } typed(); $('fCode').blur(); joinRoom(c); };
  $('bOnline').onclick = () => { $('fSay').textContent = ''; go('friends'); }; $('bNew').onclick = () => { typed(); joinRoom(newCode()); }; $('bJoin').onclick = join; $('fCode').onkeydown = e => { if (e.key === 'Enter') join(); }; $('fName').onkeydown = e => { if (e.key === 'Enter') $('fName').blur(); };
  $('bLeave').onclick = () => { leaveRoom(); stack = []; show('title'); }; $('bMyDog').onclick = () => { pickDog(sel.dog); go('dogs'); }; $('bMyKart').onclick = () => { pickKart(sel.kart); go('karts'); }; $('bBegin').onclick = () => room?.send({ t: room.race ? 'stop' : 'go' });
  $('bShare').onclick = async () => { const url = location.origin + location.pathname + '#room=' + room.code; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Dog Kart', text: 'Race me in Dog Kart', url }); else { await navigator.clipboard.writeText(url); $('lSay').textContent = 'Link copied. Send it to your friends.'; } } catch (e) { if (e?.name !== 'AbortError') $('lSay').textContent = 'The code is ' + pretty(room.code); } };
  addEventListener('hashchange', fromLink); addEventListener('pageshow', e => { if (e.persisted && room) location.reload(); });
}
/** A link fills in the code and asks for a name first; a refresh goes straight back into the room. */
function fromLink() {
  const link = /#room=/.test(location.hash), c = cleanCode(location.hash), was = lastRoom(); if (link) history.replaceState(null, '', location.pathname + location.search); if (!SERVER) return;
  if (!room && was && (!link || c === was)) return joinRoom(was); if (!link || (room && room.code === c)) return; const racing = !!net; leaveRoom(); if (racing || mode !== 'demo') demo('friends').then(() => ask(c)); else ask(c);
}
function ask(c) { stack = ['title']; show('friends'); $('fCode').value = c ? pretty(c) : ''; $('fSay').textContent = c ? 'A friend invited you. Check your name, then join.' : 'That room link is not complete.'; }
function netFrame(dt) {
  for (const m of queue.splice(0)) net.take(m); net.frame(packInput(screen || document.hidden ? { steer: 0, gas: 0, brake: 0 } : input.state)); acc = 0;
  if (net.events.length) { G.ev = net.events; view.events(); heard(); G.ev = []; }
  const on = room?.state === 'on'; lostT = on && !room.race && !net.ended ? lostT + dt : 0; if (lostT > 5) return lobby('The race was lost with the connection. Start a new one.');      // the server forgot it
  const t = net.catching ? 'Catching up…' : !on ? 'No connection. Trying again…' : !net.live(me) ? 'The computer is driving for you' : ''; $('hLine').hidden = !t || !!G.karts[me].done; $('hLine').textContent = t;
}

// ---------- race display ----------
let shown = {}; const put = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };
const say = (t, s = 1.2) => { $('hMsg').textContent = t; $('hMsg').classList.add('on'); msgT = s; };
let mapT = null; function drawMapBg(T) { const c = el('canvas'); c.width = c.height = 220; const x = c.getContext('2d'), a = Math.min(...T.px), b = Math.max(...T.px), p = Math.min(...T.pz), q = Math.max(...T.pz), k = 188 / Math.max(b - a, q - p); mapT = (u, v) => [110 + (u - (a + b) / 2) * k, 110 + (v - (p + q) / 2) * k]; const path = () => { x.beginPath(); for (let i = 0; i <= T.n; i += 3) x[i ? 'lineTo' : 'moveTo'](...mapT(T.px[i % T.n], T.pz[i % T.n])); x.closePath(); }; x.fillStyle = 'rgba(60,150,190,.75)'; for (const w of T.water) { x.beginPath(); for (let i = 0; i < w.g.length; i += 2) x[i ? 'lineTo' : 'moveTo'](...mapT(w.g[i] / 10, w.g[i + 1] / 10)); x.save(); x.globalCompositeOperation = 'source-over'; if (w.name === 'Spring Lake') x.fill(); x.restore(); } x.lineJoin = 'round'; path(); x.strokeStyle = 'rgba(15,25,20,.75)'; x.lineWidth = 13; x.stroke(); path(); x.strokeStyle = '#fff'; x.lineWidth = 7; x.stroke(); const s = mapT(T.px[0], T.pz[0]); x.fillStyle = '#17201b'; x.fillRect(s[0] - 6, s[1] - 2, 12, 4); mapBg = c; }
function hud(dt) {
  const K = G.karts[me], T = G.T, n = K.place; put('hPlace', G.trial ? '' : n); put('hOrd', G.trial ? '' : ['', 'st', 'nd', 'rd'][n] || 'th'); put('hLap', `Lap ${Math.min(G.laps, Math.max(1, K.lap + 1))}/${G.laps}`); put('hTime', fmt(K.done || Math.max(0, G.t - (COUNT - .6)))); put('hBones', K.bones); put('hRoad', T.roads[T.roadAt[K.i]] || 'Dog run (not a real road)');
  let it = K.item; if (K.roll > 0) { rollT -= dt; if (rollT <= 0) { rollT = .09; shown.r = ITEMS[Math.floor(Math.random() * ITEMS.length)]; snd.S.roll(); } it = shown.r; } if (shown.it !== it) { shown.it = it; $('hItemImg').hidden = !it; if (it) $('hItemImg').src = pics.items[it]; $('hItem').classList.toggle('has', !!it); } put('hCount', K.count > 1 ? '×' + K.count : '');
  if (settings.manual) { put('hGearN', K.gear); $('hRpm').style.width = Math.min(100, K.rpm * 92) + '%'; const g = $('hGear').classList; g.toggle('ready', K.rpm > .86 && K.rpm <= 1.04 && K.gear < 6); g.toggle('over', K.rpm > 1.04); }
  if (msgT > 0 && (msgT -= dt) <= 0) $('hMsg').classList.remove('on'); const d = Math.cos(K.hd - T.hd[K.i]); wrong = d < -.35 && K.v > 3 && !K.spin ? wrong + dt : 0; if (wrong > .9) { say('Wrong way!', .4); }
  const x = $('map').getContext('2d'); x.clearRect(0, 0, 220, 220); x.drawImage(mapBg, 0, 0); for (const q of G.karts.slice().sort((a, b) => (a.k === me) - (b.k === me))) { const [u, v] = mapT(q.x, q.z), m = q.k === me; x.beginPath(); x.arc(u, v, m ? 10 : 6.5, 0, 7); x.fillStyle = DOGS[q.dog].kart; x.fill(); x.lineWidth = m ? 4 : 2; x.strokeStyle = m ? '#ffc81f' : '#fff'; x.stroke(); }
}
function heard() { // sounds, messages and rumble for what just happened
  for (const e of G.ev) { const mine = e.k === me, S = snd.S, K = G.karts[e.k], near = K && Math.hypot(K.x - G.karts[me].x, K.z - G.karts[me].z) < 30, D = K && DOGS[K.dog]; switch (e.type) {
    case 'count': S.count(1); $('lights').hidden = false; [...$('lights').children].forEach((q, i) => { q.className = i < 4 - e.n ? 'r' : ''; }); break; case 'go': S.count(0); [...$('lights').children].forEach(q => { q.className = 'g'; }); setTimeout(() => { $('lights').hidden = true; }, 800); break;
    case 'splash': if (near) S.splat(); break;
    case 'sand': if (mine) { S.splat(); say('Sandy hill!', .8); } break;
    case 'start': if (mine) { say('Zoomies start!'); S.boost(); } break; case 'stall': if (mine) say('Too early!'); break; case 'box': if (mine) S.box(); break; case 'got': if (mine) { S.got(); } break; case 'bone': if (mine) S.bone(); break; case 'pad': case 'boost': case 'mini': if (mine) S.boost(); break; case 'hop': if (mine) S.hop(); break; case 'spark': if (mine) S.spark(e.n); break; case 'jump': if (mine) S.jump(); break; case 'glide': if (mine) { say('River glide!'); S.boost(); } break; case 'land': if (mine) S.land(); break; case 'trick': if (mine) snd.bark(D.size, 1, .25); break;
    case 'wall': if (mine) { S.wall(); rumble(.7, 140); } break; case 'bump': if (mine || e.b === me) { S.bump(); rumble(.4, 90); } break; case 'bounce': break; case 'shift': if (mine) S.shift(e.good); break; case 'block': if (near) S.block(); break;
    case 'bonk': if (near) S.bonk(); if (mine) { rumble(.6, 160); say('Roadworks!', .9); } break;
    case 'hit': if (near) { ['mud', 'hydrant', 'sprinkler', 'geese', 'swans', 'frogs', 'bass'].includes(e.how) ? S.splat() : S.hit(); if (['van', 'garbage', 'tractor'].includes(e.how)) S.honk(); snd.bark(D.size * .8, 1, .2); } if (mine) { rumble(1, 320); if (HAZ[e.how]) say(HAZ[e.how].name + '!', 1); } if (e.by === me && !mine) say(`Got ${D.nick}!`, .9); break;
    case 'use': if (near) { if (e.item === 'bark') snd.bark(D.size, 3, .5); else if (e.item.startsWith('zoom')) S.boost(); else if (e.item === 'squeaky') S.squeak(); else S.throw(); } break;
    case 'lap': if (mine) { S.lap(); if (e.lap === G.laps) { say('Final lap!', 1.6); snd.music(true, 1.06); } } break; case 'finish': if (mine) { S.finish(); say(G.trial ? 'Finished!' : `${e.place}${['', 'st', 'nd', 'rd'][e.place] || 'th'} place!`, 3); if (!net) { payOut(K); if (prize?.opened.length) setTimeout(() => say('Something new unlocked!', 2.5), 1400); else if (prize?.medal) setTimeout(() => say(`New ${MEDALS[prize?.medal || 1]} medal!`, 2), 1400); } } break; } }
}

// ---------- menus with a controller or wheel ----------
function navigate(p) { const scope = $(screen), all = [...scope.querySelectorAll('button:not(:disabled),select')].filter(b => b.offsetParent && b.tabIndex >= 0); let f = document.activeElement; if (!all.includes(f)) f = null; if (p.back) return back(); if (p.ok) { snd.unlock(); return f ? (f.tagName === 'SELECT' ? cycle(f, 1) : f.click()) : all[0]?.focus(); } const dx = (p.right ? 1 : 0) - (p.left ? 1 : 0), dy = (p.down ? 1 : 0) - (p.up ? 1 : 0); if (!dx && !dy) return; if (!f) return all[0]?.focus(); if (f.tagName === 'SELECT' && dx) return cycle(f, dx); const r = f.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; let b, bs = 1e9; for (const q of all) { if (q === f) continue; const s = q.getBoundingClientRect(), ux = s.x + s.width / 2 - cx, uy = s.y + s.height / 2 - cy, al = ux * dx + uy * dy, ac = Math.abs(ux * dy) + Math.abs(uy * dx); if (al < 8) continue; const sc = al + ac * 2.2; if (sc < bs) { bs = sc; b = q; } } if (b) { b.focus(); b.scrollIntoView({ block: 'nearest' }); if (b.parentElement.classList.contains('grid')) { b.click(); b.dataset.seen = 1; } } }
function cycle(s, d) { s.selectedIndex = (s.selectedIndex + d + s.options.length) % s.options.length; s.dispatchEvent(new Event('change')); }

function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(.1, (now - last) / 1000 || 0); last = now; if (!G) return; input.counting = G.phase === 'count'; const p = poll(dt, mode === 'race' && !screen); if (arcade?.isSheetOpen()) { p.pause = 0; } else if (screen) navigate(p); if (p.pause) { if (mode === 'paused' && screen === 'pause') resume(); else if (screen && screen !== 'pause' && screen !== 'results' && stack.length) back(); else pause(); }
  if (mode === 'paused') { view.draw(1, 0, 'race'); return; }
  view.lookBack = mode === 'race' && input.state.look; acc += dt; let n = 0; if (net && mode === 'race') netFrame(dt); else while (acc >= TICK && n++ < 6) { acc -= TICK; view.capture(); const I = []; if (mode === 'race') { I[me] = packInput(input.state); if (run && !G.karts[me].done) { tape.push(I[me]); if (G.tick > 90) run.lock(); } } step(G, I); view.events(); if (mode === 'race') heard(); } if (n >= 6) acc = 0;
  const K = G.karts[me], done = mode === 'race' && K.done; if (done && (endT += dt) > 3.6 && (net ? net.ended : G.over || G.trial)) results(); if (net?.ended && screen !== 'results' && (endT += dt) > 3) results();
  view.shift = screen !== 'title' ? [0, 0] : innerWidth > innerHeight ? [.2, .06] : [0, .16];                  // keep the dog clear of the logo
  view.draw(net ? net.part() : acc / TICK, dt, mode === 'demo' || done ? 'orbit' : 'race'); if (screen === 'dogs' || screen === 'karts') view.showroom(screen === 'dogs' ? peek.dog : sel.dog, dt, $(screen === 'dogs' ? 'turn' : 'turnK').getBoundingClientRect(), screen === 'karts' ? peek.kart : sel.kart, styleOf(prog)); else if (screen === 'shop') view.showroom(sel.dog, dt, $('turnS').getBoundingClientRect(), sel.kart, trying(), slot === 'flame');
  if (mode === 'race') { if (!screen) hud(dt); snd.engine(Math.abs(K.v), G.phase === 'count' ? .4 + (input.state.gas > .3 ? .5 : 0) : K.rpm, K.boost > 0, !screen); }
}
async function boot() { await Promise.all([Promise.race([document.fonts?.load('800 40px Overpass'), new Promise(r => setTimeout(r, 1800))]).catch(() => {}), loadDogs(), loadKarts(), loadLogo()]); pics = makePictures(); $('hBoneImg').src = pics.items.bone; view = createView($('c'), { low }); buildMenus(); buildRooms(); bindTouch($('touch')); await demo(); $('load').remove(); cloud.sync(); await Promise.race([openArcade(), new Promise(r => setTimeout(r, Q.get('go') ? 4000 : 0))]); if (Q.get('go')) { sel.trial = Q.get('go') === 'trial'; await start(); } else fromLink(); requestAnimationFrame(frame); }
boot().catch(e => { console.error(e); $('loadT').textContent = 'Dog Kart could not start: ' + e.message; });
globalThis.DK = { get G() { return G; }, get view() { return view; }, input, settings, get me() { return me; }, get net() { return net; }, get room() { return room; }, packInput };
