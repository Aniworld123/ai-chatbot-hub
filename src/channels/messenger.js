import crypto from 'node:crypto';
import { Channel, apiFetch } from './base.js';
import { safeEqual } from '../text.js';

/**
 * Facebook Messenger (Page) channel — webhook based.
 *
 *  GET  /webhook/messenger?hub.mode=subscribe&hub.verify_token=…&hub.challenge=…
 *  POST /webhook/messenger   (X-Hub-Signature-256: sha256=HMAC(APP_SECRET, rawBody))
 *
 * Send: POST /{version}/me/messages?access_token=PAGE_TOKEN  { recipient:{id}, messaging_type, message:{text} }
 * Docs: https://developers.facebook.com/docs/messenger-platform/webhooks
 */
export class MessengerChannel extends Channel {
  constructor(config, logger) {
    super('messenger', { maxText: 2000, logger });
    this.cfg = config.messenger;
    this.publicUrl = config.publicUrl;
  }

  get enabled() {
    return !!(this.cfg.pageAccessToken && this.cfg.verifyToken);
  }

  get webhookUrl() {
    return this.publicUrl ? `${this.publicUrl}/webhook/messenger` : '';
  }

  /** Subscription handshake — returns the challenge to echo, or null. */
  verifySubscription(query) {
    if (query?.['hub.mode'] === 'subscribe' && query['hub.verify_token'] === this.cfg.verifyToken) {
      return query['hub.challenge'] ?? null;
    }
    return null;
  }

  /** Validate X-Hub-Signature-256 over the *raw* body. Passes when no app secret is configured. */
  verifySignature(rawBody, header) {
    if (!this.cfg.appSecret) return true;
    if (typeof header !== 'string' || !header.startsWith('sha256=')) return false;
    const expected = 'sha256=' + crypto.createHmac('sha256', this.cfg.appSecret).update(rawBody).digest('hex');
    return safeEqual(header, expected);
  }

  /** Extract normalized inbound messages from a webhook body. */
  parse(body) {
    const out = [];
    for (const entry of body?.entry ?? []) {
      for (const ev of entry.messaging ?? []) {
        if (ev.message?.is_echo) continue; // our own echoes
        const psid = String(ev.sender?.id ?? '');
        if (!psid) continue;
        const base = {
          channel: 'messenger',
          chatId: psid,
          userId: psid,
          userName: '',
          messageId: String(ev.message?.mid ?? ''),
          ts: Number(ev.timestamp) || Date.now(),
          raw: ev,
        };
        if (typeof ev.message?.text === 'string' && ev.message.text) {
          out.push({ ...base, text: ev.message.text });
        } else if (ev.postback?.payload) {
          const payload = String(ev.postback.payload);
          out.push({ ...base, text: payload === 'GET_STARTED' ? '/start' : payload, isPostback: true });
        } else {
          out.push({ ...base, text: '', nontext: true });
        }
      }
    }
    return out;
  }

  #call(path, body) {
    const url = `${this.cfg.graphBase}/${this.cfg.apiVersion}/${path}?access_token=${encodeURIComponent(this.cfg.pageAccessToken)}`;
    return apiFetch(url, { method: 'POST', body, label: `messenger.${path}` });
  }

  async sendMessage(psid, text) {
    return this.#call('me/messages', { recipient: { id: psid }, messaging_type: 'RESPONSE', message: { text } });
  }

  async sendTyping(psid) {
    return this.#call('me/messages', { recipient: { id: psid }, sender_action: 'typing_on' }).catch(() => {});
  }

  async markSeen(psid) {
    return this.#call('me/messages', { recipient: { id: psid }, sender_action: 'mark_seen' }).catch(() => {});
  }

  status() {
    return {
      ...super.status(),
      mode: this.enabled ? 'webhook' : 'off',
      webhookUrl: this.enabled ? this.webhookUrl : '',
      signatureCheck: !!this.cfg.appSecret,
    };
  }
}
