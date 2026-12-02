import { timingSafeEqual } from 'node:crypto';

/** Truncate text for logs. */
export function truncate(text, max = 200) {
  const s = String(text ?? '');
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

/**
 * Split a long reply into chunks that fit a channel's text limit,
 * preferring paragraph breaks, then line breaks, then spaces.
 */
export function chunkText(text, limit = 2000) {
  const s = String(text ?? '').trim();
  if (!s) return ['…'];
  if (s.length <= limit) return [s];
  const chunks = [];
  let rest = s;
  while (rest.length > limit) {
    const min = Math.floor(limit * 0.5);
    let cut = rest.lastIndexOf('\n\n', limit);
    if (cut < min) cut = rest.lastIndexOf('\n', limit);
    if (cut < min) cut = rest.lastIndexOf(' ', limit);
    if (cut < min) cut = limit;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

const COMMANDS = new Set(['start', 'help', 'agent', 'status', 'lang', 'reset']);

/**
 * Parse `/command[@BotName] arg` messages.
 * Returns `{ name, arg, raw }` or `null` when the text is not a command.
 */
export function parseCommand(text) {
  const m = /^\s*\/([a-zA-Z0-9_]+)(?:@\S+)?(?:\s+([\s\S]*))?$/.exec(String(text ?? ''));
  if (!m) return null;
  const raw = m[1];
  const name = raw.toLowerCase();
  if (!COMMANDS.has(name)) return { name: 'unknown', raw, arg: '' };
  return { name, raw, arg: (m[2] || '').trim() };
}

/** Constant-time string comparison. */
export function safeEqual(a, b) {
  const ba = Buffer.from(String(a ?? ''));
  const bb = Buffer.from(String(b ?? ''));
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
