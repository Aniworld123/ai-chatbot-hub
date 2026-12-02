import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { allDicts } from '../i18n.js';
import { logTail } from '../logger.js';
import { CHANNEL_LABELS } from '../config.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PUBLIC_DIR = path.resolve(here, '../../public');

const rawBody = express.raw({ type: '*/*', limit: '1mb' });

const parseRaw = (buf) => {
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    return null;
  }
};

/**
 * Express app: static web UI, JSON API for the UI, and the three webhook endpoints.
 * Webhooks acknowledge with 200 immediately; the agent runs afterwards.
 */
export function createApp({ config, hub, registry, channels, logger, version }) {
  const app = express();
  const log = logger.child('http');
  app.disable('x-powered-by');
  app.set('trust proxy', true);

  // ── web UI ──────────────────────────────────────────────────────
  app.use(express.static(PUBLIC_DIR, { index: 'index.html', maxAge: 0 }));

  // ── optional password for the API ───────────────────────────────
  const passwordOk = (req) => {
    if (!config.uiPassword) return true;
    const provided =
      req.get('x-ui-password') || String(req.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const a = Buffer.from(provided);
    const b = Buffer.from(config.uiPassword);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };
  app.use('/api', (req, res, next) => {
    if (req.path === '/i18n' || passwordOk(req)) return next(); // static strings need no auth
    res.status(401).json({ error: 'unauthorized' });
  });

  // ── JSON API ────────────────────────────────────────────────────
  app.get('/api/status', (_req, res) => {
    const agents = registry.status().map((a) => ({ ...a, isDefault: a.name === hub.currentAgent }));
    res.json({
      ok: true,
      version,
      now: Date.now(),
      config: {
        publicUrl: config.publicUrl,
        defaultLang: config.defaultLang,
        defaultAgent: hub.currentAgent,
        agentWorkdir: config.agentWorkdir,
        allowedChatIds: config.allowedChatIds,
        uiProtected: !!config.uiPassword,
      },
      channels: Object.values(channels).map((c) => ({ label: CHANNEL_LABELS[c.name] ?? c.name, ...c.status() })),
      agents,
      stats: hub.stats(),
    });
  });

  app.get('/api/i18n', (_req, res) => res.json(allDicts()));

  app.get('/api/conversations', (_req, res) => {
    res.json({ conversations: hub.store.list(50) });
  });

  app.get('/api/logs', (req, res) => {
    const n = Math.min(500, Number.parseInt(req.query.n, 10) || 200);
    res.json({ lines: logTail(n) });
  });

  app.post('/api/config/default-agent', express.json({ limit: '16kb' }), (req, res) => {
    try {
      const agent = hub.setDefaultAgent(String(req.body?.agent ?? ''));
      res.json({ ok: true, defaultAgent: agent });
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  });

  app.post('/api/chat', express.json({ limit: '64kb' }), async (req, res) => {
    const text = String(req.body?.text ?? '').trim();
    const chatId = String(req.body?.chatId ?? '').trim().slice(0, 64) || 'web-anonymous';
    if (!text) return res.status(400).json({ error: 'text is required' });

    // first message from a browser fixes the conversation language for that chat
    if (['en', 'vi'].includes(req.body?.lang)) {
      const conv = hub.store.get('web', chatId);
      if (!conv.lang) conv.lang = req.body.lang;
    }

    try {
      const result = await hub.handleInbound(
        { channel: 'web', chatId, userId: chatId, userName: 'Web UI', text, ts: Date.now() },
        { onReply: async () => {}, onTyping: async () => {} },
      );
      res.json({ ok: true, ...result });
    } catch (e) {
      log.error(`/api/chat failed: ${e.message}`);
      res.status(500).json({ error: e.message });
    }
  });

  app.get(['/healthz', '/api/health'], (_req, res) => res.json({ ok: true, uptime: process.uptime() }));

  // ── Telegram webhook ────────────────────────────────────────────
  app.post('/webhook/telegram', rawBody, (req, res) => {
    const ch = channels.telegram;
    if (!ch.enabled || !ch.verifyWebhook(req.headers)) return res.status(401).end();
    res.status(200).end();
    const msg = ch.parseUpdate(parseRaw(req.body));
    if (msg) hub.handleInbound(msg).catch((e) => log.error(`telegram handler: ${e.message}`));
  });

  // ── Messenger webhook ───────────────────────────────────────────
  app
    .route('/webhook/messenger')
    .get((req, res) => {
      const challenge = channels.messenger.verifySubscription(req.query);
      if (challenge === null) return res.status(403).send('Forbidden');
      res.status(200).send(String(challenge));
    })
    .post(rawBody, (req, res) => {
      const ch = channels.messenger;
      if (!ch.enabled) return res.status(404).end();
      if (!ch.verifySignature(req.body, req.get('x-hub-signature-256'))) {
        log.warn('messenger webhook: bad X-Hub-Signature-256');
        return res.status(401).end();
      }
      res.status(200).end();
      const body = parseRaw(req.body);
      if (!body) return;
      for (const msg of ch.parse(body)) {
        ch.markSeen(msg.chatId).catch(() => {});
        hub.handleInbound(msg).catch((e) => log.error(`messenger handler: ${e.message}`));
      }
    });

  // ── Zalo webhook ────────────────────────────────────────────────
  app.post('/webhook/zalo', rawBody, (req, res) => {
    const ch = channels.zalo;
    if (!ch.enabled) return res.status(404).end();
    if (!ch.verifySignature(req.body, req.headers)) {
      log.warn('zalo webhook: bad X-ZEvent-Signature');
      if (ch.enforce) return res.status(401).end();
    }
    res.status(200).end();
    const body = parseRaw(req.body);
    if (!body) return;
    const msg = ch.parse(body);
    if (msg) hub.handleInbound(msg).catch((e) => log.error(`zalo handler: ${e.message}`));
  });

  app.use((err, _req, res, _next) => {
    log.error(`unhandled: ${err.message}`);
    res.status(500).json({ error: 'internal error' });
  });

  return app;
}
