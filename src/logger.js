const RING_LIMIT = 500;
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold = LEVELS[String(process.env.LOG_LEVEL || 'info').toLowerCase()] ?? LEVELS.info;
const useColor = !!process.stdout.isTTY && !process.env.NO_COLOR;

const C = {
  time: '\x1b[90m',
  scope: '\x1b[35m',
  debug: '\x1b[90m',
  info: '\x1b[38;5;208m',
  warn: '\x1b[33m',
  error: '\x1b[31m',
  reset: '\x1b[0m',
};

const ring = [];

function stringify(arg) {
  if (arg instanceof Error) {
    const where = arg.stack ? '\n' + errLines(arg.stack) : '';
    return `${arg.name}: ${arg.message}${where}`;
  }
  if (typeof arg === 'string') return arg;
  try {
    return JSON.stringify(arg);
  } catch {
    return String(arg);
  }
}

function errLines(stack) {
  return stack
    .split('\n')
    .slice(1, 4)
    .map((l) => l.trim())
    .join('\n');
}

function write(level, scope, args) {
  if (LEVELS[level] < threshold) return;
  const msg = args.map(stringify).join(' ');
  ring.push({ ts: new Date().toISOString(), level, scope, msg });
  if (ring.length > RING_LIMIT) ring.splice(0, ring.length - RING_LIMIT);

  const time = new Date().toISOString().slice(11, 19);
  const lvl = level.toUpperCase().padEnd(5);
  const line = useColor
    ? `${C.time}${time}${C.reset} ${C[level]}${lvl}${C.reset} ${C.scope}${scope}${C.reset} ${msg}`
    : `${time} ${lvl} ${scope} ${msg}`;
  (level === 'error' ? process.stderr : process.stdout).write(line + '\n');
}

export function createLogger(scope = 'hub') {
  return {
    scope,
    debug: (...a) => write('debug', scope, a),
    info: (...a) => write('info', scope, a),
    warn: (...a) => write('warn', scope, a),
    error: (...a) => write('error', scope, a),
    child: (child) => createLogger(`${scope}:${child}`),
  };
}

/** Last `n` log lines (for the web UI). */
export function logTail(n = 200) {
  return ring.slice(-n);
}
