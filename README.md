# AI Chatbot Hub

**English** · [Tiếng Việt](README_VI.md)

> **One bot, three chat apps, three coding agents.**
> Zalo · Messenger · Telegram → Claude Code · Codex · Antigravity

A multi-channel AI chatbot gateway in Node.js (≈2 dependencies, no database).
Each chat app talks to the same hub; the hub runs your task with a **headless CLI agent**
and sends the answer back. Ships with an **orange & white web dashboard** in **English and Vietnamese**.

```
 ┌──────────┐    ┌────────────┐    ┌───────────┐
 │  Zalo OA │    │ Messenger  │    │ Telegram  │   webhooks / long-polling
 └────┬─────┘    └─────┬──────┘    └─────┬─────┘
      └────────────────┼─────────────────┘
                       ▼
        ┌──────────────────────────┐       ┌──────────────────────┐
        │   AI Chatbot Hub (Node)  │◄─────►│  Web dashboard       │
        │  router · store · i18n   │  API  │  orange & white,     │
        │  EN / VI · /commands     │       │  EN / VI playground  │
        └────────────┬─────────────┘       └──────────────────────┘
                     │  spawn headless CLI in AGENT_WORKDIR
   ┌─────────────────┼────────────────────────┐
   ▼                 ▼                        ▼
claude -p        codex exec --json        agy -p
(Claude Code)    (Codex CLI)              (Antigravity CLI)
```

---

## Features

- **Channels** — Telegram (long-polling *or* webhook), Facebook Messenger (webhook + `X-Hub-Signature-256` check), Zalo Official Account (webhook + `X-ZEvent-Signature` MAC check)
- **Agents** — Claude Code, Codex, Antigravity (all headless), plus a built-in **echo** agent for wiring things up before the CLIs are installed
- **Per-chat memory** — agent choice, language (EN/VI) and the CLI session id survive restarts (`--resume` / `resume` / `--conversation`)
- **Slash commands** in every channel — `/help` `/agent` `/status` `/lang` `/reset`
- Typing indicators, long answers split to each channel's limit, one-run-per-chat busy protection
- **Web dashboard** — channel & agent status (CLI detected? version?), playground chat, recent conversations, live log, switch the default agent at runtime
- **Security** — `ALLOWED_CHAT_IDS` whitelist, optional dashboard password, webhook signature verification, no secrets in the repo
- Docker + docker-compose, GitHub Actions CI, `node --test` suite (34 tests)

## Quick start

```bash
git clone https://github.com/Aniworld123/ai-chatbot-hub.git
cd ai-chatbot-hub
npm install
cp .env.example .env        # fill in at least one channel and one agent
npm run check               # prints what is configured and which CLIs were found
npm start                   # → http://localhost:3000
```

Open the dashboard, pick an agent, type a task in the **Playground** — you are talking to the same router the chat apps use.

## Install the agent CLIs

The hub does **not** talk to an AI API directly; it drives the official CLIs in headless mode, so you use your existing Claude / OpenAI / Google subscription.

| Agent | Install | Login | Command the hub runs |
|---|---|---|---|
| **Claude Code** | `npm i -g @anthropic-ai/claude-code` | run `claude` once, or set `ANTHROPIC_API_KEY` | `claude -p "<prompt>" --output-format json [--resume <session>]` |
| **Codex** | `npm i -g @openai/codex` | run `codex login`, or set `OPENAI_API_KEY` | `codex exec --json --sandbox workspace-write [--full-auto] "<prompt>"` |
| **Antigravity** | `curl -fsSL https://antigravity.google/cli/install.sh \| bash` (binary: `agy`) | run `agy` once (Google sign-in), or set `GEMINI_API_KEY` | `agy -p "<prompt>" --output-format json [--conversation <id>]` |

`npm run check` tells you which CLIs were found in `PATH`.

> [!WARNING]
> The agents can read/write files and run commands inside **`AGENT_WORKDIR`** (default: this repo).
> Point it at a dedicated workspace, set `ALLOWED_CHAT_IDS`, and tune the permission knobs per agent:
> `CLAUDE_CODE_PERMISSION_MODE`, `CLAUDE_CODE_ALLOWED_TOOLS`, `CODEX_SANDBOX`, `ANTIGRAVITY_MODE`.
> The defaults are conservative (Codex `workspace-write`, no extra permissions for Claude Code).

## Connect a channel

### Telegram — easiest, no public URL needed

