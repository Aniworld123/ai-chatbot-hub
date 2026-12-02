import fs from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { config, summary, AGENT_LABELS } from './config.js';
import { createLogger } from './logger.js';
import { Store } from './store.js';
import { AgentRegistry } from './agents/index.js';
import { TelegramChannel } from './channels/telegram.js';
import { MessengerChannel } from './channels/messenger.js';
import { ZaloChannel } from './channels/zalo.js';
import { Hub } from './router.js';
import { createApp } from './web/app.js';

const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const VERSION = pkg.version;

// ── `npm run check`: print the configuration summary and exit ─────
if (process.argv.includes('--check')) {
  const registry = new AgentRegistry(config, createLogger('check'));
  console.log('\nAI Chatbot Hub — configuration check\n');
  console.log(JSON.stringify({ ...summary(), agents: registry.status() }, null, 2));
  console.log('');
  process.exit(0);
}

const logger = createLogger('hub');
const store = new Store(config.storePath ? { path: config.storePath, logger } : { logger });
const registry = new AgentRegistry(config, logger);
const channels = {
  telegram: new TelegramChannel(config, logger.child('telegram')),
  messenger: new MessengerChannel(config, logger.child('messenger')),
  zalo: new ZaloChannel(config, logger.child('zalo')),
};
const hub = new Hub({ config, registry, channels, store, logger });
const app = createApp({ config, hub, registry, channels, logger, version: VERSION });
const server = createHttpServer(app);

function banner() {
  const s = summary();
  const local = `http://localhost:${config.port}`;
  const lines = [
    '',
    '  \x1b[38;5;208m██ AI Chatbot Hub\x1b[0m v' + VERSION,
    `  ${local}   ${config.publicUrl ? '· ' + config.publicUrl : '\x1b[33m(no PUBLIC_URL — webhooks unreachable)\x1b[0m'}`,
    '',
    `  language   ${s.server.defaultLang} (en | vi)      default agent  ${AGENT_LABELS[hub.currentAgent]}`,
    `  workspace  ${config.agentWorkdir}`,
    `  telegram   ${s.channels.telegram}`,
    `  messenger  ${s.channels.messenger}`,
    `  zalo       ${s.channels.zalo}`,
    config.allowedChatIds.length ? `  whitelist  ${config.allowedChatIds.join(', ')}` : '  \x1b[33mwhitelist  none — every chat may talk to the agents\x1b[0m',
    '',
  ];
  console.log(lines.join('\n'));
}

async function main() {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, config.host, resolve);
  });
  banner();

  for (const ch of Object.values(channels)) {
    try {
      await ch.start({ onMessage: (msg) => hub.handleInbound(msg) });
    } catch (e) {
      logger.warn(`${ch.name}: ${e.message}`);
    }
  }

  let stopping = false;
  const shutdown = async (signal) => {
    if (stopping) return;
    stopping = true;
    logger.info(`${signal} received — shutting down`);
    for (const ch of Object.values(channels)) {
      try {
        await ch.stop();
      } catch {
        /* ignore */
      }
    }
    store.saveSync();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((e) => {
  logger.error(e.message);
  process.exit(1);
});
