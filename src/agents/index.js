import { spawnSync } from 'node:child_process';
import { ClaudeCodeAgent } from './claude-code.js';
import { CodexAgent } from './codex.js';
import { AntigravityAgent } from './antigravity.js';
import { EchoAgent } from './echo.js';

function detectCommand(cmd) {
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], {
    encoding: 'utf8',
    timeout: 5000,
  });
  return r.status === 0;
}

function detectVersion(cmd) {
  const r = spawnSync(cmd, ['--version'], {
    encoding: 'utf8',
    timeout: 8000,
    shell: process.platform === 'win32',
    windowsHide: true,
  });
  if (r.status !== 0 || !r.stdout) return '';
  return (r.stdout || '').trim().split('\n')[0].slice(0, 60);
}

/** Creates every agent and probes the PATH for their CLIs. */
export class AgentRegistry {
  constructor(config, logger) {
    const common = { workdir: config.agentWorkdir, timeoutSec: config.agentTimeoutSec };
    this.log = logger?.child('agents');
    this.agents = {
      claude: new ClaudeCodeAgent({ ...common, cfg: config.agents.claude, logger: this.log }),
      codex: new CodexAgent({ ...common, cfg: config.agents.codex, logger: this.log }),
      antigravity: new AntigravityAgent({ ...common, cfg: config.agents.antigravity, logger: this.log }),
      echo: new EchoAgent(),
    };
    this.detectAll();
  }

  detectAll() {
    for (const a of Object.values(this.agents)) {
      if (!a.cmd) continue;
      a.detected = detectCommand(a.cmd);
      a.version = a.detected ? detectVersion(a.cmd) : '';
      this.log?.info(`${a.name.padEnd(12)} ${a.cmd.padEnd(8)} ${a.detected ? `found ${a.version}` : 'NOT found in PATH'}`);
    }
  }

  get(name) {
    return this.agents[name] ?? null;
  }

  has(name) {
    return Object.hasOwn(this.agents, name);
  }

  names() {
    return Object.keys(this.agents);
  }

  status() {
    return Object.values(this.agents).map((a) => a.status());
  }
}
