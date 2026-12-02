import 'dotenv/config';
import path from 'node:path';

const bool = (value, fallback = false) => {
  if (value === undefined || value === '') return fallback;
  return /^(1|true|yes|on)$/i.test(String(value));
};

const int = (value, fallback) => {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
};

const list = (value) =>
  String(value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

/**
 * Split a string into CLI args, honouring simple quotes:
 *   `--max-turns 3 --model "claude sonnet"`  ->  ['--max-turns', '3', '--model', 'claude sonnet']
 */
export const splitArgs = (value) => {
  const s = String(value ?? '').trim();
  if (!s) return [];
  return (s.match(/"[^"]*"|'[^']*'|\S+/g) || []).map((tok) => tok.replace(/^["']|["']$/g, ''));
};

const root = process.cwd();
const lang = String(process.env.DEFAULT_LANG || 'vi').toLowerCase();
const storePathEnv = process.env.STORE_PATH;

export const AGENT_NAMES = ['claude', 'codex', 'antigravity', 'echo'];
export const AGENT_LABELS = {
  claude: 'Claude Code',
  codex: 'Codex CLI',
  antigravity: 'Antigravity CLI',
  echo: 'Echo (test)',
};
export const CHANNEL_LABELS = { telegram: 'Telegram', messenger: 'Messenger', zalo: 'Zalo OA' };

export const config = Object.freeze({
  root,
  env: process.env.NODE_ENV || 'development',
  host: process.env.HOST || '0.0.0.0',
  port: int(process.env.PORT, 3000),
  publicUrl: String(process.env.PUBLIC_URL || '').replace(/\/+$/, ''),
  defaultLang: ['en', 'vi'].includes(lang) ? lang : 'vi',
  defaultAgent: AGENT_NAMES.includes(process.env.DEFAULT_AGENT) ? process.env.DEFAULT_AGENT : 'claude',
  agentWorkdir: path.resolve(root, process.env.AGENT_WORKDIR || '.'),
  agentTimeoutSec: Math.max(10, int(process.env.AGENT_TIMEOUT_SEC, 600)),
  allowedChatIds: Object.freeze(list(process.env.ALLOWED_CHAT_IDS)),
  uiPassword: process.env.UI_PASSWORD || '',
  promptPrefix: process.env.PROMPT_PREFIX || '',
  noLangHint: bool(process.env.NO_LANG_HINT, false),
  storePath: storePathEnv === '' ? '' : path.resolve(root, storePathEnv || 'data/store.json'),

  agents: Object.freeze({
    claude: Object.freeze({
      cmd: process.env.CLAUDE_CODE_CMD || 'claude',
      model: process.env.CLAUDE_CODE_MODEL || '',
      resume: bool(process.env.CLAUDE_CODE_RESUME, true),
      permissionMode: process.env.CLAUDE_CODE_PERMISSION_MODE || '',
      allowedTools: process.env.CLAUDE_CODE_ALLOWED_TOOLS || '',
      extraArgs: Object.freeze(splitArgs(process.env.CLAUDE_CODE_ARGS)),
    }),
    codex: Object.freeze({
      cmd: process.env.CODEX_CMD || 'codex',
      model: process.env.CODEX_MODEL || '',
      sandbox: process.env.CODEX_SANDBOX || 'workspace-write',
      resume: bool(process.env.CODEX_RESUME, false),
      extraArgs: Object.freeze(splitArgs(process.env.CODEX_ARGS)),
    }),
    antigravity: Object.freeze({
      cmd: process.env.ANTIGRAVITY_CMD || 'agy',
      model: process.env.ANTIGRAVITY_MODEL || '',
      mode: process.env.ANTIGRAVITY_MODE || '',
      resume: bool(process.env.ANTIGRAVITY_RESUME, true),
      extraArgs: Object.freeze(splitArgs(process.env.ANTIGRAVITY_ARGS)),
    }),
  }),

  telegram: Object.freeze({
    botToken: String(process.env.TELEGRAM_BOT_TOKEN || '').trim(),
    mode: String(process.env.TELEGRAM_MODE || 'polling').toLowerCase(),
    webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET || '',
    apiBase: String(process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/+$/, ''),
  }),

  messenger: Object.freeze({
    pageAccessToken: String(process.env.MESSENGER_PAGE_ACCESS_TOKEN || '').trim(),
    appSecret: process.env.MESSENGER_APP_SECRET || '',
    verifyToken: process.env.MESSENGER_VERIFY_TOKEN || '',
    apiVersion: process.env.MESSENGER_API_VERSION || 'v21.0',
    graphBase: String(process.env.MESSENGER_GRAPH_BASE || 'https://graph.facebook.com').replace(/\/+$/, ''),
  }),

  zalo: Object.freeze({
    oaAccessToken: String(process.env.ZALO_OA_ACCESS_TOKEN || '').trim(),
    oaId: process.env.ZALO_OA_ID || '',
    oaSecret: process.env.ZALO_OA_SECRET || '',
    apiBase: String(process.env.ZALO_API_BASE || 'https://openapi.zalo.me').replace(/\/+$/, ''),
    // reject webhooks with a bad X-ZEvent-Signature (set false to only log a warning)
    webhookEnforce: bool(process.env.ZALO_OA_WEBHOOK_ENFORCE, true),
  }),
});

/** Short summary used by `npm run check` and the startup banner. */
export function summary() {
  return {
    server: {
      url: `http://${config.host}:${config.port}`,
      publicUrl: config.publicUrl || '(not set)',
      defaultLang: config.defaultLang,
      defaultAgent: config.defaultAgent,
      agentWorkdir: config.agentWorkdir,
      allowedChatIds: config.allowedChatIds,
      uiProtected: !!config.uiPassword,
    },
    channels: {
      telegram: config.telegram.botToken ? `enabled (${config.telegram.mode})` : 'not configured',
      messenger: config.messenger.pageAccessToken ? 'enabled (webhook)' : 'not configured',
      zalo: config.zalo.oaAccessToken ? 'enabled (webhook)' : 'not configured',
    },
  };
}
