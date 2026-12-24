# Dog Kart: notes for Claude

- Repo `unclestev/dogkart`, unclestev identity only. GitHub Pages serves `main`: a push goes live. Push only when the owner says so.
- **Must work on a phone with touch** (owner: "a must"). Check 844x390 and 390x844 for every screen change.
- Owner's hardware: Logitech G29 with shifter, Xbox controller, iPhone. The G29 is usually not attached: test with `tests/input.test.mjs` and say "untested on the real wheel".
- No Nintendo names, characters, items or music. No real brand logos.
- Courses follow real roads; anything invented (jump stretches) is labelled as not a real road. Owner agreed: 60-90 second laps, 3 laps.
- `js/sim.js` must stay repeatable (no Math.random/sin/sqrt/clock; use `dmath.js`). It is planned to go into the owner's arcade (`unclestev/arcade`, see its `kit/README.md`), which replays runs to verify scores, and online rooms rely on it too. Bump `RULES` when a change alters how a race plays out.
- All code is served from this site (no CDN scripts), matching the arcade's security policy.
- Agreed next: the other four courses, then online private rooms by code (up to 8, computer dogs fill gaps). The room server is a new Cloudflare Worker: never change existing Cloudflare settings, and ask before putting anything online.
- The mutt is modelled on the owner's description: half Husky/German Shepherd, half Staffie/Pit Bull, brindle, lean, about 55 lb.
