// Copies what the arcade's referee needs to check a run (rules, course files, verify module) into the arcade repo.
//   node tools/to-arcade.mjs [path to arcade]      copy
//   node tools/to-arcade.mjs [path] --check         only say whether the arcade's copy is up to date
// Run it, and push the arcade, whenever sim.js, tune.js, hazards.js, track.js, dmath.js, dogs.js, replay.js or a course changes; otherwise new runs are refused.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { COURSES } from '../js/courses.js';
const me = fileURLToPath(new URL('..', import.meta.url)), args = process.argv.slice(2), check = args.includes('--check'), to = (args.find(a => !a.startsWith('--')) || me + '../arcade') + '/dogkart/';
if (!existsSync(to + '../games.js')) { console.error('No arcade at', to + '..'); process.exit(1); }
const files = [['arcade/verify.js', 'verify.js'], ['img/favicon.svg', 'icon.svg'], ...['sim', 'tune', 'hazards', 'track', 'dmath', 'dogs', 'replay'].map(n => [`js/${n}.js`, `js/${n}.js`]), ...COURSES.map(c => [`js/tracks/${c.id}.js`, `js/tracks/${c.id}.js`])], text = f => (existsSync(f) ? readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : null); let old = 0;
mkdirSync(to + 'js/tracks', { recursive: true });
for (const [a, b] of files) if (text(me + a) !== text(to + b)) { old++; if (!check) writeFileSync(to + b, text(me + a)); }
console.log(check ? (old ? `${old} files in the arcade are out of date` : 'the arcade is up to date') : `${old} files copied`); process.exit(check && old ? 1 : 0);
