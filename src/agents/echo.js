/**
 * Built-in mock agent. Always "available", never spawns anything.
 * Useful for wiring up channels before the real CLIs are installed.
 */
export class EchoAgent {
  constructor() {
    this.name = 'echo';
    this.label = 'Echo (test)';
    this.cmd = null;
    this.detected = true;
    this.version = 'built-in';
    this.resume = false;
    this.history = [];
  }

  get available() {
    return true;
  }

  async run({ text, prompt, sessionId, lang, msg }) {
    this.history.push(text);
    const reply = [
      '🔔 echo agent — no CLI was called.',
      '',
      `channel : ${msg?.channel ?? '-'}    lang: ${lang}`,
      `session : ${sessionId ?? '(new)'}`,
      '',
      '── prompt sent to the agent ' + '─'.repeat(16),
      prompt,
    ].join('\n');
    return { text: reply, sessionId: sessionId ?? 'echo-session', agent: 'echo' };
  }

  status() {
    return {
      name: this.name,
      label: this.label,
      cmd: null,
      detected: true,
      version: this.version,
      available: true,
      resume: false,
    };
  }
}
