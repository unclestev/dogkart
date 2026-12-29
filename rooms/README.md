# Rooms: the server behind racing friends

A small Cloudflare Worker that connects up to 8 racers in a private room of Dog Kart. The game's side is `js/net.js` (race syncing and the line to this server) and the room screens in `js/main.js`. Same shape as explorer3D's rooms server, but a server of its own.

- One Durable Object per room code (`src/worker.js`); what a room does is in `src/core.js`, tested by `tests/rooms.test.mjs`, and whole races over bad lines by `tests/net.test.mjs`.
- **It never runs the race.** Every device runs the same repeatable race; the server passes on everybody's steering in one order for all. Each device shows its own guess of "now" and redoes the last moments when a guess was wrong.
- The one thing it decides: a racer silent for about 2 seconds is driven by the computer from an exact moment on, and gets the wheel back at an exact moment. Somebody who reconnects gets the whole race so far and runs it again in a second or so.
- **Saves nothing**: no database, no log of names. Messages are rebuilt field by field before they are passed on. The steering of the current race is kept in memory until the race ends.
- The host (whoever has been in the room longest) picks course, speed and stock or tuned karts, and starts. In a stock room the server drops everybody's parts. Computer dogs fill the free places.
- Only pages of `ALLOWED_ORIGINS` may connect (a browser rule; a script can fake it). Joining is limited to 20 a minute per address, a racer to 30 messages a second. No accounts, passwords, keys or secrets.
- `DOG_COUNT`, `TUNE_COUNT` and `COURSE_IDS` in `core.js` must match the game (a test checks).

## Try it on this computer

    cd rooms
    npx wrangler dev --port 8788 --var "ALLOWED_ORIGINS:http://localhost:8020"

Then open the game at http://localhost:8020: on localhost it always uses `ws://localhost:8788`. No Cloudflare account is needed. Test players: `node tools/room-bot.mjs <CODE> 3`.

## Online since 2026-12-24

At `wss://dogkart-rooms.sfailla.workers.dev` (`LIVE` in `js/net.js`; empty it to hide Friends in the game). Set up by the owner in the Cloudflare dashboard, in the account that has `explorer3d-rooms`: **Workers & Pages -> Create application -> GitHub**, repository `dogkart`, name `dogkart-rooms`, no build command, deploy command `npx wrangler deploy --config rooms/wrangler.toml`.

A push to `main` deploys it again; a race going on at that moment is lost. If a push starts no build, check that Cloudflare's GitHub app is allowed into `dogkart` (Worker -> Settings -> Build -> Manage).

## Free plan

100,000 requests a day, 20 incoming messages counting as one, shared with the account's other Workers. A racer sends about 16 messages a second: roughly 4 hours a day of full 8-friend racing, or 8 hours with 4 friends. Over it, rooms stop until midnight UTC; racing alone carries on.
