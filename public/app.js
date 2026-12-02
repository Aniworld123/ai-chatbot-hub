/* AI Chatbot Hub — web UI (vanilla JS, English + Tiếng Việt) */
(() => {
  'use strict';

  // ── icons ───────────────────────────────────────────────────────
  const SVG = {
    logo: '<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="currentColor"/><path d="M18 22h28a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H30l-9 7v-7h-3a4 4 0 0 1-4-4V26a4 4 0 0 1 4-4z" fill="#fff"/><circle cx="26" cy="33" r="2.5" fill="currentColor"/><circle cx="34" cy="33" r="2.5" fill="currentColor"/><circle cx="42" cy="33" r="2.5" fill="currentColor"/></svg>',
    telegram: '<svg viewBox="0 0 24 24"><path d="M21.9 4.6c.2-1-.8-1.8-1.7-1.4L2.6 10.1c-1 .4-1 1.8 0 2.2l4.5 1.4 1.7 5.4c.2.7 1 .9 1.5.4l2.5-2.4 4.6 3.4c.6.4 1.4.1 1.6-.6l3-14.9z"/></svg>',
    messenger: '<svg viewBox="0 0 24 24"><path d="M12 2C6.5 2 2 6.1 2 11.2c0 2.9 1.4 5.4 3.7 7.1V22l3.4-1.9c.9.3 1.9.4 2.9.4 5.5 0 10-4.1 10-9.2S17.5 2 12 2zm1 12.4l-2.5-2.7-5 2.7 5.5-5.8 2.6 2.7 4.9-2.7-5.5 5.8z"/></svg>',
    zalo: '<svg viewBox="0 0 24 24"><path d="M5 4h14v2.6l-8 9.8h8V19H5v-2.6l8-9.8H5z"/></svg>',
    claude: '<svg viewBox="0 0 24 24"><path d="M12 2.5l1.9 5.8 5.8 1.9-5.8 1.9L12 17.9l-1.9-5.8L4.3 10.2l5.8-1.9z"/><path d="M18.8 14.2l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"/></svg>',
    codex: '<svg viewBox="0 0 24 24"><path d="M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm2.5 5.5L9 12l-2.5 2.5M12 15h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    antigravity: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><ellipse cx="12" cy="12" rx="10" ry="4.2" fill="none" stroke="currentColor" stroke-width="1.8" transform="rotate(-25 12 12)"/></svg>',
    echo: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 13.7-5.7L20 8M20 4v4h-4M20 12a8 8 0 0 1-13.7 5.7L4 16M4 20v-4h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    user: '<svg viewBox="0 0 24 24"><path d="M12 12a4.5 4.5 0 1 0-4.5-4.5A4.5 4.5 0 0 0 12 12zm0 2c-4 0-8 2-8 5v2h16v-2c0-3-4-5-8-5z"/></svg>',
    bot: '<svg viewBox="0 0 24 24"><path d="M12 2a1 1 0 0 1 1 1v2h5a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3h5V3a1 1 0 0 1 1-1zM8.5 10.5A1.5 1.5 0 1 0 10 12a1.5 1.5 0 0 0-1.5-1.5zm7 0A1.5 1.5 0 1 0 17 12a1.5 1.5 0 0 0-1.5-1.5zM8 16h8v1.5H8z"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><path d="M8 2h10a2 2 0 0 1 2 2v12h-2V4H8V2zM4 6h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/></svg>',
  };

  // ── state ───────────────────────────────────────────────────────
  const $ = (sel, root = document) => root.querySelector(sel);
  const randomId = () => 'web-' + Math.random().toString(36).slice(2, 10);
  const state = {
    lang: localStorage.getItem('hub.lang') || null,
    dicts: { en: {}, vi: {} },
    status: null,
    password: localStorage.getItem('hub.pw') || '',
    chatId: localStorage.getItem('hub.chatId') || randomId(),
    busy: false,
    timer: null,
  };
  localStorage.setItem('hub.chatId', state.chatId);

  const t = (key, vars) => {
    const dict = state.dicts[state.lang] || {};
    let s = dict[key] ?? state.dicts.en?.[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v ?? ''));
    return s;
  };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // ── API ─────────────────────────────────────────────────────────
  async function api(path, opts = {}) {
    const res = await fetch(path, {
      ...opts,
      headers: {
        'content-type': 'application/json',
        ...(state.password ? { 'x-ui-password': state.password } : {}),
        ...(opts.headers || {}),
      },
    });
    if (res.status === 401) {
      showLock();
      throw new Error('unauthorized');
    }
    if (!res.ok) throw new Error(`${path} → HTTP ${res.status}`);
    return res.json();
  }

  // ── i18n ────────────────────────────────────────────────────────
  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => (el.placeholder = t(el.dataset.i18nPlaceholder)));
    document.querySelectorAll('[data-i18n-title]').forEach((el) => (el.title = t(el.dataset.i18nTitle)));
    document.querySelectorAll('.lang-switch button').forEach((b) => b.classList.toggle('active', b.dataset.lang === state.lang));
    renderAll();
  }

  function setLang(lang) {
    state.lang = lang === 'en' ? 'en' : 'vi';
    localStorage.setItem('hub.lang', state.lang);
    applyI18n();
  }

  // ── formatting helpers ──────────────────────────────────────────
  const rel = (ts) => {
    try {
      const diffMin = Math.round((Date.now() - ts) / 60000);
      const rtf = new Intl.RelativeTimeFormat(state.lang, { numeric: 'auto' });
      if (diffMin < 1) return rtf.format(0, 'minute');
      if (diffMin < 60) return rtf.format(-diffMin, 'minute');
      const h = Math.round(diffMin / 60);
      if (h < 24) return rtf.format(-h, 'hour');
      return rtf.format(-Math.round(h / 24), 'day');
    } catch {
      return new Date(ts).toLocaleString();
    }
  };
  const uptime = (sec) => {
    const s = Math.max(0, sec | 0);
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    if (d) return `${d}d ${h}h`;
    if (h) return `${h}h ${m}m`;
    return `${m}m ${s % 60}s`;
  };

  // ── rendering ───────────────────────────────────────────────────
  function renderAll() {
    renderStatus();
    renderChannels();
    renderAgents();
    renderConversations();
    renderQuick();
  }

  function renderStatus() {
    const pill = $('#server-pill');
    const st = state.status;
    if (!st) return;
    pill.classList.toggle('online', !!st.ok);
    pill.classList.toggle('offline', !st.ok);
    $('#server-state').textContent = `${t('ui.online')} · ${t('ui.uptime')} ${uptime(st.stats.uptimeSec)}`;
    $('#default-agent-label').textContent = `${t('ui.defaultAgent')}: ${st.config.defaultAgent}`;
    $('#chat-agent').innerHTML = `<span class="dot"></span>${t('ui.currentAgent')}: <b>${esc(st.config.defaultAgent)}</b>`;
    $('#foot-stats').textContent = `${t('ui.totalMessages')}: ${st.stats.inbound} · ${t('ui.errors')}: ${st.stats.errors} · ${t('ui.workspace')}: ${st.config.agentWorkdir}`;
    $('#public-url-warning').hidden = !!st.config.publicUrl;
  }

  function renderChannels() {
    const ul = $('#channels');
    const st = state.status;
    if (!st) return (ul.innerHTML = '');
    ul.innerHTML = st.channels
      .map((c) => {
        const icon = `<span class="row-icon ${c.name} ${c.enabled ? '' : 'off'}">${SVG[c.name] || SVG.echo}</span>`;
        const badge = c.enabled
          ? `<span class="badge ok">${esc(t('ui.configured'))}</span>`
          : `<span class="badge off">${esc(t('ui.notConfigured'))}</span>`;
        const sub = [];
        if (c.name === 'telegram' && c.botUsername) sub.push('@' + esc(c.botUsername));
        if (c.enabled) sub.push(`${t('ui.mode')}: ${c.mode === 'polling' ? t('ui.polling') : c.mode === 'webhook' ? t('ui.webhook') : esc(c.mode)}`);
        else sub.push(t('ui.disabled'));
        const hook = c.webhookUrl
          ? `<div class="row-sub wrap mono">${esc(c.webhookUrl)} <button class="btn icon ghost copy" type="button" data-copy="${esc(c.webhookUrl)}" title="${esc(t('ui.copyWebhook'))}">${SVG.copy}</button></div>`
          : '';
        return `<li class="row">${icon}<div class="row-main"><div class="row-title">${esc(c.label)} ${badge}</div><div class="row-sub">${sub.join(' · ')}</div>${hook}</div></li>`;
      })
      .join('');
  }

  function renderAgents() {
    const ul = $('#agents');
    const st = state.status;
    if (!st) return;
    ul.innerHTML = st.agents
      .map((a) => {
        const icon = `<span class="row-icon ${a.name} ${a.available ? '' : 'off'}">${SVG[a.name] || SVG.echo}</span>`;
        const cli = a.cmd
          ? a.available
            ? `<span class="badge ok">${esc(t('ui.detected'))}${a.version ? ' · ' + esc(a.version) : ''}</span>`
            : `<span class="badge bad">${esc(t('ui.notDetected'))}</span>`
          : `<span class="badge ok">${esc(a.version)}</span>`;
        const def = a.isDefault ? `<span class="badge accent">${esc(t('ui.default'))}</span>` : '';
        const btn = a.isDefault
          ? ''
          : `<button class="btn ghost sm" type="button" data-default="${esc(a.name)}" ${a.available ? '' : 'disabled title="' + esc(t('ui.notDetected')) + '"'}>${esc(t('ui.setDefault'))}</button>`;
        const sub = a.cmd ? `$ ${esc(a.cmd)} · ${t('ui.resume')}: ${a.resume ? t('ui.on') : t('ui.off')}` : esc(a.label);
        return `<li class="row">${icon}<div class="row-main"><div class="row-title">${esc(a.label)} ${cli} ${def}</div><div class="row-sub mono">${sub}</div></div><div class="row-actions">${btn}</div></li>`;
      })
      .join('');
  }

  function renderConversations(list) {
    const ul = $('#conversations');
    if (!list) return;
    ul.innerHTML = list.length
      ? list
          .map((c) => {
            const name = c.userName || c.chatId;
            return `<li class="row">
              <span class="row-icon ${esc(c.channel)}">${SVG[c.channel] || SVG.echo}</span>
              <div class="row-main">
                <div class="row-title">${esc(name)} <span class="muted small">${esc(c.channel)}${c.agent ? ' · ' + esc(c.agent) : ''}</span></div>
                <div class="row-sub">${esc(c.lastMessage) || '<i>' + esc(t('ui.noConversations')) + '</i>'}</div>
              </div>
              <div class="row-meta">${c.count} ${esc(t('ui.messages'))}<br />${rel(c.updatedAt)}</div>
            </li>`;
          })
          .join('')
      : `<li class="empty">${esc(t('ui.noConversations'))}</li>`;
  }

  function renderLogs(lines) {
    const pre = $('#logs');
    if (!lines) return;
    pre.innerHTML = lines.length
      ? lines
          .slice(-120)
          .map((l) => {
            const time = `<span class="t">${esc(l.ts.slice(11, 19))}</span>`;
            const scope = `<span class="s">${esc(l.scope)}</span>`;
            return `${time} <span class="${esc(l.level)}">${esc(l.level.toUpperCase().padEnd(5))}</span> ${scope} ${esc(l.msg)}`;
          })
          .join('\n')
      : esc(t('ui.noLogs'));
    pre.scrollTop = pre.scrollHeight;
  }

  const QUICK = ['/help', '/status', '/agent claude', '/agent codex', '/agent antigravity', '/agent echo', '/reset', '/lang en', '/lang vi'];
  function renderQuick() {
    const q = $('#quick');
    q.innerHTML = `<span class="muted small">${esc(t('ui.quickCommands'))}:</span>` + QUICK.map((c) => `<button class="chip" type="button" data-cmd="${esc(c)}">${esc(c)}</button>`).join('');
  }

  // ── chat ────────────────────────────────────────────────────────
  function addBubble(role, text, meta) {
    const box = $('#messages');
    const el = document.createElement('div');
    el.className = `msg ${role}`;
    el.innerHTML = `<span class="avatar">${role === 'user' ? SVG.user : SVG.bot}</span><div><div class="bubble">${esc(text)}${meta ? `<span class="meta">${esc(meta)}</span>` : ''}</div></div>`;
    box.appendChild(el);
    box.scrollTop = box.scrollHeight;
    return el;
  }

  function addTyping() {
    const box = $('#messages');
    const el = document.createElement('div');
    el.className = 'msg bot';
    el.innerHTML = `<span class="avatar">${SVG.bot}</span><div><div class="bubble"><span class="typing"><i></i><i></i><i></i></span></div></div>`;
    box.appendChild(el);
    box.scrollTop = box.scrollHeight;
    return el;
  }

  async function send(text) {
    const body = text.trim();
    if (!body || state.busy) return;
    state.busy = true;
    document.querySelectorAll('.chip, #composer button').forEach((b) => (b.disabled = true));
    addBubble('user', body, new Date().toLocaleTimeString(state.lang === 'vi' ? 'vi-VN' : 'en-GB'));
    $('#input').value = '';
    $('#input').style.height = 'auto';
    const typing = addTyping();
    try {
      const r = await api('/api/chat', { method: 'POST', body: JSON.stringify({ text: body, chatId: state.chatId, lang: state.lang }) });
      typing.remove();
      const replies = r.replies?.length ? r.replies : ['…'];
      replies.forEach((rep) => addBubble('bot', rep, `${r.agent ?? ''} · ${new Date().toLocaleTimeString(state.lang === 'vi' ? 'vi-VN' : 'en-GB')}`));
    } catch (e) {
      typing.remove();
      addBubble('bot', `${t('ui.error')}: ${e.message}`);
    } finally {
      state.busy = false;
      document.querySelectorAll('.chip, #composer button').forEach((b) => (b.disabled = false));
      refresh();
    }
  }

  // ── lock screen ─────────────────────────────────────────────────
  function showLock() {
    if (state.status?.config?.uiProtected === false) return;
    $('#lock').hidden = false;
    $('#lock-input').focus();
  }

  // ── polling ─────────────────────────────────────────────────────
  async function refresh() {
    try {
      const [st, conv, logs] = await Promise.all([api('/api/status'), api('/api/conversations'), api('/api/logs?n=120')]);
      state.status = st;
      renderStatus();
      renderChannels();
      renderAgents();
      renderConversations(conv.conversations);
      renderLogs(logs.lines);
      $('#lock').hidden = true;
    } catch {
      /* 401 handled in api(); transient errors → keep last render */
    }
  }

  // ── boot ────────────────────────────────────────────────────────
  async function boot() {
    document.querySelectorAll('.lang-switch button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
    $('#refresh').addEventListener('click', refresh);
    $('#composer').addEventListener('submit', (e) => {
      e.preventDefault();
      send($('#input').value);
    });
    $('#input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send($('#input').value);
      }
    });
    $('#input').addEventListener('input', (e) => {
      e.target.style.height = 'auto';
      e.target.style.height = Math.min(180, e.target.scrollHeight) + 'px';
    });
    $('#quick').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-cmd]');
      if (chip) send(chip.dataset.cmd);
    });
    $('#agents').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-default]');
      if (!btn) return;
      await api('/api/config/default-agent', { method: 'POST', body: JSON.stringify({ agent: btn.dataset.default }) });
      refresh();
    });
    $('#channels').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-copy]');
      if (!btn) return;
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        btn.title = t('ui.copied');
      } catch {
        /* clipboard may be blocked */
      }
    });
    $('#lock-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      state.password = $('#lock-input').value;
      localStorage.setItem('hub.pw', state.password);
      $('#lock-error').hidden = true;
      try {
        await api('/api/status');
        $('#lock').hidden = true;
        refresh();
      } catch {
        $('#lock-error').hidden = false;
      }
    });

    try {
      state.dicts = await (await fetch('/api/i18n')).json();
    } catch {
      state.dicts = { en: {}, vi: {} };
    }
    if (!state.lang) {
      try {
        const st = await (await fetch('/api/status')).json();
        state.lang = st?.config?.defaultLang === 'en' ? 'en' : 'vi';
      } catch {
        state.lang = 'vi';
      }
    }
    applyI18n();
    addBubble('bot', t('ui.greeting') + '\n' + t('ui.hint'));
    await refresh();
    if (state.status && !state.status.agents.some((a) => a.available && a.name !== 'echo')) {
      addBubble('bot', '⚠️ ' + t('ui.noAgent'));
    }
    state.timer = setInterval(refresh, 5000);
  }

  boot();
})();
