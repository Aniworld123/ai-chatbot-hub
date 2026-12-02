import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Hub } from '../src/router.js';
import { Store } from '../src/store.js';
import { EchoAgent } from '../src/agents/echo.js';

const quiet = { child: () => quiet, debug() {}, info() {}, warn() {}, error() {} };

const baseConfig = {
  defaultLang: 'vi',
  defaultAgent: 'echo',
  agentWorkdir: '/srv/project',
  agentTimeoutSec: 30,
  allowedChatIds: [],
  promptPrefix: '',
  noLangHint: false,
};

const echoRegistry = () => {
  const echo = new EchoAgent();
  return { get: (n) => (n === 'echo' ? echo : null), has: (n) => n === 'echo', names: () => ['echo'] };
};

async function ask(hub, text, over = {}) {
  const replies = [];
  const r = await hub.handleInbound({ channel: 'telegram', chatId: '100', userId: '100', userName: 'Lan', text, ts: Date.now(), ...over }, { onReply: async (t) => replies.push(t) });
  return { ...r, replies };
}

function makeHub(over = {}, registry = echoRegistry()) {
  return new Hub({ config: { ...baseConfig, ...over }, registry, channels: {}, store: new Store({}), logger: quiet });
}

test('/help answers in the default language (Vietnamese)', async () => {
  const r = await ask(makeHub(), '/help');
  assert.equal(r.replies.length, 1);
  assert.match(r.replies[0], /\/agent/);
  assert.match(r.replies[0], /đổi agent/);
});

test('/start welcomes the user by name and shows the workspace', async () => {
  const r = await ask(makeHub(), '/start');
  assert.match(r.replies[0], /Chào Lan/);
  assert.match(r.replies[0], /\/srv\/project/);
});

test('/lang switches the conversation language; /status reflects it', async () => {
  const hub = makeHub();
  assert.match((await ask(hub, '/lang en')).replies[0], /English/);
  const status = (await ask(hub, '/status')).replies[0];
  assert.match(status, /Echo \(test\)/);
  assert.match(status, /Language: en/);
  assert.match(status, /Messages in this chat: 0/);
  assert.match((await ask(hub, '/lang xx')).replies[0], /\/lang <en\|vi>/);
});

test('plain text is forwarded to the agent with the language hint', async () => {
  const hub = makeHub();
  const r = await ask(hub, 'Tóm tắt repo này');
  assert.equal(r.agent, 'echo');
  assert.match(r.replies[0], /Tóm tắt repo này/);
  assert.match(r.replies[0], /Trả lời bằng tiếng Việt\./);
  const r2 = await ask(makeHub({ noLangHint: true, promptPrefix: 'CONTEXT' }), 'hi');
  assert.match(r2.replies[0], /CONTEXT\nhi/);
  assert.doesNotMatch(r2.replies[0], /Reply in/);
});

test('/agent validates names and persists per chat', async () => {
  const hub = makeHub();
  assert.match((await ask(hub, '/agent codex')).replies[0], /Không có agent "codex"/);
  assert.match((await ask(hub, '/agent echo')).replies[0], /Đã đổi agent sang Echo \(test\)/);
  assert.match((await ask(hub, '/agent')).replies[0], /Agent hiện tại: Echo \(test\)/);
});

test('/reset clears history and count', async () => {
  const hub = makeHub();
  await ask(hub, 'one');
  await ask(hub, 'two');
  const conv = hub.store.get('telegram', '100');
  assert.equal(conv.count, 2);
  assert.equal(conv.history.length, 4);
  assert.match((await ask(hub, '/reset')).replies[0], /Đã xoá phiên/);
  assert.equal(conv.count, 0);
  assert.equal(conv.history.length, 0);
});

test('unknown commands get help; non-text messages get a hint', async () => {
  const hub = makeHub();
  const r = await ask(hub, '/foo');
  assert.match(r.replies[0], /Không hiểu lệnh \/foo/);
  const n = await ask(hub, '', { nontext: true });
  assert.match(n.replies[0], /văn bản/);
});

test('whitelist blocks unknown chats', async () => {
  const hub = makeHub({ allowedChatIds: ['42'] });
  const ok = await ask(hub, '/help', { chatId: '42', userId: '42' });
  assert.match(ok.replies[0], /Lệnh/);
  const blocked = await ask(hub, 'hello', { chatId: '999', userId: '999' });
  assert.match(blocked.replies[0], /ALLOWED_CHAT_IDS/);
  assert.equal(blocked.agent, null);
});

test('concurrent messages from one chat get a busy reply', async () => {
  let calls = 0;
  const slow = { name: 'slow', label: 'Slow', cmd: null, available: true, run: async () => { calls++; await new Promise((r) => setTimeout(r, 60)); return { text: 'done', sessionId: null }; } };
  const hub = makeHub({ defaultAgent: 'slow' }, { get: (n) => (n === 'slow' ? slow : null), has: (n) => n === 'slow', names: () => ['slow'] });
  const first = ask(hub, 'job');
  const second = await ask(hub, 'job again');
  assert.match(second.replies[0], /vui lòng chờ/);
  const done = await first;
  assert.deepEqual(done.replies, ['done']);
  assert.equal(calls, 1);
  assert.equal(hub.stats().inbound, 2);
  assert.equal(hub.stats().outbound, 2);
});

test('agent errors are translated, timeouts get their own message', async () => {
  const { AgentError } = await import('../src/agents/errors.js');
  const failing = { name: 'slow', label: 'Slow', cmd: null, available: true, run: async () => { throw new AgentError('boom', { code: 'exit' }); } };
  const timingOut = { name: 'slow', label: 'Slow', cmd: null, available: true, run: async () => { throw new AgentError('too slow', { code: 'timeout' }); } };
  const reg = (agent) => ({ get: (n) => (n === 'slow' ? agent : null), has: (n) => n === 'slow', names: () => ['slow'] });
  assert.match((await ask(makeHub({ defaultAgent: 'slow' }, reg(failing)), 'x')).replies[0], /Slow gặp lỗi: boom/);
  assert.match((await ask(makeHub({ defaultAgent: 'slow' }, reg(timingOut)), 'x')).replies[0], /không hoàn thành trong 30s/);

  const hub = makeHub({ defaultAgent: 'codex' });
  assert.match((await ask(hub, 'x')).replies[0], /không khả dụng/);
  const missing = { name: 'claude', label: 'Claude Code', cmd: 'claude', available: false };
  const hub2 = makeHub({ defaultAgent: 'claude' }, { get: (n) => (n === 'claude' ? missing : null), has: (n) => n === 'claude', names: () => ['claude'] });
  assert.match((await ask(hub2, 'x')).replies[0], /Không tìm thấy CLI Claude Code/);
  assert.equal(hub2.stats().errors, 0, 'missing CLI is a warning, not an agent error');
});

test('setDefaultAgent validates and updates', async () => {
  const hub = makeHub();
  assert.equal(hub.setDefaultAgent('echo'), 'echo');
  assert.throws(() => hub.setDefaultAgent('nope'), /unknown agent/);
});
