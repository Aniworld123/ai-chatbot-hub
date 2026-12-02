# AI Chatbot Hub

[Tiếng Việt](README_VI.md) · **English** · [README.md](README.md)

> **Một bot, ba ứng dụng chat, ba coding agent.**
> Zalo · Messenger · Telegram → Claude Code · Codex · Antigravity

Cổng chatbot AI đa kênh viết bằng Node.js (chỉ ~2 dependency, không cần database).
Mọi ứng dụng chat đều nói chuyện với cùng một hub; hub chạy nhiệm vụ của bạn bằng
**CLI agent ở chế độ headless** rồi gửi kết quả về. Kèm **bảng điều khiển web tone cam – trắng**, song ngữ **Anh – Việt**.

```
 ┌──────────┐    ┌────────────┐    ┌───────────┐
 │  Zalo OA │    │ Messenger  │    │ Telegram  │   webhook / long-polling
 └────┬─────┘    └─────┬──────┘    └─────┬─────┘
      └────────────────┼─────────────────┘
                       ▼
        ┌──────────────────────────┐       ┌──────────────────────┐
        │   AI Chatbot Hub (Node)  │◄─────►│  Bảng điều khiển     │
        │  router · store · i18n   │  API  │  cam – trắng,        │
        │  EN / VI · lệnh /        │       │  khu thử nghiệm     │
        └────────────┬─────────────┘       └──────────────────────┘
                     │  gọi CLI headless trong AGENT_WORKDIR
   ┌─────────────────┼────────────────────────┐
   ▼                 ▼                        ▼
claude -p        codex exec --json        agy -p
(Claude Code)    (Codex CLI)              (Antigravity CLI)
```

---

## Tính năng

- **Kênh kết nối** — Telegram (long-polling *hoặc* webhook), Facebook Messenger (webhook + kiểm tra `X-Hub-Signature-256`), Zalo Official Account (webhook + kiểm tra MAC `X-ZEvent-Signature`)
- **Agent** — Claude Code, Codex, Antigravity (đều chạy headless), kèm agent **echo** tích hợp để đấu nối trước khi cài CLI
- **Nhớ theo từng hội thoại** — agent, ngôn ngữ (EN/VI) và session id của CLI được giữ lại sau khi restart (`--resume` / `resume` / `--conversation`)
- **Lệnh slash** dùng được ở mọi kênh — `/help` `/agent` `/status` `/lang` `/reset`
- Chỉ báo "đang gõ", câu trả lời dài tự chia theo giới hạn từng kênh, chặn chạy chồng trong cùng một hội thoại
- **Bảng điều khiển web** — trạng thái kênh & agent (đã có CLI? phiên bản?), khu thử nghiệm chat, hội thoại gần đây, nhật ký trực tiếp, đổi agent mặc định ngay trên UI
- **Bảo mật** — whitelist `ALLOWED_CHAT_IDS`, mật khẩu UI (tuỳ chọn), xác minh chữ ký webhook, không có khoá bí mật nào trong repo
- Docker + docker-compose, GitHub Actions CI, bộ test `node --test` (34 test)

## Bắt đầu nhanh

```bash
git clone https://github.com/Aniworld123/ai-chatbot-hub.git
cd ai-chatbot-hub
npm install
cp .env.example .env        # điền ít nhất 1 kênh và 1 agent
npm run check               # in cấu hình hiện tại và CLI nào đã được tìm thấy
npm start                   # → http://localhost:3000
```

Mở bảng điều khiển, chọn agent, gõ nhiệm vụ vào **Khu thử nghiệm** — bạn đang đi đúng đường đi mà các ứng dụng chat sẽ dùng.

## Cài CLI của agent

Hub **không** gọi thẳng API AI; hub điều khiển CLI chính thức ở chế độ headless, nên bạn dùng luôn gói đăng ký Claude / OpenAI / Google hiện có.

| Agent | Cài | Đăng nhập | Lệnh hub chạy |
|---|---|---|---|
| **Claude Code** | `npm i -g @anthropic-ai/claude-code` | chạy `claude` một lần, hoặc đặt `ANTHROPIC_API_KEY` | `claude -p "<prompt>" --output-format json [--resume <session>]` |
| **Codex** | `npm i -g @openai/codex` | chạy `codex login`, hoặc đặt `OPENAI_API_KEY` | `codex exec --json --sandbox workspace-write [--full-auto] "<prompt>"` |
| **Antigravity** | `curl -fsSL https://antigravity.google/cli/install.sh \| bash` (binary: `agy`) | chạy `agy` một lần (đăng nhập Google), hoặc đặt `GEMINI_API_KEY` | `agy -p "<prompt>" --output-format json [--conversation <id>]` |

