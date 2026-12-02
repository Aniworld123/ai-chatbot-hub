import { t, LANGS, normalizeLang } from './i18n.js';
import { parseCommand, truncate } from './text.js';
import { AGENT_LABELS } from './config.js';

/**
 * Hub — the brain of the bot.
 *
 * Every inbound message (from Telegram, Messenger, Zalo or the web UI) goes through
 * `handleInbound()`: access control → slash commands → agent run → reply.
 */
export class Hub {
  #pending = new Set();
  #stats = { inbound: 0, outbound: 0, errors: 0, startedAt: Date.now() };

  constructor({ config, registry, channels, store, logger }) {
    this.config = config;
    this.registry = registry;
    this.channels = channels;
    this.store = store;
    this.log = logger.child('router');
    this.defaultAgent = config.defaultAgent;
  }

  setDefaultAgent(name) {
    if (!this.registry.has(name)) throw new Error(`unknown agent: ${name}`);
    this.defaultAgent = name;
    this.log.info(`default agent → ${name}`);
    return this.defaultAgent;
  }

  get currentAgent() {
    return this.defaultAgent;
  }

  stats() {
    return { ...this.#stats, uptimeSec: Math.round((Date.now() - this.#stats.startedAt) / 1000), conversations: this.store.size };
  }

  isAllowed(msg) {
    const allow = this.config.allowedChatIds;
    if (!allow.length) return true;
    return (
      allow.includes(msg.chatId) ||
      allow.includes(msg.userId) ||
      allow.includes(`${msg.channel}:${msg.chatId}`)
    );
  }

  /**
   * @param {object} msg  normalized inbound message
   * @param {{ onReply?: (text:string)=>Promise, onTyping?: ()=>Promise }} [hooks]
   *   onReply defaults to the channel's sendText (web UI passes its own collector)
   * @returns {Promise<{ replies: string[], agent: string|null, lang: string }>}
   */
  async handleInbound(msg, { onReply, onTyping } = {}) {
    this.#stats.inbound++;
    const log = this.log.child(msg.channel);
    const channel = this.channels[msg.channel];
    const replyFn = onReply ?? ((text) => channel.sendText(msg.chatId, text));
    const typingFn = onTyping ?? (() => channel?.sendTyping?.(msg.chatId));
    const replies = [];
    const send = async (text) => {
      replies.push(text);
      this.#stats.outbound++;
      await replyFn(text);
    };

    if (!this.isAllowed(msg)) {
      log.warn(`blocked ${msg.chatId} (not in ALLOWED_CHAT_IDS)`);
      await send(t(this.config.defaultLang, 'bot.notAllowed', { chatId: msg.chatId }));
      return { replies, agent: null, lang: this.config.defaultLang };
    }

    const conv = this.store.get(msg.channel, msg.chatId);
    if (msg.userName) conv.userName = msg.userName;
    if (msg.userId) conv.userId = msg.userId;
    const lang = conv.lang || this.config.defaultLang;

    if (msg.nontext && !msg.text) {
      await send(t(lang, 'bot.textOnly'));
      this.store.touch(conv);
      return { replies, agent: null, lang };
    }

    const command = parseCommand(msg.text);
    if (command) {
      log.info(`/${command.raw} [${msg.chatId}]`);
      await this.#command(command, msg, conv, lang, send);
      this.store.touch(conv);
      return { replies, agent: conv.agent ?? this.defaultAgent, lang: conv.lang ?? lang };
    }

    const key = conv.key;
    if (this.#pending.has(key)) {
      await send(t(lang, 'bot.busy'));
      return { replies, agent: null, lang };
    }
    this.#pending.add(key);
    try {
      await this.#runAgent(msg, conv, lang, send, typingFn, log);
    } finally {
      this.#pending.delete(key);
      this.store.touch(conv);
    }
    return { replies, agent: conv.agent ?? this.defaultAgent, lang: conv.lang ?? lang };
  }

  #buildPrompt(text, lang) {
    const parts = [];
    if (this.config.promptPrefix) parts.push(this.config.promptPrefix);
    parts.push(text);
    if (!this.config.noLangHint) parts.push(`\n(${t(lang, 'bot.replyLang')})`);
    return parts.join('\n');
  }

