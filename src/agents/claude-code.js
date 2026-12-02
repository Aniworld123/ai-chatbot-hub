import { CliAgent } from './base.js';

/**
 * Anthropic Claude Code — headless mode.
 *
 *   claude -p "<prompt>" --output-format json [--resume <session_id>] [--model m]
 *
 * stdout is a single JSON object: { result, session_id, total_cost_usd, num_turns, is_error, ... }
 * Docs: https://docs.anthropic.com/en/docs/claude-code/sdk/sdk-headless
 */
export class ClaudeCodeAgent extends CliAgent {
  constructor({ cfg, workdir, timeoutSec, logger }) {
    super({ name: 'claude', label: 'Claude Code', cmd: cfg.cmd, workdir, timeoutSec, logger });
    this.model = cfg.model;
    this.resume = cfg.resume;
    this.permissionMode = cfg.permissionMode;
    this.allowedTools = cfg.allowedTools;
    this.extraArgs = cfg.extraArgs;
  }

  buildArgs({ prompt, sessionId }) {
    const args = ['-p', prompt, '--output-format', 'json'];
    if (sessionId && this.resume) args.push('--resume', sessionId);
    if (this.model) args.push('--model', this.model);
    if (this.permissionMode) args.push('--permission-mode', this.permissionMode);
    const tools = this.allowedTools.split(',').map((s) => s.trim()).filter(Boolean);
    if (tools.length) args.push('--allowedTools', ...tools);
    args.push(...this.extraArgs);
    return args;
  }

  parse(stdout) {
    const raw = stdout.trim();
    if (!raw) return { text: '', sessionId: null };
    try {
      const j = JSON.parse(raw);
      return {
        text: typeof j.result === 'string' ? j.result : raw,
        sessionId: j.session_id ?? null,
        meta: { costUsd: j.total_cost_usd, turns: j.num_turns, isError: !!j.is_error },
      };
    } catch {
      // Older versions / warnings printed before the JSON: fall back to raw text
      return { text: raw, sessionId: null };
    }
  }
}
