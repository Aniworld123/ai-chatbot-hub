import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { ZaloChannel } from '../src/channels/zalo.js';

test('parse handles user_send_text, follows and ignores OA echoes', () => {
  const ch = new ZaloChannel({ publicUrl: 'https://hub.example.com', zalo: { oaAccessToken: 'tok', oaId: '', oaSecret: '', apiBase: 'https://openapi.zalo.me' } });
  assert.equal(ch.enabled, true);
  assert.equal(ch.webhookUrl, 'https://hub.example.com/webhook/zalo');

  const m = ch.parse({
    event_name: 'user_send_text',
    app_id: '50554360515256678',
    sender: { id: '5510185758261927916' },
    recipient: { id: '1646843870823903717' },
    message: { text: 'Xin chào', msg_id: 'e2a641af6661713b2874' },
    timestamp: '1717061839659',
  });
  assert.deepEqual([m.channel, m.chatId, m.userId, m.text, m.ts], ['zalo', '5510185758261927916', '5510185758261927916', 'Xin chào', 1717061839659]);

  assert.equal(ch.parse({ event_name: 'oa_send_text', sender: { id: 'oa' }, message: { text: 'echo' } }), null);
  assert.equal(ch.parse({ event_name: 'user_send_image', sender: { id: 'u2' }, message: { attachments: [] } }).nontext, true);
  assert.equal(ch.parse({ event_name: 'user_follow_oa', sender: { id: 'u3' } }).text, '/start');
  assert.equal(ch.parse({}), null);
  assert.equal(new ZaloChannel({ zalo: { oaAccessToken: '' } }).enabled, false);
});

test('verifySignature matches Zalo mac=sha256(appId + rawBody + timestamp + secret)', () => {
  const ch = new ZaloChannel({ zalo: { oaAccessToken: 'tok', oaSecret: 'sec' } });
  const body = Buffer.from(JSON.stringify({ event_name: 'user_send_text', app_id: '77', timestamp: '1700000000000', message: { text: 'x' } }));
  const mac = crypto.createHash('sha256').update(`77${body.toString('utf8')}1700000000000sec`).digest('hex');

  assert.equal(ch.verifySignature(body, { 'x-zevent-signature': `mac=${mac}` }), true);
  assert.equal(ch.verifySignature(body, { 'x-zevent-signature': mac }), true);
  assert.equal(ch.verifySignature(body, { 'x-zevent-signature': 'mac=' + mac.toUpperCase() }), true, 'case-insensitive');
  assert.equal(ch.verifySignature(body, { 'x-zevent-signature': 'mac=deadbeef' }), false);
  assert.equal(ch.verifySignature(body, {}), false);
  assert.equal(ch.verifySignature(Buffer.from('not json'), { 'x-zevent-signature': 'mac=00' }), false);

  const open = new ZaloChannel({ zalo: { oaAccessToken: 'tok', oaSecret: '' } });
  assert.equal(open.verifySignature(body, {}), true, 'no secret configured → skip verification');
});
