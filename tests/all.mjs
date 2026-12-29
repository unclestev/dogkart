// Every test, side by side. node tests/all.mjs
import { spawn } from 'node:child_process';
import { COURSES } from '../js/courses.js';
const jobs = [['tests/input.test.mjs'], ['tests/progress.test.mjs'], ['tests/saves.test.mjs'], ...COURSES.map(c => ['tests/sim.test.mjs', c.id]), ['tests/rooms.test.mjs'], ['tests/arcade.test.mjs'], ...['good', 'phones', 'bad', 'drops', 'late', 'alone'].map(s => ['tests/net.test.mjs', s])];
const res = await Promise.all(jobs.map(a => new Promise(r => { let o = ''; const p = spawn(process.execPath, a); p.stdout.on('data', d => { o += d; }); p.stderr.on('data', d => { o += d; }); p.on('close', c => { console.log(c ? 'FAIL' : 'ok  ', a.join(' ')); if (c) console.log(o); r(c); }); })));
process.exit(res.some(Boolean) ? 1 : 0);
