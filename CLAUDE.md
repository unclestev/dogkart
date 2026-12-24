# Dog Kart: notes for Claude

- Repo `unclestev/dogkart`, unclestev identity only. GitHub Pages serves `main`: a push goes live. Push only when the owner says so.
- **Must work on a phone with touch** (owner: "a must"). Check 844x390 and 390x844 for every screen change.
- Owner's hardware: Logitech G29 with shifter, Xbox controller, iPhone. The G29 is usually not attached: test with `tests/input.test.mjs` and say "untested on the real wheel".
- No Nintendo names, characters, items or music. No real brand logos.
- Courses follow real roads; anything invented (jump stretches) is labelled as not a real road. Owner agreed: 60-90 second laps, 3 laps.
- `js/sim.js` must stay repeatable (no Math.random/sin/sqrt/clock; use `dmath.js`). The arcade's referee replays time trials to verify them, and online rooms rely on it too. Bump `RULES` when a change alters how a race plays out.
- Arcade (`unclestev/arcade`, checked out next door): this game loads its kit from `../arcade/kit/` for sign-in and best times (time trials only, one board per course). The arcade holds a copy of the rules and courses in its `dogkart/`. After changing `sim.js`, `track.js`, `dmath.js`, `dogs.js`, `replay.js`, `arcade/verify.js` or a course, run `node tools/to-arcade.mjs` and push both, or new runs are refused. A push to the arcade also redeploys its referee: ask first.
- All code is served from this site (no CDN scripts), matching the arcade's security policy (they share an address, so keep the page's policy as strict as the arcade's).
- Towns: house and shop spots are real map data, moved back only to clear the fence. Shop names are invented; downtown rows (`downtown` in `tools/extras.mjs`) are filled in, and marks placed with `at` are not at real spots. Public buildings use real names.
- Owner asked for Oswego to pass downtown and Oswego High School (orange and navy).
- Online rooms: `js/net.js`, `rooms/` (see `rooms/README.md`). `core.js` holds copies of the dog count and course ids. New state in `sim.js` must be added to `copyRace` (karts copy themselves). The room server is its own Cloudflare Worker: never change existing Cloudflare settings, and ask before putting anything online.
- The mutt is modelled on the owner's description: half Husky/German Shepherd, half Staffie/Pit Bull, brindle, lean, about 55 lb.
