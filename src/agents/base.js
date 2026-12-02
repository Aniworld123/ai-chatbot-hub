import { spawn } from 'node:child_process';
import { AgentError } from './errors.js';
import { truncate } from '../text.js';

const MAX_CAPTURE = 2 * 1024 * 1024; // 2 MB of stdout/stderr is plenty for a chat reply

/**
 * Base class for CLI-driven agents (Claude Code, Codex, Antigravity).
 * Spawns the CLI in headless "print" mode, captures stdout and lets the
 * subclass turn it into `{ text, sessionId }`.
 */
export class CliAgent {
  /**
   * @param {object} opts
   * @param {string} opts.name      short id used in commands (/agent <name>)
   * @param {string} opts.label     human readable name
   * @param {string} opts.cmd       binary to spawn (must be in PATH)
   * @param {string} opts.workdir   working directory for the agent
   * @param {number} opts.timeoutSec
   * @param {object} opts.logger
   */
  constructor({ name, label, cmd, workdir, timeoutSec, logger }) {
    this.name = name;
    this.label = label;
    this.cmd = cmd;
    this.workdir = workdir;
    this.timeoutSec = timeoutSec;
    this.timeoutMs = timeoutSec * 1000;
    this.logger = logger ?? console;
    this.detected = false;
    this.version = '';
  }

  get available() {
    return this.detected;
  }

  /** @returns {string[]} argv (without the binary) */
  buildArgs(_input) {
    throw new Error('CliAgent.buildArgs() not implemented');
  }

  /** @returns {{ text: string, sessionId?: string|null, meta?: object }} */
  parse(_stdout, _ctx) {
    throw new Error('CliAgent.parse() not implemented');
  }

  /**
   * Run one turn.
   * @param {{ prompt: string, text: string, sessionId?: string|null, lang: string, conv: object, msg: object }} input
   * @returns {Promise<{ text: string, sessionId: string|null, agent: string, meta?: object }>}
   */
  async run(input) {
    if (!this.detected) {
      throw new AgentError(`CLI "${this.cmd}" not found in PATH`, { code: 'cli_missing' });
    }
    const args = this.buildArgs(input);
    this.logger.debug(`$ ${this.cmd} ${args.map((a) => truncate(a, 60)).join(' ')}`);

    return new Promise((resolve, reject) => {
      let settled = false;
      let stdout = '';
      let stderr = '';
      let killed = false;

      let child;
      try {
        child = spawn(this.cmd, args, {
          cwd: this.workdir,
          env: process.env,
          windowsHide: true,
          // npm-installed CLIs are .cmd shims on Windows and need a shell
          shell: process.platform === 'win32',
        });
      } catch (e) {
        return reject(new AgentError(`Failed to spawn ${this.cmd}: ${e.message}`, { code: 'spawn_failed' }));
      }

      const timer = setTimeout(() => {
        killed = true;
        child.kill('SIGTERM');
        setTimeout(() => {
          if (child.exitCode === null) child.kill('SIGKILL');
        }, 5000).unref();
      }, this.timeoutMs);

      child.stdout?.on('data', (d) => {
        if (stdout.length < MAX_CAPTURE) stdout += d;
      });
      child.stderr?.on('data', (d) => {
        if (stderr.length < MAX_CAPTURE) stderr += d;
      });
      child.on('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new AgentError(`Failed to start ${this.cmd}: ${err.message}`, { code: 'spawn_failed' }));
      });
      child.on('close', (code, signal) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const tail = stderr.trim().split('\n').slice(-8).join('\n');

        if (killed) {
          return reject(new AgentError(`${this.label} timed out after ${this.timeoutSec}s`, { code: 'timeout' }));
        }
        if (code !== 0) {
          return reject(
            new AgentError(`${this.label} exited with code ${code ?? signal}${tail ? `\n${tail}` : ''}`, {
              code: 'exit',
              detail: { code, signal, stderr: tail },
            }),
          );
        }
        try {
          const out = this.parse(stdout, { stderr });
          resolve({ ...out, text: String(out.text ?? ''), agent: this.name });
        } catch (e) {
          reject(new AgentError(`Could not parse ${this.label} output: ${e.message}`, { code: 'parse' }));
        }
      });
    });
  }

  status() {
    return {
      name: this.name,
      label: this.label,
      cmd: this.cmd,
      detected: this.detected,
      version: this.version,
      available: this.available,
      resume: !!this.resume,
    };
  }
}
