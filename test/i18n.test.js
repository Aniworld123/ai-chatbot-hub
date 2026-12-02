import { test } from 'node:test';
import assert from 'node:assert/strict';
import { t, getDict, normalizeLang, LANGS } from '../src/i18n.js';

test('Vietnamese dictionary covers every English key', () => {
  const en = getDict('en');
  const vi = getDict('vi');
  const missing = Object.keys(en).filter((k) => !(k in vi));
  assert.deepEqual(missing, []);
  for (const k of Object.keys(en)) assert.ok(typeof vi[k] === 'string' && vi[k].length > 0, `empty translation: ${k}`);
});

test('t() interpolates {placeholders}', () => {
  assert.equal(t('en', 'bot.agentSwitched', { agent: 'Codex' }), '✅ Agent switched to Codex.');
  assert.equal(t('vi', 'bot.agentSwitched', { agent: 'Codex' }), '✅ Đã đổi agent sang Codex.');
  assert.equal(t('en', 'bot.timeout', { agent: 'Codex CLI', sec: 600 }), "⏱ Codex CLI didn't finish within 600s. Try /reset or a smaller task.");
});

test('unknown language / key fall back gracefully', () => {
  assert.equal(normalizeLang('fr'), 'en');
  assert.equal(t('fr', 'bot.langSet'), '🌐 Language set to English.');
  assert.equal(t('vi', 'does.not.exist'), 'does.not.exist');
  assert.deepEqual(LANGS, ['en', 'vi']);
});
