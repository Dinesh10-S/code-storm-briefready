const LEVEL_ORDER = {
  info: 1,
  warn: 2,
  error: 3,
  silent: 4,
};

const SENSITIVE_KEYS = new Set([
  'apikey',
  'api_key',
  'gemini_api_key',
  'x-goog-api-key',
  'authorization',
  'requesttext',
  'originalrequest',
  'secret',
  'token',
]);

function redactObject(value) {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(redactObject);

  const out = {};
  for (const [key, val] of Object.entries(value)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      out[key] = '[REDACTED]';
    } else if (val && typeof val === 'object') {
      out[key] = redactObject(val);
    } else {
      out[key] = val;
    }
  }
  return out;
}

export function createLogger(level = 'info') {
  const threshold = LEVEL_ORDER[level] ?? LEVEL_ORDER.info;

  const emit = (lvl, event, meta = {}) => {
    if ((LEVEL_ORDER[lvl] ?? 1) < threshold) return;
    const entry = {
      ts: new Date().toISOString(),
      level: lvl,
      event,
      ...redactObject(meta),
    };
    const line = JSON.stringify(entry);
    if (lvl === 'error') {
      console.error(line);
    } else if (lvl === 'warn') {
      console.warn(line);
    } else {
      console.log(line);
    }
  };

  return {
    info: (event, meta) => emit('info', event, meta),
    warn: (event, meta) => emit('warn', event, meta),
    error: (event, meta) => emit('error', event, meta),
  };
}
