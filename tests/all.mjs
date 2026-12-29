// Every test, a few side by side. node tests/all.mjs
import { spawn } from 'node:child_process'; import { availableParallelism } from 'node:os';
import { COURSES } from '../js/courses.js';
const jobs = [['tests/input.test.mjs'], ['tests/progress.test.mjs'], ['tests/saves.test.mjs'], ...COURSES.map(c => ['tests/sim.test.mjs', c.id]), ...COURSES.map(c => ['tests/tune.test.mjs', c.id]), ['tests/rooms.test.mjs'], ['tests/arcade.test.mjs'], ...['good', 'phones', 'bad', 'drops', 'late', 'alone'].map(s => ['tests/net.test.mjs', s])];
const one = a => new Promise(r => { let o = ''; const p = spawn(process.execPath, a); p.stdout.on('data', d => { o += d; }); p.stderr.on('data', d => { o += d; }); p.on('close', c => { console.log(c ? 'FAIL' : 'ok  ', a.join(' ')); if (c) console.log(o); r(c); }); }), left = [...jobs], res = [];
await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 1) }, async () => { while (left.length) res.push(await one(left.shift())); }));
process.exit(res.some(Boolean) ? 1 : 0);
