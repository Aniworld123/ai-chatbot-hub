import { chunkText } from '../text.js';

/**
 * Perform a JSON API call with timeout. Returns parsed JSON (or raw text).
 * Throws an Error whose message includes the HTTP status and a body excerpt.
 */
export async function apiFetch(url, { method = 'GET', headers = {}, body, timeoutMs = 20000, label } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? headers : { 'content-type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      /* not json */
    }
    if (!res.ok) {
      const err = new Error(`${label ?? `${method} ${url}`} → HTTP ${res.status}: ${text.slice(0, 300)}`);
      err.status = res.status;
      err.body = json;
      throw err;
    }
    return json ?? text;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(`${label ?? url} timed out after ${timeoutMs}ms`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export class Channel {
  constructor(name, { maxText = 2000, logger } = {}) {
    this.name = name;
    this.maxText = maxText;
    this.log = logger;
  }

  /** true when credentials are present */
  get enabled() {
    return false;
  }

  /** Low-level single-message send — implemented per channel. */
  async sendMessage(_chatId, _text) {
    throw new Error('Channel.sendMessage() not implemented');
  }

  /** Optional "typing…" indicator. */
  async sendTyping(_chatId) {}

  /** Sends `text`, splitting into several messages if the channel limit demands it. */
  async sendText(chatId, text) {
    const chunks = chunkText(text, this.maxText);
    const out = [];
    for (const c of chunks) out.push(await this.sendMessage(chatId, c));
    return out;
  }

  async start(_hooks) {}

  async stop() {}

  status() {
    return { name: this.name, enabled: this.enabled };
  }
}