  async #runAgent(msg, conv, lang, send, typingFn, log) {
    const agentName = conv.agent || this.defaultAgent;
    const agent = this.registry.get(agentName);
    conv.count++;
    this.store.pushHistory(conv, 'user', msg.text);
    log.info(`→ ${agentName} [${msg.chatId}] ${truncate(msg.text.replace(/\s+/g, ' '), 160)}`);
    Promise.resolve()
      .then(() => typingFn())
      .catch(() => {});

    if (!agent || !agent.available) {
      const text = agent
        ? t(lang, 'bot.cliMissing', { agent: agent.label, cmd: agent.cmd ?? '' })
        : t(lang, 'bot.notConfigured', { agent: agentName });
      log.warn(text);
      this.store.pushHistory(conv, 'assistant', text);
      await send(text);
      return;
    }

    const prompt = this.#buildPrompt(msg.text, lang);
    const started = Date.now();
    try {
      const out = await agent.run({ prompt, text: msg.text, sessionId: conv.sessionId, lang, conv, msg });
      if (out.sessionId) conv.sessionId = out.sessionId;
      const text = String(out.text ?? '').trim() || '…';
      this.store.pushHistory(conv, 'assistant', text);
      const cost = out.meta?.costUsd ? ` $${Number(out.meta.costUsd).toFixed(4)}` : '';
      log.info(`← ${agentName} ${Date.now() - started}ms${cost}`);
      await send(text);
    } catch (err) {
      this.#stats.errors++;
      log.error(`${agentName} failed: ${err.message}`);
      const text =
        err.code === 'timeout'
          ? t(lang, 'bot.timeout', { agent: agent.label, sec: this.config.agentTimeoutSec })
          : t(lang, 'bot.error', { agent: agent.label, error: truncate(err.message, 400) });
      this.store.pushHistory(conv, 'assistant', text);
      await send(text).catch(() => {});
    }
  }

  async #command(cmd, msg, conv, lang, send) {
    const agentLabel = (name) => AGENT_LABELS[name] ?? name;
    const names = this.registry.names();
    switch (cmd.name) {
      case 'start':
        return send(
          t(lang, 'bot.welcome', {
            name: msg.userName || '',
            workdir: this.config.agentWorkdir,
            help: t(lang, 'bot.help'),
          }),
        );
      case 'help':
        return send(t(lang, 'bot.help'));
      case 'agent': {
        const name = (cmd.arg || '').toLowerCase().replace(/^@/, '');
        if (!name) {
          return send(t(lang, 'bot.agentCurrent', { agent: agentLabel(conv.agent || this.defaultAgent), list: names.join(', ') }));
        }
        if (!this.registry.has(name)) {
          return send(t(lang, 'bot.agentUnknown', { agent: name, agents: names.join(', ') }));
        }
        conv.agent = name;
        conv.sessionId = null;
        const agent = this.registry.get(name);
        let text = t(lang, 'bot.agentSwitched', { agent: agentLabel(name) });
        if (!agent.available) text += '\n' + t(lang, 'bot.cliMissing', { agent: agent.label, cmd: agent.cmd ?? '' });
        return send(text);
      }
      case 'status':
        return send(
          t(lang, 'bot.status', {
            agent: agentLabel(conv.agent || this.defaultAgent),
            lang: conv.lang || this.config.defaultLang,
            count: conv.count,
            workdir: this.config.agentWorkdir,
          }),
        );
      case 'lang': {
        const l = (cmd.arg || '').toLowerCase();
        if (!LANGS.includes(l)) return send(t(lang, 'bot.langUsage', { langs: LANGS.join(' | ') }));
        conv.lang = normalizeLang(l);
        return send(t(conv.lang, 'bot.langSet'));
      }
      case 'reset':
        conv.sessionId = null;
        conv.history = [];
        conv.count = 0;
        return send(t(lang, 'bot.reset'));
      default:
        return send(t(lang, 'bot.unknownCommand', { cmd: cmd.raw, help: t(lang, 'bot.help') }));
    }
  }
}
