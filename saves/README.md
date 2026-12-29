# Saves: the server behind online saves

A small Cloudflare Worker that keeps a player's medals, bones, bought looks, record times and chosen dog and kart in step between their devices. The game's side is `js/cloud.js` and the "Your save" screen in `js/main.js`. A server of its own, separate from the rooms.

- **Optional.** Nothing is sent until the player taps "Save online". The game saves on the device first and works without a connection.
- **No account needed.** A device gets a random token of its own. "Link another device" makes a code that works once, for ten minutes. A Nostr sign-in can be added; it finds the save again even when every device is lost. The player's key stays in their signer: it signs one request (NIP-98), the same kind the arcade's referee uses.
- **What it keeps:** the save (`js/save.js`), a fingerprint of each device's token with the day it was last seen, and the Nostr public key if one was added. No names, email or addresses. "Delete online save" removes it all at once.
- **Merging** (`js/save.js`, shared with the game) is safe in any order: medals keep the best, records the fastest, bones are counted per device with the price of what is owned taken off, the newest choice of dog and looks wins. So never raise a price in `SHOP`.
- **It trusts the game.** Somebody can cheat their own save. It opens looks and extras for them alone; the leaderboards never read it.
- One Durable Object per save, per device code and per Nostr account (`src/worker.js`); the rules are in `src/core.js`, tested by `tests/saves.test.mjs`. At most 10 devices a save.
- Only pages of `ALLOWED_ORIGINS` may use it. Limits per address and minute: 60 requests, 5 new saves, 10 tries at a code or sign-in. No secrets to set.
- `src/vendor/nostr.js` is the arcade's pinned copy (`arcade/kit/vendor/`), used here only to check signatures.

## Try it on this computer

    cd saves
    npx wrangler dev --port 8789 --var "ALLOWED_ORIGINS:http://localhost:8020"

Then open the game at http://localhost:8020: on localhost it always uses `http://localhost:8789`. No Cloudflare account is needed.

## Putting it online (not done yet)

1. Push the repository, so Cloudflare can see `saves/`. Online saves stay hidden in the game until step 3.
2. The owner, in the Cloudflare dashboard, in the account that has `dogkart-rooms`: **Workers & Pages -> Create application -> GitHub**, repository `dogkart`, name `dogkart-saves`, no build command, deploy command `npx wrangler deploy --config saves/wrangler.toml`. `dogkart-rooms` is not touched.
3. Check that https://dogkart-saves.sfailla.workers.dev answers "Dog Kart saves", put that address in `LIVE` in `js/cloud.js`, and push again.

A push to `main` then deploys it by itself, like the rooms. Saves are kept.

## Free plan

100,000 requests a day, shared with the account's other Workers. A player uses a handful per visit: one on opening, one after each race or purchase.
