import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { MessengerChannel } from '../src/channels/messenger.js';

const cfg = {
  publicUrl: 'https://bot.example.com',
  messenger: {
    pageAccessToken: 'PAGE_TOKEN',
    appSecret: 'app-secret',
    verifyToken: 'verify-me',
    apiVersion: 'v21.0',
    graphBase: 'https://graph.facebook.com',
  },
};

test('enabled requires page token + verify token', () => {
  assert.equal(new MessengerChannel(cfg).enabled, true);
  assert.equal(new MessengerChannel({ ...cfg, messenger: { ...cfg.messenger, verifyToken: '' } }).enabled, false);
  assert.equal(new MessengerChannel(cfg).webhookUrl, 'https://bot.example.com/webhook/messenger');
});

test('verifySubscription echoes the challenge only for the right token', () => {
  const ch = new MessengerChannel(cfg);
  assert.equal(ch.verifySubscription({ 'hub.mode': 'subscribe', 'hub.verify_token': 'verify-me', 'hub.challenge': '1234' }), '1234');
  assert.equal(ch.verifySubscription({ 'hub.mode': 'subscribe', 'hub.verify_token': 'wrong', 'hub.challenge': '1234' }), null);
  assert.equal(ch.verifySubscription({}), null);
});

test('verifySignature validates HMAC-SHA256 over the raw body', () => {
  const ch = new MessengerChannel(cfg);
  const body = Buffer.from(JSON.stringify({ object: 'page', entry: [] }));
  const good = 'sha256=' + crypto.createHmac('sha256', 'app-secret').update(body).digest('hex');
  assert.equal(ch.verifySignature(body, good), true);
  assert.equal(ch.verifySignature(body, 'sha256=' + '0'.repeat(64)), false);
  assert.equal(ch.verifySignature(body, undefined), false);
  assert.equal(ch.verifySignature(body, 'sha1=abc'), false);

  const open = new MessengerChannel({ ...cfg, messenger: { ...cfg.messenger, appSecret: '' } });
  assert.equal(open.verifySignature(body, undefined), true, 'no secret configured → skip verification');
});

test('parse skips echoes and normalizes text, postbacks and attachments', () => {
  const ch = new MessengerChannel(cfg);
  const msgs = ch.parse({
    object: 'page',
    entry: [
      {
        messaging: [
          { sender: { id: '1' }, message: { text: 'echo', is_echo: true } },
          { sender: { id: '2' }, recipient: { id: '9' }, message: { text: 'xin chào', mid: 'm1' }, timestamp: 1700000000000 },
          { sender: { id: '3' }, postback: { payload: 'GET_STARTED' } },
          { sender: { id: '4' }, message: { attachments: [{ type: 'image' }] } },
        ],
      },
    ],
  });
  assert.equal(msgs.length, 3);
  assert.deepEqual(
    msgs.map((m) => m.chatId),
    ['2', '3', '4'],
  );
  assert.equal(msgs[0].text, 'xin chào');
  assert.equal(msgs[0].channel, 'messenger');
  assert.equal(msgs[0].ts, 1700000000000);
  assert.equal(msgs[1].text, '/start');
  assert.equal(msgs[1].isPostback, true);
  assert.equal(msgs[2].nontext, true);
  assert.equal(msgs[2].text, '');
  assert.deepEqual(ch.parse({}), []);
});
