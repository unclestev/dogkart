# Dog Kart

Kart racing with dogs, on courses that follow real roads. Runs in the browser: phone touch, keyboard, Xbox controller or Logitech G29.

**Play:** https://unclestev.github.io/dogkart/

- **Dogs:** 15 breeds, each with its own speed, pickup, handling, weight and off-road grip. The American Bulldog is earned with medals.
- **Karts:** six to pick from, and a rowboat and a gold kart to earn. They only change the looks, so every kart is fair.
- **Medals and bones:** a top-three finish in each speed class, or a good time trial, earns a medal; medal points open a dog, karts, reverse courses and looks. Bones you collect buy paint, bandanas, wheels and boost colors. Progress stays in the browser; a 26-character code moves it to another device.
- **Courses:** Spring Lake (Traverse City, MI), Addison, Bensenville, Oswego and Yorkville (IL). Win Spring Lake to unlock Spring Lake Shore, off road around the water. Map: `docs/routes.svg`.
- **Full screen:** a button on the title and pause screens, or F on a keyboard. iPhones only allow it from the Home Screen (Share, Add to Home Screen); the button explains that.
- **Hazards:** mail and garbage trucks, a tractor, geese, swans, a sandy hill (slow going unless you boost or keep to the packed side), skunks, burst hydrants, sprinklers and roadworks; at the lake frogs, a snapping turtle, black bears and a giant bass that grabs you; each with a warning sign.
- **Steering:** thumb, tilting the phone (Controls or the pause screen), keys, stick or wheel.
- **Modes:** race against 7 computer dogs, a time trial, or up to 8 friends in a private room with a code. Time trials can be posted to the UncleStev Arcade's verified leaderboards.

## Working on it

No build step. Serve the folder (`node tools/serve.mjs`) and open it. Tests: `npm test` (Node 22+).

| Path | What it is |
|---|---|
| `js/sim.js` | The race rules. Repeatable: same seed and inputs give the same race |
| `js/progress.js`, `js/times.js` | Medals, bones, unlocks, the shop and the transfer code; times to beat (`node tools/build-times.mjs`) |
| `js/tune.js` | Kart tuning: three parts, each stock or one of two trade-offs. Time trials are always stock |
| `js/save.js`, `js/cloud.js`, `saves/` | Online saves shared between a player's devices: merge rules, the game's side, the Cloudflare Worker (`saves/README.md`) |
| `js/reverse.js` | Turns a course's data around for the reverse courses |
| `js/hazards.js`, `js/hazview.js` | Hazards: the rules (part of the race), and how they look |
| `js/track.js`, `js/tracks/` | Course data and geometry helpers (generated files) |
| `js/view.js`, `js/world.js`, `js/shade.js`, `js/racer.js` | Drawing: race, scenery, surface detail, dogs and karts |
| `js/places/`, `js/town.js`, `js/street.js` | Real businesses along the roads (`tools/build-places.mjs`), their buildings and signs, and street life: looks only |
| `js/karts.js`, `models/`, `music/` | The garage, the 3D files, the songs. Credits: `models/CREDITS.md` |
| `js/input.js`, `js/audio.js`, `js/main.js` | Controls, sound, menus and race display |
| `tools/routes.mjs`, `tools/extras.mjs` | Which real roads each course follows; its jumps, boosts and items |
| `tools/build-tracks.mjs` | Builds a course: `node tools/build-tracks.mjs springlake` |
| `js/town.js`, `js/landmarks.js` | Town scenery and landmark models (`tools/landmark-view.html` shows them) |
| `tools/build-lake.mjs`, `js/lakeside.js`, `js/critters.js` | The off-road lake course: its builder, the lake and shore, the animals |
| `tools/tour.html` | Contact sheet of a course (`?c=oswego&at=0,.1&h=45`) |
| `tools/dog-view.html` | Viewer for dogs and karts (`?dog=mutt&kart=1&yaw=0.5`) |
| `tools/build-labs.mjs`, `tools/build-lab-coats.py` | Turn the downloaded Labrador into the labs and the breeds without a model of their own: shape, pose, coats |
| `tools/rig-dogs.py` | Gives the downloaded golden, husky, corgi and Spanish mastiff the Labrador's bones, so `build-labs.mjs` can seat them |
| `tools/serve.mjs` | Local server for playing and testing: `node tools/serve.mjs` |
| `tools/build-dogs.mjs`, `tools/build-own-karts.mjs`, `tools/build-karts.mjs` | Make the files in `models/` |
| `tools/build-logo.py`, `tools/logo.html` | Make the logo and app icon |

Map data © OpenStreetMap contributors, available under the Open Database License. Ground heights: Open-Meteo (Copernicus DEM). Docks, islands and depths at Spring Lake: traced from USGS aerial photos (public domain). 3D: three.js (MIT, `vendor/three`).
