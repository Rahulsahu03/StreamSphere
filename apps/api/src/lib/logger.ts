const REDACT_KEYS = new Set(['password', 'passwordHash', 'token', 'refreshToken', 'accessToken', 'secret', 'authorization']);

function redact(obj: unknown): unknown {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(redact);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = REDACT_KEYS.has(k) ? '[REDACTED]' : redact(v);
  }
  return out;
}

export const logger = {
  info(msg: string, meta?: Record<string, unknown>) {
    console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'INFO', msg, ...(meta ? { meta: redact(meta) } : {}) }));
  },
  warn(msg: string, meta?: Record<string, unknown>) {
    console.warn(JSON.stringify({ ts: new Date().toISOString(), level: 'WARN', msg, ...(meta ? { meta: redact(meta) } : {}) }));
  },
  error(msg: string, meta?: Record<string, unknown>) {
    console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'ERROR', msg, ...(meta ? { meta: redact(meta) } : {}) }));
  },
};
