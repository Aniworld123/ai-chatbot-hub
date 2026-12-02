import fs from 'node:fs';
import path from 'node:path';

const MAX_HISTORY = 40;

/**
 * In-memory conversation store with optional JSON persistence.
 * Keeps per-chat preferences (language, agent) and the agent session id
 * so multi-turn CLI sessions survive restarts.
 */
export class Store {
  #conversations = new Map();
  #timer = null;

  constructor({ path: filePath = '', logger } = {}) {
    this.filePath = filePath;
    this.log = logger;
    if (filePath) this.#load();
  }

  key(channel, chatId) {
    return `${channel}:${chatId}`;
  }

  get(channel, chatId) {
    const key = this.key(channel, String(chatId));
    let conv = this.#conversations.get(key);
    if (!conv) {
      conv = {
        key,
        channel,
        chatId: String(chatId),
        userId: '',
        userName: '',
        lang: null,
        agent: null,
        sessionId: null,
        history: [],
        count: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      this.#conversations.set(key, conv);
    }
    return conv;
  }

  pushHistory(conv, role, text) {
    conv.history.push({ role, text: String(text ?? '').slice(0, 4000), ts: Date.now() });
    if (conv.history.length > MAX_HISTORY) conv.history.splice(0, conv.history.length - MAX_HISTORY);
  }

  touch(conv) {
    conv.updatedAt = Date.now();
    this.#scheduleSave();
  }

  list(limit = 50) {
    return [...this.#conversations.values()]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, limit)
      .map((c) => ({
        key: c.key,
        channel: c.channel,
        chatId: c.chatId,
        userName: c.userName,
        lang: c.lang,
        agent: c.agent,
        count: c.count,
        hasSession: !!c.sessionId,
        lastMessage: c.history.at(-1)?.text?.slice(0, 120) ?? '',
        updatedAt: c.updatedAt,
      }));
  }

  get size() {
    return this.#conversations.size;
  }

  #scheduleSave() {
    if (!this.filePath || this.#timer) return;
    this.#timer = setTimeout(() => {
      this.#timer = null;
      this.saveSync();
    }, 2000);
    this.#timer.unref?.();
  }

  saveSync() {
    if (!this.filePath) return;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const data = { savedAt: new Date().toISOString(), conversations: [...this.#conversations.values()] };
      fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2));
    } catch (e) {
      this.log?.warn(`store save failed: ${e.message}`);
    }
  }

  #load() {
    try {
      const data = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      for (const c of data.conversations ?? []) {
        if (!c?.key || !c.channel || !c.chatId) continue;
        this.#conversations.set(c.key, {
          userId: '',
          userName: '',
          lang: null,
          agent: null,
          sessionId: null,
          history: [],
          count: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          ...c,
        });
      }
      this.log?.info(`store: restored ${this.#conversations.size} conversation(s)`);
    } catch (e) {
      if (e.code !== 'ENOENT') this.log?.warn(`store load failed: ${e.message}`);
    }
  }
}
