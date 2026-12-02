export class AgentError extends Error {
  /**
   * @param {string} message
   * @param {{ code?: string, detail?: unknown }} [opts]
   */
  constructor(message, { code = 'error', detail } = {}) {
    super(message);
    this.name = 'AgentError';
    this.code = code;
    this.detail = detail;
  }
}
