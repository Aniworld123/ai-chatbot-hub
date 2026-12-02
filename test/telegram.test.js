import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TelegramChannel } from '../src/channels/telegram.js';

const withToken = (over = {}) => ({
  publicUrl: '',
  telegram: { botToken: '123456:ABC-DEF', mode: 'polling', webhookSecret: '', apiBase: 'https://api.telegram.org', ...over },
});

test('enabled only with a well-formed bot token', () => {
  assert.equal(new TelegramChannel(withToken({ botToken: '' })).enabled, false);
  assert.equal(new TelegramChannel(withToken({ botToken: 'abc' })).enabled, false);
  assert.equal(new TelegramChannel(withToken()).enabled, true);
});

test('webhook mode needs PUBLIC_URL, otherwise polling', () => {
  assert.equal(new TelegramChannel(withToken({ mode: 'webhook' })).mode, 'polling');
  const wb = new TelegramChannel({ ...withToken({ mode: 'webhook' }), publicUrl: 'https://hub.example.com' });
  assert.equal(wb.mode, 'webhook');
  assert.equal(wb.webhookUrl, 'https://hub.example.com/webhook/telegram');
  assert.equal(wb.status().mode, 'webhook');
  assert.equal(new TelegramChannel(withToken()).status().mode, 'polling');
});

test('parseUpdate normalizes text messages and flags non-text', () => {
  const ch = new TelegramChannel(withToken());
  const m = ch.parseUpdate({
    update_id: 5,
    message: { message_id: 1, date: 1700000000, chat: { id: 42 }, from: { id: 42, first_name: 'An', last_name: 'Nguyễn' }, text: '/help' },
  });
  assert.deepEqual([m.channel, m.chatId, m.userId, m.userName, m.text, m.ts], ['telegram', '42', '42', 'An Nguyễn', '/help', 1700000000000]);
  assert.equal(ch.parseUpdate({ update_id: 6, message: { chat: { id: 42 }, photo: [{}] } }).nontext, true);
  assert.equal(ch.parseUpdate({ update_id: 7, message: { chat: { id: 42 }, caption: 'look' } }).text, 'look');
  assert.equal(ch.parseUpdate({ update_id: 8, edited_message: { chat: { id: 42 }, text: 'x' } }), null);
  assert.equal(ch.parseUpdate({}), null);
});

test('verifyWebhook compares X-Telegram-Bot-Api-Secret-Token', () => {
  const ch = new TelegramChannel(withToken({ webhookSecret: 's3cr3t' }));
  assert.equal(ch.verifyWebhook({ 'x-telegram-bot-api-secret-token': 's3cr3t' }), true);
  assert.equal(ch.verifyWebhook({ 'x-telegram-bot-api-secret-token': 'nope' }), false);
  assert.equal(ch.verifyWebhook({}), false);
  assert.equal(new TelegramChannel(withToken()).verifyWebhook({}), true, 'no secret → accept');
});
