import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ClaudeCodeAgent } from '../src/agents/claude-code.js';
import { CodexAgent } from '../src/agents/codex.js';
import { AntigravityAgent } from '../src/agents/antigravity.js';
import { EchoAgent } from '../src/agents/echo.js';
import { AgentError } from '../src/agents/errors.js';

const quiet = { debug() {}, info() {}, warn() {}, error() {} };

test('Claude Code: argv, --resume, allowed tools and JSON parsing', () => {
  const a = new ClaudeCodeAgent({
    cfg: { cmd: 'claude', model: '', resume: true, permissionMode: 'plan', allowedTools: 'Read, Grep ,', extraArgs: ['--max-turns', '5'] },
    workdir: '.',
    timeoutSec: 60,
    logger: quiet,
  });
  assert.deepEqual(a.buildArgs({ prompt: 'hi', sessionId: 'sess-1' }), [
    '-p', 'hi', '--output-format', 'json', '--resume', 'sess-1', '--permission-mode', 'plan', '--allowedTools', 'Read', 'Grep', '--max-turns', '5',
  ]);
  const out = a.parse(JSON.stringify({ result: 'answer', session_id: 'sess-1', total_cost_usd: 0.0123, num_turns: 2, is_error: false }));
  assert.equal(out.text, 'answer');
  assert.equal(out.sessionId, 'sess-1');
  assert.equal(out.meta.costUsd, 0.0123);
  assert.equal(a.parse('plain text output').text, 'plain text output');
  assert.equal(a.parse('').text, '');
  assert.equal(a.name, 'claude');
});

test('Codex: argv, resume subcommand and JSONL parsing', () => {
  const a = new CodexAgent({ cfg: { cmd: 'codex', model: 'gpt-5', sandbox: 'read-only', resume: true, extraArgs: [] }, workdir: '.', timeoutSec: 60, logger: quiet });
  assert.deepEqual(a.buildArgs({ prompt: 'fix the tests', sessionId: 'th_1' }), [
    'exec', '--json', '--skip-git-repo-check', '-m', 'gpt-5', '--sandbox', 'read-only', 'resume', 'th_1', 'fix the tests',
  ]);
  assert.deepEqual(a.buildArgs({ prompt: 'hello' }).slice(-1), ['hello']);

  const jsonl = [
    JSON.stringify({ type: 'thread.started', thread_id: 'th_1' }),
    'some human readable line',
    JSON.stringify({ type: 'item.completed', item: { type: 'command_execution', command: 'ls' } }),
    JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'first' } }),
    JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'final answer' } }),
    JSON.stringify({ type: 'turn.completed', usage: {} }),
  ].join('\n');
  const out = a.parse(jsonl);
  assert.equal(out.text, 'final answer');
  assert.equal(out.sessionId, 'th_1');

  const legacy = a.parse(JSON.stringify({ msg: { type: 'agent_message', message: 'legacy' } }));
  assert.equal(legacy.text, 'legacy');
  assert.equal(a.parse('raw fallback').text, 'raw fallback');
});

test('Antigravity: argv (--conversation, --mode, --print-timeout) and tolerant parsing', () => {
  const a = new AntigravityAgent({ cfg: { cmd: 'agy', model: '', mode: 'plan', resume: true, extraArgs: ['--add-dir', '/tmp/x'] }, workdir: '.', timeoutSec: 90, logger: quiet });
  assert.deepEqual(a.buildArgs({ prompt: 'p', sessionId: 'c1' }), [
    '-p', 'p', '--output-format', 'json', '--conversation', 'c1', '--mode', 'plan', '--print-timeout', '2m', '--add-dir', '/tmp/x',
  ]);
  assert.deepEqual(a.parse(JSON.stringify({ response: 'ok', conversation_id: 'c2' })), { text: 'ok', sessionId: 'c2' });
  assert.equal(a.parse(JSON.stringify({ result: 'r', session_id: 's' })).sessionId, 's');
  assert.equal(a.parse('plain').text, 'plain');
  assert.equal(a.parse('').text, '');
});

test('CliAgent.run() refuses to spawn when the CLI was not detected', async () => {
  const a = new ClaudeCodeAgent({ cfg: { cmd: 'claude', resume: false, extraArgs: [] }, workdir: '.', timeoutSec: 5, logger: quiet });
  assert.equal(a.detected, false);
  await assert.rejects(a.run({ prompt: 'x' }), (e) => e instanceof AgentError && e.code === 'cli_missing');
});

test('EchoAgent always answers', async () => {
  const e = new EchoAgent();
  const out = await e.run({ text: 'ping', prompt: 'ping\n(Reply in English.)', sessionId: null, lang: 'en', msg: { channel: 'web' } });
  assert.match(out.text, /echo agent/);
  assert.match(out.text, /ping/);
  assert.equal(out.agent, 'echo');
  assert.equal(e.status().available, true);
});
