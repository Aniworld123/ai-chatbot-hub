import { CliAgent } from './base.js';

/**
 * Google Antigravity CLI (`agy`) — headless print mode.
 *
 *   agy -p "<prompt>" --output-format json [--conversation <id>] [--model m] [--mode plan|accept-edits|auto]
 *
 * The JSON shape is not strictly documented, so we try the common field names and fall
 * back to the raw output. Install: curl -fsSL https://antigravity.google/cli/install.sh | bash
 * Headless auth: sign in once interactively, or export GEMINI_API_KEY.
 */
export class AntigravityAgent extends CliAgent {
  constructor({ cfg, workdir, timeoutSec, logger }) {
    super({ name: 'antigravity', label: 'Antigravity CLI', cmd: cfg.cmd, workdir, timeoutSec, logger });
    this.model = cfg.model;
    this.mode = cfg.mode;
    this.resume = cfg.resume;
    this.extraArgs = cfg.extraArgs;
  }

  buildArgs({ prompt, sessionId }) {
    const args = ['-p', prompt, '--output-format', 'json'];
    if (sessionId && this.resume) args.push('--conversation', sessionId);
    if (this.model) args.push('--model', this.model);
    if (this.mode) args.push('--mode', this.mode);
    args.push('--print-timeout', `${Math.max(1, Math.ceil(this.timeoutSec / 60))}m`);
    args.push(...this.extraArgs);
    return args;
  }

  parse(stdout) {
    const raw = stdout.trim();
    if (!raw) return { text: '', sessionId: null };
    // stream-json would give several objects; keep the last one that looks like a result
    const objects = [];
    for (const line of raw.split('\n')) {
      try {
        objects.push(JSON.parse(line));
      } catch {
        /* not json */
      }
    }
    if (!objects.length) {
      try {
        objects.push(JSON.parse(raw));
      } catch {
        return { text: raw, sessionId: null };
      }
    }
    const j = objects.at(-1) ?? {};
    const text =
      j.result ??
      j.response ??
      j.text ??
      j.output ??
      j.content ??
      j.message ??
      j.answer ??
      objects.map((o) => o.result ?? o.text ?? o.delta ?? '').join('') ??
      raw;
    const sessionId = j.session_id ?? j.conversation_id ?? j.sessionId ?? j.thread_id ?? j.id ?? null;
    return { text: typeof text === 'string' ? text : JSON.stringify(text, null, 2), sessionId };
  }
}
