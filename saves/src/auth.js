// Who signed this request? (NIP-98) The player's key never comes here, only a signature good for this one request and two minutes.
import { verifyEvent } from './vendor/nostr.js'; import { No, sha } from './core.js';
export async function whoSigned(header, url, text, now = Date.now()) {
  if (!header.startsWith('Nostr ') || header.length > 8000) throw new No(401, 'Sign in with Nostr first.');
  let ev; try { ev = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(header.slice(6).trim()), c => c.charCodeAt(0)))); } catch { throw new No(401, 'Bad Nostr sign-in.'); }
  const tag = k => (Array.isArray(ev?.tags) ? ev.tags : []).find(t => Array.isArray(t) && t[0] === k)?.[1];
  if (ev?.kind !== 27235 || !/^[0-9a-f]{64}$/.test(ev.pubkey || '') || !(Math.abs(now / 1000 - ev.created_at) <= 120)) throw new No(401, 'That sign-in has expired. Try again.');
  if (tag('u') !== url || tag('method') !== 'POST' || tag('payload') !== await sha(text)) throw new No(401, 'That sign-in was for something else.');
  if (!verifyEvent(ev)) throw new No(401, 'Bad signature.'); return ev.pubkey;
}