`npm run check` sẽ cho biết CLI nào có trong `PATH`.

> [!WARNING]
> Agent có thể đọc/ghi file và chạy lệnh trong **`AGENT_WORKDIR`** (mặc định là chính repo này).
> Hãy trỏ nó tới một thư mục riêng, đặt `ALLOWED_CHAT_IDS` và tinh chỉnh quyền cho từng agent:
> `CLAUDE_CODE_PERMISSION_MODE`, `CLAUDE_CODE_ALLOWED_TOOLS`, `CODEX_SANDBOX`, `ANTIGRAVITY_MODE`.
> Mặc định là thận trọng (Codex `workspace-write`, Claude Code không cấp thêm quyền).

## Kết nối kênh

### Telegram — dễ nhất, không cần URL công khai

1. Nhắn [@BotFather](https://t.me/BotFather) → `/newbot` → copy token vào `TELEGRAM_BOT_TOKEN`.
2. Chạy hub, gửi `/help` cho bot. Xong (chế độ long-polling).
3. Muốn dùng webhook: đặt `PUBLIC_URL=https://bot.example.com` và `TELEGRAM_MODE=webhook`.

### Facebook Messenger

1. [developers.facebook.com](https://developers.facebook.com) → *Create app* → thêm sản phẩm **Messenger** → *Customize with Messenger*.
2. Tạo/chọn Page → tạo **Page access token** → `MESSENGER_PAGE_ACCESS_TOKEN`.
   **App secret** (*App settings → Basic*) → `MESSENGER_APP_SECRET`.
3. Cho hub có HTTPS công khai: `ngrok http 3000` (hoặc cloudflared / tên miền) → `PUBLIC_URL=https://xxxx.ngrok.app`.
4. *Webhooks* → Callback URL `https://<PUBLIC_URL>/webhook/messenger`, Verify token = `MESSENGER_VERIFY_TOKEN`,
   đăng ký field `messages` và `messaging_postbacks`, rồi chọn Page của bạn.

### Zalo Official Account

1. [Zalo OA](https://oa.zalo.me) → tạo OA (loại chatbot) → *API / WebView* → tạo **access token** → `ZALO_OA_ACCESS_TOKEN`.
2. **Khóa bí mật OA** → `ZALO_OA_SECRET` (hub kiểm tra `X-ZEvent-Signature = mac=sha256(app_id + body + timestamp + secret)`).
3. `PUBLIC_URL` phải là HTTPS công khai → đặt **webhook** của OA thành `https://<PUBLIC_URL>/webhook/zalo`.
4. Nhắn OA từ tài khoản Zalo → `/help`.

## Lệnh (mọi kênh + khu thử nghiệm)

| Lệnh | Tác dụng |
|---|---|
| `/help`, `/start` | trợ giúp / lời chào |
| `/agent` | xem agent hiện tại |
| `/agent claude` · `codex` · `antigravity` · `echo` | đổi agent **cho hội thoại này** (bắt đầu phiên mới) |
| `/status` | agent, ngôn ngữ, số tin nhắn, thư mục làm việc |
| `/lang en` · `vi` | đổi ngôn ngữ bot cho hội thoại này (đồng thời yêu cầu agent trả lời bằng ngôn ngữ đó) |
| `/reset` | xoá session CLI và lịch sử |

Mọi tin nhắn khác sẽ được chuyển tới agent như một nhiệm vụ.

## Cấu hình

Mọi biến đều tuỳ chọn — xem [`.env.example`](.env.example) để có danh sách đầy đủ kèm giải thích.

| Biến | Mặc định | Mục đích |
|---|---|---|
| `PORT` / `HOST` | `3000` / `0.0.0.0` | máy chủ HTTP |
| `PUBLIC_URL` | – | URL HTTPS công khai cho webhook |
| `DEFAULT_LANG` | `vi` | `en` hoặc `vi` |
| `DEFAULT_AGENT` | `claude` | `claude` · `codex` · `antigravity` · `echo` |
| `AGENT_WORKDIR` | `.` | thư mục agent làm việc trong đó |
| `AGENT_TIMEOUT_SEC` | `600` | huỷ lượt chạy agent sau N giây |
| `ALLOWED_CHAT_IDS` | *(rỗng = ai cũng được)* | danh sách ID chat/user, cách nhau bằng dấu phẩy |
| `UI_PASSWORD` | *(rỗng)* | mật khẩu cho bảng điều khiển & API |
| `STORE_PATH` | `data/store.json` | lưu JSON hội thoại/session (`""` = chỉ trong RAM) |
| `CLAUDE_CODE_ARGS` / `CODEX_ARGS` / `ANTIGRAVITY_ARGS` | – | cờ CLI thêm, vd `--max-turns 8` |
| `CLAUDE_CODE_MODEL` / `CODEX_MODEL` / `ANTIGRAVITY_MODEL` | mặc định CLI | ghi đè model |
| `CLAUDE_CODE_RESUME` / `CODEX_RESUME` / `ANTIGRAVITY_RESUME` | `true` / `false` / `true` | phiên đa lượt theo từng hội thoại |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_MODE` | –, `polling` | Telegram |
| `MESSENGER_PAGE_ACCESS_TOKEN`, `MESSENGER_APP_SECRET`, `MESSENGER_VERIFY_TOKEN` | – | Messenger |
| `ZALO_OA_ACCESS_TOKEN`, `ZALO_OA_SECRET`, `ZALO_OA_WEBHOOK_ENFORCE` | –, –, `true` | Zalo OA |

## HTTP API

| Method | Path | Mô tả |
|---|---|---|
| `GET` | `/` | bảng điều khiển |
| `GET` | `/api/status` | kênh, agent (đã có CLI, phiên bản), thống kê, cấu hình |
| `GET` | `/api/i18n` | từ điển EN + VI |
| `POST` | `/api/chat` | `{ text, chatId?, lang? }` → `{ replies[], agent, lang }` (cùng luồng với ứng dụng chat) |
| `POST` | `/api/config/default-agent` | `{ agent }` → đổi agent mặc định lúc đang chạy |
| `GET` | `/api/conversations` | hội thoại gần đây |
| `GET` | `/api/logs?n=200` | đuôi nhật ký |
| `GET` | `/healthz` | kiểm tra sống |
| `POST` | `/webhook/telegram` · `GET+POST /webhook/messenger` · `POST /webhook/zalo` | webhook các kênh |

Mọi route `/api/*` (trừ `/api/i18n`) cần header `X-UI-Password: <UI_PASSWORD>` khi đã đặt mật khẩu.

## Cấu trúc dự án

```
src/
  index.js            khởi động: config → store → agents → channels → hub → HTTP server
  config.js           đọc env (dotenv), giá trị mặc định, `npm run check`
  router.js           Hub: phân quyền, lệnh /, chạy agent, trả lời
  store.js            trạng thái theo hội thoại (ngôn ngữ, agent, session id, lịch sử) + lưu JSON
  i18n.js             từ điển EN / VI (tin nhắn bot + chuỗi giao diện)
  logger.js           logger màu + ring buffer cho giao diện
  text.js             chia câu trả lời, phân tích lệnh, hàm tiện ích
  agents/             CliAgent cơ sở → claude-code.js, codex.js, antigravity.js, echo.js
  channels/           telegram.js, messenger.js, zalo.js (+ helper HTTP dùng chung)
  web/app.js          Express: giao diện tĩnh, JSON API, endpoint webhook
public/               bảng điều khiển (HTML/CSS/JS thuần, tone cam – trắng)
test/                 unit test với node --test
```

## Docker

```bash
cp .env.example .env
mkdir -p workspace                       # thư mục agent làm việc trong đó
docker compose up --build                # mặc định cài sẵn Claude Code CLI
docker compose exec hub claude           # đăng nhập CLI một lần (nếu không dùng API key)
```

Build kèm CLI khác: `docker build --build-arg INSTALL_CODEX=true --build-arg INSTALL_ANTIGRAVITY=true .`

## Phát triển

```bash
npm run dev      # node --watch
npm test         # 34 unit test: router, kênh, agent, i18n, hàm xử lý văn bản
npm run check    # tóm tắt cấu hình + dò CLI
```

## Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| Giao diện báo *Thiếu CLI* | cài CLI toàn cục và đảm bảo nó nằm trong `PATH` của tiến trình chạy hub (systemd/pm2 có `PATH` riêng) |
| Agent trả về lỗi "exited with code" | chạy thử đúng lệnh đó trong `AGENT_WORKDIR` (vd `claude -p hi --output-format json`) — thường là chưa đăng nhập |
| Messenger không nhận được tin | `PUBLIC_URL` phải là HTTPS công khai, Page phải đăng ký webhook, bật field `messages` |
| Zalo gửi trả lời lỗi | token OA hết hạn hoặc người dùng chưa tương tác với OA; tạo lại token |
| Xung đột `getUpdates` (Telegram) | có tiến trình khác đang polling cùng token, hoặc webhook chưa gỡ — hub tự gọi `deleteWebhook` khi start ở chế độ polling |

## Giấy phép

[MIT](LICENSE)
