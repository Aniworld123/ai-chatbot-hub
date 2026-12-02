import { randomUUID } from 'node:crypto';
import { Channel, apiFetch } from './base.js';
import { safeEqual, sleep } from '../text.js';

/**
 * Telegram Bot API channel.
 *  - polling mode (default): long-polls getUpdates, no public URL needed
 *  - webhook mode:          requires PUBLIC_URL, registers /webhook/telegram with a secret token
 * Docs: https://core.telegram.org/bots/api
 */
export class TelegramChannel extends Channel {
  constructor(config, logger) {
    super('telegram', { maxText: 4096, logger });
    this.cfg = config.telegram;
    this.publicUrl = config.publicUrl;
    this.offset = 0;
    this.running = false;
    this.me = null;
    this.webhookSecret = this.cfg.webhookSecret || '';
  }

  get enabled() {
    return /^\d+:[\w-]+$/.test(this.cfg.botToken);
  }

  get mode() {
    return this.cfg.mode === 'webhook' && this.publicUrl ? 'webhook' : 'polling';
  }

  get webhookUrl() {
    return this.publicUrl ? `${this.publicUrl}/webhook/telegram` : '';
  }

  #url(method, query = '') {
    return `${this.cfg.apiBase}/bot${this.cfg.botToken}/${method}${query}`;
  }

  #call(method, body) {
    return apiFetch(this.#url(method), { method: 'POST', body, label: `telegram.${method}` });
  }

  async getMe() {
    const r = await apiFetch(this.#url('getMe'), { label: 'telegram.getMe' });
    this.me = r?.result ?? null;
    return this.me;
  }

  /** Turn an update object into a normalized inbound message (or null). */
  parseUpdate(update) {
    const m = update?.message;
    if (!m) return null;
    const chatId = String(m.chat?.id ?? '');
    if (!chatId) return null;
    const base = {
      channel: 'telegram',
      chatId,
      userId: String(m.from?.id ?? chatId),
      userName: [m.from?.first_name, m.from?.last_name].filter(Boolean).join(' ') || m.from?.username || '',
      messageId: String(m.message_id ?? ''),
      ts: m.date ? m.date * 1000 : Date.now(),
      raw: m,
    };
    if (typeof m.text === 'string') return { ...base, text: m.text };
    if (typeof m.caption === 'string' && m.caption) return { ...base, text: m.caption };
    return { ...base, text: '', nontext: true };
  }

  /** For webhook mode: verify X-Telegram-Bot-Api-Secret-Token. */
  verifyWebhook(headers) {
    if (!this.webhookSecret) return true;
    return safeEqual(headers['x-telegram-bot-api-secret-token'] ?? '', this.webhookSecret);
  }

  async start({ onMessage }) {
    if (!this.enabled) return;
    try {
      const me = await this.getMe();
      this.log?.info(`bot: @${me?.username ?? '?'} (${me?.first_name ?? ''})`);
    } catch (e) {
      this.log?.warn(`getMe failed: ${e.message}`);
    }

    if (this.mode === 'webhook') {
      this.webhookSecret = this.webhookSecret || randomUUID();
      await this.#call('setWebhook', {
        url: this.webhookUrl,
        secret_token: this.webhookSecret,
        allowed_updates: ['message'],
        drop_pending_updates: false,
      });
      this.log?.info(`webhook registered → ${this.webhookUrl}`);
    } else {
      // make sure a stale webhook does not block getUpdates
      try {
        await this.#call('deleteWebhook', { drop_pending_updates: false });
      } catch (e) {
        this.log?.warn(`deleteWebhook: ${e.message}`);
      }
      this.running = true;
      this.#poll(onMessage);
      this.log?.info('long-polling started');
    }
  }

  async #poll(onMessage) {
    while (this.running) {
      try {
        const res = await fetch(this.#url('getUpdates', `?timeout=25&offset=${this.offset}&allowed_updates=message`), {
          signal: AbortSignal.timeout(40000),
        });
        const data = await res.json();
        if (!data.ok) throw new Error(`getUpdates: ${data.description ?? res.status}`);
        for (const u of data.result ?? []) {
          this.offset = Math.max(this.offset, (u.update_id ?? 0) + 1);
          const msg = this.parseUpdate(u);
          if (msg) onMessage(msg).catch((e) => this.log?.error(`handler failed: ${e.message}`));
        }
      } catch (e) {
        if (!this.running) break;
        this.log?.warn(`poll error: ${e.message}`);
        await sleep(3000);
      }
    }
  }

  async stop() {
    if (!this.enabled) return;
    if (this.mode === 'webhook') {
      try {
        await this.#call('deleteWebhook', { drop_pending_updates: false });
      } catch {
        /* ignore */
      }
    } else {
      this.running = false;
    }
  }

  async sendMessage(chatId, text) {
    return this.#call('sendMessage', { chat_id: chatId, text, disable_web_page_preview: true });
  }

  async sendTyping(chatId) {
    return this.#call('sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => {});
  }

  status() {
    return {
      ...super.status(),
      mode: this.enabled ? this.mode : 'off',
      botUsername: this.me?.username ?? '',
      webhookUrl: this.enabled && this.mode === 'webhook' ? this.webhookUrl : '',
    };
  }
}
