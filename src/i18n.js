export const LANGS = ['en', 'vi'];

const en = {
  // ── bot-facing messages ─────────────────────────────────────────
  'bot.welcome':
    "👋 Hi {name}! I'm your AI assistant — powered by Claude Code, Codex or Antigravity.\n\nSend me a task and I'll run it in the workspace:\n{workdir}\n\n{help}",
  'bot.help':
    '🧭 Commands\n/help — show this help\n/agent [name] — show or switch agent (claude, codex, antigravity, echo)\n/status — current agent & language\n/lang <en|vi> — change language\n/reset — start a new session\n\nAnything else is forwarded to the agent as a task.',
  'bot.agentSwitched': '✅ Agent switched to {agent}.',
  'bot.agentCurrent': '🤖 Current agent: {agent}\nAvailable: {list}',
  'bot.agentUnknown': '❓ Unknown agent "{agent}".\nAvailable: {agents}',
  'bot.status':
    '📊 Status\nAgent: {agent}\nLanguage: {lang}\nMessages in this chat: {count}\nWorkspace: {workdir}',
  'bot.langUsage': 'Usage: /lang <en|vi>',
  'bot.langSet': '🌐 Language set to English.',
  'bot.reset': '🗑 Session cleared — the next message starts a fresh conversation.',
  'bot.unknownCommand': '❓ Unknown command /{cmd}\n\n{help}',
  'bot.busy': '⏳ Still working on your previous request — one moment.',
  'bot.error': '⚠️ {agent} failed: {error}',
  'bot.timeout': "⏱ {agent} didn't finish within {sec}s. Try /reset or a smaller task.",
  'bot.notAllowed':
    "🔒 This chat isn't allowed to use the bot. Ask the admin to add {chatId} to ALLOWED_CHAT_IDS.",
  'bot.textOnly': '🙏 I can only read text messages for now.',
  'bot.notConfigured': '⚠️ Agent "{agent}" isn\'t available on this server. Send /agent to switch.',
  'bot.cliMissing':
    "⚠️ The {agent} CLI wasn't found on this server (`{cmd}`). Install it and restart the hub.",
  'bot.replyLang': 'Reply in English.',

  // ── web UI ──────────────────────────────────────────────────────
  'ui.title': 'AI Chatbot Hub',
  'ui.tagline': 'Zalo · Messenger · Telegram → Claude Code · Codex · Antigravity',
  'ui.channels': 'Channels',
  'ui.agents': 'Agents',
  'ui.playground': 'Playground',
  'ui.playgroundHint':
    'Talk to the hub exactly like a chat app would — same router, same agent, same session.',
  'ui.placeholder': 'Type a task or /help…',
  'ui.send': 'Send',
  'ui.you': 'You',
  'ui.bot': 'Bot',
  'ui.conversations': 'Recent conversations',
  'ui.logs': 'Live log',
  'ui.noLogs': 'No events yet.',
  'ui.noConversations': 'No conversations yet.',
  'ui.configured': 'Configured',
  'ui.notConfigured': 'Not configured',
  'ui.detected': 'CLI found',
  'ui.notDetected': 'CLI missing',
  'ui.default': 'Default',
  'ui.setDefault': 'Set default',
  'ui.mode': 'Mode',
  'ui.webhook': 'Webhook',
  'ui.polling': 'Polling',
  'ui.disabled': 'Disabled',
  'ui.uptime': 'Uptime',
  'ui.messages': 'msgs',
  'ui.online': 'Online',
  'ui.offline': 'Offline',
  'ui.quickCommands': 'Quick commands',
  'ui.workspace': 'Workspace',
  'ui.publicUrlMissing':
    'PUBLIC_URL is not set — Messenger and Zalo webhooks need a public HTTPS URL (ngrok / cloudflared / domain).',
  'ui.password': 'UI password',
  'ui.passwordHint': 'This hub is protected. Enter the value of UI_PASSWORD.',
  'ui.passwordPlaceholder': 'Password',
  'ui.wrongPassword': 'Wrong password',
  'ui.unlock': 'Unlock',
  'ui.refresh': 'Refresh',
  'ui.footer': 'Open-source · MIT · Node.js 20+',
  'ui.greeting': 'Hi! Pick an agent on the left, then send me a task.',
  'ui.noAgent':
    'No agent CLI detected — install Claude Code, Codex or Antigravity, or pick the echo agent for testing.',
  'ui.hint': 'Tip: /agent codex · /reset · /lang vi',
  'ui.copyWebhook': 'Copy webhook URL',
  'ui.copied': 'Copied!',
  'ui.thinking': 'Thinking…',
  'ui.session': 'Session',
  'ui.on': 'on',
  'ui.off': 'off',
  'ui.resume': 'resume',
  'ui.defaultAgent': 'Default agent',
  'ui.totalMessages': 'Messages',
  'ui.errors': 'Errors',
  'ui.chatId': 'Chat ID',
  'ui.currentAgent': 'Agent',
  'ui.error': 'Request failed',
};

