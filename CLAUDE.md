# Dog Kart: notes for Claude

- Repo `unclestev/dogkart`, unclestev identity only. GitHub Pages serves `main`: a push goes live. Push only when the owner says so.
- **Must work on a phone with touch** (owner: "a must"). Check 844x390 and 390x844 for every screen change.
- Owner's hardware: Logitech G29 with shifter, Xbox controller, iPhone. The G29 is usually not attached: test with `tests/input.test.mjs` and say "untested on the real wheel".
- No Nintendo names, characters, items or music. No real brand logos.
- Courses follow real roads; anything invented (jump stretches) is labelled as not a real road. Owner agreed: 60-90 second laps, 3 laps.
- `js/sim.js` must stay repeatable (no Math.random/sin/sqrt/clock; use `dmath.js`). The arcade's referee replays time trials to verify them, and online rooms rely on it too. Bump `RULES` when a change alters how a race plays out.
- Arcade (`unclestev/arcade`, checked out next door): this game loads its kit from `../arcade/kit/` for sign-in and best times (time trials only, one board per course). The arcade holds a copy of the rules and courses in its `dogkart/`. After changing `sim.js`, `hazards.js`, `track.js`, `dmath.js`, `dogs.js`, `replay.js`, `arcade/verify.js` or a course, run `node tools/to-arcade.mjs` and push both, or new runs are refused. A push to the arcade also redeploys its referee: ask first.
- All code is served from this site (no CDN scripts), matching the arcade's security policy (they share an address, so keep the page's policy as strict as the arcade's).
- Towns: house and shop spots are real map data, moved back only to clear the fence. Shop names are invented; downtown rows (`downtown` in `tools/extras.mjs`) are filled in, and marks placed with `at` are not at real spots. Public buildings use real names.
- Spring Lake: the owner knows the place. Only a couple of cottages at the lake's west end, woods everywhere else (`homes` in `tools/extras.mjs`; USGS aerial photos agree). Swans there, not geese. The blueberry hill and the old bulldozer on the lake side (`hills`) are the owner's wishes, placed for the game.
- Owner asked for Oswego to pass downtown and Oswego High School (orange and navy).
- Online rooms: `js/net.js`, `rooms/` (see `rooms/README.md`). `core.js` holds copies of the dog count and course ids. New state in `sim.js` must be added to `copyRace` (karts copy themselves). The room server is its own Cloudflare Worker: never change existing Cloudflare settings, and ask before putting anything online.
- Graphics goal (owner): the style and level of Mario Kart 7, dogs and karts included. Owner's laptop has Intel UHD 620 graphics: about 60 fps at 1280x720 on 2026-12-24; keep it there. Far dogs, karts and trees have light versions; shadows refresh every other frame and switch off by themselves on slow devices.
- Karts are looks only (`js/karts.js`): never give them stats, the leaderboards depend on it. Kart numbers travel in rooms, so add new karts at the end of the list.
- Hazards depend only on the course and race clock (`js/hazards.js`); knocked barrels (`off`) are the only state.
- Outside models and music: free licenses only, recorded in `models/CREDITS.md` and shown under Controls (the chariot's credit is required).
- Tilt steering needs a tap to ask permission on iPhones; the thumb always overrides it.
- The mutt is modelled on the owner's description: half Husky/German Shepherd, half Staffie/Pit Bull, brindle, lean, about 55 lb.