1. Talk to [@BotFather](https://t.me/BotFather) → `/newbot` → copy the token into `TELEGRAM_BOT_TOKEN`.
2. Start the hub, send `/help` to your bot. That's it (long-polling).
3. Optional webhook mode: set `PUBLIC_URL=https://bot.example.com` and `TELEGRAM_MODE=webhook`.

### Facebook Messenger

1. [developers.facebook.com](https://developers.facebook.com) → *Create app* → add product **Messenger** → *Customize with Messenger*.
2. Create/select a Page → generate a **Page access token** → `MESSENGER_PAGE_ACCESS_TOKEN`.
   App **secret** (*App settings → Basic*) → `MESSENGER_APP_SECRET`.
3. Make the hub reachable over HTTPS: `ngrok http 3000` (or cloudflared / your domain) → `PUBLIC_URL=https://xxxx.ngrok.app`.
4. *Webhooks* → Callback URL `https://<PUBLIC_URL>/webhook/messenger`, Verify token = `MESSENGER_VERIFY_TOKEN`,
   subscribe to `messages` and `messaging_postbacks`, then select your Page.

### Zalo Official Account

1. [Zalo OA](https://oa.zalo.me) → create an OA (chatbot type) → *API / WebView* → create an **access token** → `ZALO_OA_ACCESS_TOKEN`.
2. OA **secret key** → `ZALO_OA_SECRET` (the hub verifies `X-ZEvent-Signature = mac=sha256(app_id + body + timestamp + secret)`).
3. `PUBLIC_URL` must be a public HTTPS URL → set the OA **webhook** to `https://<PUBLIC_URL>/webhook/zalo`.
4. Message the OA from a Zalo account → `/help`.

## Commands (every channel + playground)

| Command | What it does |
|---|---|
| `/help`, `/start` | help text / welcome |
| `/agent` | show the current agent |
| `/agent claude` · `codex` · `antigravity` · `echo` | switch agent **for this chat** (starts a fresh session) |
| `/status` | agent, language, message count, workspace |
| `/lang en` · `vi` | change the bot language for this chat (also tells the agent which language to answer in) |
| `/reset` | drop the CLI session and history |

Anything else is forwarded to the agent as a task.

## Configuration

All variables are optional — see [`.env.example`](.env.example) for the annotated list.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` / `HOST` | `3000` / `0.0.0.0` | HTTP server |
| `PUBLIC_URL` | – | public HTTPS base URL for webhooks |
| `DEFAULT_LANG` | `vi` | `en` or `vi` |
| `DEFAULT_AGENT` | `claude` | `claude` · `codex` · `antigravity` · `echo` |
| `AGENT_WORKDIR` | `.` | folder the agents work in |
| `AGENT_TIMEOUT_SEC` | `600` | kill an agent run after N seconds |
| `ALLOWED_CHAT_IDS` | *(empty = everyone)* | comma-separated chat/user IDs |
| `UI_PASSWORD` | *(empty)* | password for the dashboard & API |
| `STORE_PATH` | `data/store.json` | JSON persistence of chats/sessions (`""` = memory only) |
| `CLAUDE_CODE_ARGS` / `CODEX_ARGS` / `ANTIGRAVITY_ARGS` | – | extra CLI flags, e.g. `--max-turns 8` |
| `CLAUDE_CODE_MODEL` / `CODEX_MODEL` / `ANTIGRAVITY_MODEL` | CLI default | model override |
| `CLAUDE_CODE_RESUME` / `CODEX_RESUME` / `ANTIGRAVITY_RESUME` | `true` / `false` / `true` | multi-turn sessions per chat |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_MODE` | –, `polling` | Telegram |
| `MESSENGER_PAGE_ACCESS_TOKEN`, `MESSENGER_APP_SECRET`, `MESSENGER_VERIFY_TOKEN` | – | Messenger |
| `ZALO_OA_ACCESS_TOKEN`, `ZALO_OA_SECRET`, `ZALO_OA_WEBHOOK_ENFORCE` | –, –, `true` | Zalo OA |

## HTTP API

| Method | Path | Description |
|---|---|---|
| `GET` | `/` | dashboard |
| `GET` | `/api/status` | channels, agents (CLI detected, version), stats, config |
| `GET` | `/api/i18n` | EN + VI dictionaries |
| `POST` | `/api/chat` | `{ text, chatId?, lang? }` → `{ replies[], agent, lang }` (same pipeline as the chat apps) |
| `POST` | `/api/config/default-agent` | `{ agent }` → switch the default agent at runtime |
| `GET` | `/api/conversations` | recent chats |
| `GET` | `/api/logs?n=200` | log tail |
| `GET` | `/healthz` | liveness |
| `POST` | `/webhook/telegram` · `GET+POST /webhook/messenger` · `POST /webhook/zalo` | channel webhooks |

All `/api/*` routes (except `/api/i18n`) require `X-UI-Password: <UI_PASSWORD>` when a password is set.

## Project structure

```
src/
  index.js            boot: config → store → agents → channels → hub → HTTP server
  config.js           env parsing (dotenv), defaults, `npm run check`
  router.js           Hub: access control, /commands, agent runs, replies
  store.js            per-chat state (lang, agent, session id, history) + JSON persistence
  i18n.js             EN / VI dictionaries (bot messages + dashboard strings)
  logger.js           colored console logger + ring buffer for the dashboard
  text.js             reply chunking, command parsing, helpers
  agents/             CliAgent base → claude-code.js, codex.js, antigravity.js, echo.js
  channels/           telegram.js, messenger.js, zalo.js (+ shared HTTP helper)
  web/app.js          Express: static dashboard, JSON API, webhook endpoints
public/               dashboard (vanilla HTML/CSS/JS, orange & white)
test/                 node --test unit tests
```

## Docker

```bash
cp .env.example .env
mkdir -p workspace                       # the folder the agents work in
docker compose up --build                # installs the Claude Code CLI by default
docker compose exec hub claude           # one-time login for the CLI (if not using an API key)
```

Build with the other CLIs: `docker build --build-arg INSTALL_CODEX=true --build-arg INSTALL_ANTIGRAVITY=true .`

## Development

```bash
npm run dev      # node --watch
npm test         # 34 unit tests: router, channels, agents, i18n, text helpers
npm run check    # config summary + CLI detection
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| Dashboard shows *CLI missing* | install the CLI globally and make sure it is in the `PATH` of the process that starts the hub (systemd/pm2 have their own `PATH`) |
| Agent answers with an "exited with code" error | run the same command by hand in `AGENT_WORKDIR` (e.g. `claude -p hi --output-format json`) — usually a login problem |
| Messenger never delivers messages | `PUBLIC_URL` must be public HTTPS, Page must be subscribed to the webhook, `messages` field enabled |
| Zalo replies fail with an error code | the OA access token expired or the user has not interacted with the OA; regenerate the token |
| `getUpdates` conflict (Telegram) | another instance is polling with the same token, or a webhook is still set — the hub calls `deleteWebhook` on start in polling mode |

## License

[MIT](LICENSE)