const vi = {
  // ── bot-facing messages ─────────────────────────────────────────
  'bot.welcome':
    '👋 Chào {name}! Mình là trợ lý AI của bạn — vận hành bởi Claude Code, Codex hoặc Antigravity.\n\nGửi việc cho mình, mình sẽ thực hiện ngay trong thư mục:\n{workdir}\n\n{help}',
  'bot.help':
    '🧭 Lệnh\n/help — xem trợ giúp\n/agent [tên] — xem hoặc đổi agent (claude, codex, antigravity, echo)\n/status — agent & ngôn ngữ hiện tại\n/lang <en|vi> — đổi ngôn ngữ\n/reset — bắt đầu phiên mới\n\nMọi tin nhắn khác sẽ được chuyển thẳng tới agent như một nhiệm vụ.',
  'bot.agentSwitched': '✅ Đã đổi agent sang {agent}.',
  'bot.agentCurrent': '🤖 Agent hiện tại: {agent}\nCó sẵn: {list}',
  'bot.agentUnknown': '❓ Không có agent "{agent}".\nCó sẵn: {agents}',
  'bot.status':
    '📊 Trạng thái\nAgent: {agent}\nNgôn ngữ: {lang}\nSố tin nhắn trong hội thoại: {count}\nThư mục làm việc: {workdir}',
  'bot.langUsage': 'Cách dùng: /lang <en|vi>',
  'bot.langSet': '🌐 Đã đổi ngôn ngữ sang Tiếng Việt.',
  'bot.reset': '🗑 Đã xoá phiên — tin nhắn tiếp theo sẽ bắt đầu cuộc trò chuyện mới.',
  'bot.unknownCommand': '❓ Không hiểu lệnh /{cmd}\n\n{help}',
  'bot.busy': '⏳ Đang xử lý yêu cầu trước của bạn, vui lòng chờ chút.',
  'bot.error': '⚠️ {agent} gặp lỗi: {error}',
  'bot.timeout': '⏱ {agent} không hoàn thành trong {sec}s. Hãy thử /reset hoặc chia nhỏ nhiệm vụ.',
  'bot.notAllowed':
    '🔒 Hội thoại này chưa được cấp quyền dùng bot. Hãy nhờ quản trị viên thêm {chatId} vào ALLOWED_CHAT_IDS.',
  'bot.textOnly': '🙏 Hiện mình chỉ đọc được tin nhắn văn bản.',
  'bot.notConfigured': '⚠️ Agent "{agent}" không khả dụng trên máy chủ. Gõ /agent để đổi.',
  'bot.cliMissing':
    '⚠️ Không tìm thấy CLI {agent} trên máy chủ (`{cmd}`). Hãy cài đặt rồi khởi động lại hub.',
  'bot.replyLang': 'Trả lời bằng tiếng Việt.',

  // ── web UI ──────────────────────────────────────────────────────
  'ui.title': 'AI Chatbot Hub',
  'ui.tagline': 'Zalo · Messenger · Telegram → Claude Code · Codex · Antigravity',
  'ui.channels': 'Kênh kết nối',
  'ui.agents': 'Agent',
  'ui.playground': 'Khu thử nghiệm',
  'ui.playgroundHint':
    'Nhắn với hub giống hệt như từ ứng dụng chat — cùng router, cùng agent, cùng phiên.',
  'ui.placeholder': 'Nhập nhiệm vụ hoặc /help…',
  'ui.send': 'Gửi',
  'ui.you': 'Bạn',
  'ui.bot': 'Bot',
  'ui.conversations': 'Hội thoại gần đây',
  'ui.logs': 'Nhật ký trực tiếp',
  'ui.noLogs': 'Chưa có sự kiện nào.',
  'ui.noConversations': 'Chưa có hội thoại nào.',
  'ui.configured': 'Đã cấu hình',
  'ui.notConfigured': 'Chưa cấu hình',
  'ui.detected': 'Đã có CLI',
  'ui.notDetected': 'Thiếu CLI',
  'ui.default': 'Mặc định',
  'ui.setDefault': 'Đặt mặc định',
  'ui.mode': 'Chế độ',
  'ui.webhook': 'Webhook',
  'ui.polling': 'Polling',
  'ui.disabled': 'Tắt',
  'ui.uptime': 'Thời gian chạy',
  'ui.messages': 'tin',
  'ui.online': 'Trực tuyến',
  'ui.offline': 'Ngoại tuyến',
  'ui.quickCommands': 'Lệnh nhanh',
  'ui.workspace': 'Thư mục làm việc',
  'ui.publicUrlMissing':
    'Chưa đặt PUBLIC_URL — webhook Messenger và Zalo cần URL HTTPS công khai (ngrok / cloudflared / tên miền).',
  'ui.password': 'Mật khẩu giao diện',
  'ui.passwordHint': 'Hub được bảo mật. Nhập giá trị của UI_PASSWORD.',
  'ui.passwordPlaceholder': 'Mật khẩu',
  'ui.wrongPassword': 'Sai mật khẩu',
  'ui.unlock': 'Mở khóa',
  'ui.refresh': 'Làm mới',
  'ui.footer': 'Mã nguồn mở · MIT · Node.js 20+',
  'ui.greeting': 'Chào bạn! Chọn agent ở bên trái rồi gửi nhiệm vụ cho mình nhé.',
  'ui.noAgent':
    'Không tìm thấy CLI của agent nào — hãy cài Claude Code, Codex hoặc Antigravity, hoặc chọn agent echo để thử nghiệm.',
  'ui.hint': 'Mẹo: /agent codex · /reset · /lang en',
  'ui.copyWebhook': 'Sao chép URL webhook',
  'ui.copied': 'Đã sao chép!',
  'ui.thinking': 'Đang suy nghĩ…',
  'ui.session': 'Phiên',
  'ui.on': 'bật',
  'ui.off': 'tắt',
  'ui.resume': 'tiếp tục phiên',
  'ui.defaultAgent': 'Agent mặc định',
  'ui.totalMessages': 'Tin nhắn',
  'ui.errors': 'Lỗi',
  'ui.chatId': 'Mã hội thoại',
  'ui.currentAgent': 'Agent',
  'ui.error': 'Yêu cầu thất bại',
};

const dicts = { en, vi };

export function normalizeLang(lang) {
  return LANGS.includes(String(lang || '').toLowerCase()) ? String(lang).toLowerCase() : 'en';
}

/** Translate `key` with `{placeholders}` replaced by `vars`. Falls back to English, then the key. */
export function t(lang, key, vars = {}) {
  const dict = dicts[normalizeLang(lang)] ?? en;
  let s = dict[key] ?? en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v ?? ''));
  return s;
}

/** Full dictionary for a language (with English fallbacks merged in). */
export function getDict(lang) {
  return { ...en, ...dicts[normalizeLang(lang)] };
}

export function allDicts() {
  return { langs: LANGS, en: getDict('en'), vi: getDict('vi') };
}
