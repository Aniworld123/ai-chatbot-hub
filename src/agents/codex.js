import { CliAgent } from './base.js';

/**
 * OpenAI Codex CLI — non-interactive mode.
 *
 *   codex exec --json [--sandbox workspace-write] [-m model] "<prompt>"
 *   codex exec --json resume <thread_id> "<prompt>"          (optional, CODEX_RESUME=true)
 *
 * stdout is JSON Lines. The final answer is the last
 *   { "type": "item.completed", "item": { "type": "agent_message", "text": "..." } }
 * event; the session id comes from { "type": "thread.started", "thread_id": "..." }.
 * Docs: https://developers.openai.com/codex/cli/reference
 */
export class CodexAgent extends CliAgent {
  constructor({ cfg, workdir, timeoutSec, logger }) {
    super({ name: 'codex', label: 'Codex CLI', cmd: cfg.cmd, workdir, timeoutSec, logger });
    this.model = cfg.model;
    this.sandbox = cfg.sandbox;
    this.resume = cfg.resume;
    this.extraArgs = cfg.extraArgs;
  }

  buildArgs({ prompt, sessionId }) {
    const args = ['exec', '--json', '--skip-git-repo-check'];
    if (this.model) args.push('-m', this.model);
    if (this.sandbox) args.push('--sandbox', this.sandbox);
    args.push(...this.extraArgs);
    if (sessionId && this.resume) args.push('resume', sessionId);
    args.push(prompt);
    return args;
  }

  parse(stdout) {
    let text = null;
    let sessionId = null;
    for (const line of stdout.split('\n')) {
      const s = line.trim();
      if (!s) continue;
      let ev;
      try {
        ev = JSON.parse(s);
      } catch {
        continue; // human-readable noise on stdout
      }
      if (ev.type === 'thread.started' && ev.thread_id) sessionId = ev.thread_id;
      if (ev.type === 'session_configured' && ev.session_id) sessionId = ev.session_id;
      if (ev.item?.type === 'agent_message' && typeof ev.item.text === 'string') text = ev.item.text;
      // older experimental schema: { msg: { type: 'agent_message', message } }
      if (ev.msg?.type === 'agent_message' && typeof ev.msg.message === 'string') text = ev.msg.message;
    }
    if (text == null) text = stdout.trim(); // --json unsupported → raw output
    return { text, sessionId };
  }
}
