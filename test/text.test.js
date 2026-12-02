import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunkText, parseCommand, truncate, safeEqual } from '../src/text.js';

test('chunkText keeps short text intact', () => {
  assert.deepEqual(chunkText('hello', 2000), ['hello']);
  assert.deepEqual(chunkText('', 2000), ['…']);
});

test('chunkText prefers paragraph boundaries and preserves content', () => {
  const para = 'x'.repeat(900);
  const text = [para, para, para].join('\n\n'); // 2704 chars
  const chunks = chunkText(text, 2000);
  assert.ok(chunks.length >= 2);
  for (const c of chunks) assert.ok(c.length <= 2000);
  assert.equal(chunks.join('\n\n'), text);
});

test('chunkText hard-cuts unbreakable text', () => {
  assert.deepEqual(
    chunkText('y'.repeat(5000), 2000).map((c) => c.length),
    [2000, 2000, 1000],
  );
});

test('parseCommand handles names, bot mentions and arguments', () => {
  assert.deepEqual(parseCommand('/help'), { name: 'help', raw: 'help', arg: '' });
  assert.deepEqual(parseCommand('/agent@MyHubBot codex'), { name: 'agent', raw: 'agent', arg: 'codex' });
  assert.deepEqual(parseCommand('/LANG   vi '), { name: 'lang', raw: 'LANG', arg: 'vi' });
  assert.deepEqual(parseCommand('/foo bar'), { name: 'unknown', raw: 'foo', arg: '' });
  assert.equal(parseCommand('hello /help'), null);
  assert.equal(parseCommand(''), null);
  assert.equal(parseCommand(null), null);
});

test('truncate and safeEqual', () => {
  assert.equal(truncate('abcdef', 3), 'ab…');
  assert.equal(safeEqual('abc', 'abc'), true);
  assert.equal(safeEqual('abc', 'abd'), false);
  assert.equal(safeEqual('abc', 'abcd'), false);
});
