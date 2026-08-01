import env from './env.js';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };
const threshold = LEVELS[env.LOG_LEVEL] ?? LEVELS.info;

const SECRET_KEYS = /pass|secret|token|authorization|cookie|signature|key$/i;

/** Recursively strip anything that smells like a credential before logging. */
export function redact(value, depth = 0) {
  if (value === null || value === undefined || depth > 4) return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (typeof value === 'object') {
    if (value instanceof Error) return { name: value.name, message: value.message };
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SECRET_KEYS.test(k) ? '[redacted]' : redact(v, depth + 1);
    }
    return out;
  }
  return value;
}

function emit(level, args) {
  if (LEVELS[level] < threshold) return;
  const stamp = new Date().toISOString();
  const parts = args.map((a) => (typeof a === 'object' ? JSON.stringify(redact(a)) : a));
  const line = `${stamp} ${level.toUpperCase().padEnd(5)} ${parts.join(' ')}`;
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export const logger = {
  debug: (...a) => emit('debug', a),
  info: (...a) => emit('info', a),
  warn: (...a) => emit('warn', a),
  error: (...a) => emit('error', a),
};

export default logger;
