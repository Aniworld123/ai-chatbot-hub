import crypto from 'node:crypto';
import { Channel, apiFetch } from './base.js';
import { safeEqual } from '../text.js';

/**
 * Zalo Official Account (OA) channel — webhook based.
 *
 *  POST /webhook/zalo   header X-ZEvent-Signature: mac=<sha256(app_id + rawBody + timestamp + OA secret)>
 *
 *  Inbound event: { event_name:"user_send_text", app_id, sender:{id}, recipient:{id}, message:{text,msg_id}, timestamp }
 *  Send: POST https://openapi.zalo.me/v3.0/oa/message   header access_token: <OA token>
 *        body { recipient:{ user_id }, message:{ text } }
 * Docs: https://developers.zalo.me/docs/official-account-api
 */
export class ZaloChannel extends Channel {
  constructor(config, logger) {
    super('zalo', { maxText: 2000, logger });
    this.cfg = config.zalo;
    this.publicUrl = config.publicUrl;
    this.enforce = this.cfg.webhookEnforce ?? true;
  }

  get enabled() {
    return !!this.cfg.oaAccessToken;
  }

  get webhookUrl() {
    return this.publicUrl ? `${this.publicUrl}/webhook/zalo` : '';
  }

  /** Compute the MAC exactly like Zalo does. */
  computeSignature(rawBody, { appId, timestamp }) {
    return crypto
      .createHash('sha256')
      .update(`${appId}${rawBody}${timestamp}${this.cfg.oaSecret}`)
      .digest('hex');
  }

  /**
   * Verify X-ZEvent-Signature. Returns true when no secret is configured.
   * app_id/timestamp are taken from the raw body (Zalo includes both).
   */
  verifySignature(rawBody, headers) {
    if (!this.cfg.oaSecret) return true;
    const header = headers?.['x-zevent-signature'];
    if (typeof header !== 'string') return false;
    let appId = this.cfg.oaId;
    let timestamp = '';
    try {
      const b = JSON.parse(rawBody.toString('utf8'));
      appId = appId || b.app_id || '';
      timestamp = b.timestamp ?? '';
    } catch {
      return false;
    }
    const expected = this.computeSignature(rawBody, { appId, timestamp });
    return safeEqual(header.toLowerCase(), `mac=${expected}`) || safeEqual(header.toLowerCase(), expected);
  }

  /** Normalize one webhook event (or null when it should be ignored). */
  parse(body) {
    const event = String(body?.event_name ?? '');
    if (!event.startsWith('user_')) return null; // ignore oa_* echoes and other system events
    const userId = String(body?.sender?.id ?? body?.user_id_by_app ?? '');
    if (!userId) return null;
    const base = {
      channel: 'zalo',
      chatId: userId,
      userId,
      userName: '',
      messageId: String(body?.message?.msg_id ?? ''),
      ts: Number(body?.timestamp) || Date.now(),
      raw: body,
    };
    if (event === 'user_send_text') return { ...base, text: String(body.message?.text ?? '') };
    if (event.startsWith('user_follow')) return { ...base, text: '/start', isSystem: true };
    return { ...base, text: '', nontext: true };
  }

  async sendMessage(userId, text) {
    const r = await apiFetch(`${this.cfg.apiBase}/v3.0/oa/message`, {
      method: 'POST',
      headers: { access_token: this.cfg.oaAccessToken },
      body: { recipient: { user_id: userId }, message: { text } },
      label: 'zalo.sendMessage',
    });
    if (r && typeof r === 'object' && 'error_code' in r && r.error_code !== 0) {
      throw new Error(`Zalo error ${r.error_code}: ${r.message ?? r.error_message ?? ''}`);
    }
    return r;
  }

  status() {
    return {
      ...super.status(),
      mode: this.enabled ? 'webhook' : 'off',
      webhookUrl: this.enabled ? this.webhookUrl : '',
      signatureCheck: !!this.cfg.oaSecret,
    };
  }
}
