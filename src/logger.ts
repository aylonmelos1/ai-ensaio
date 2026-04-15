import { AsyncLocalStorage } from 'node:async_hooks';
import { Logger, type ILogObj } from 'tslog';

type AppLogObj = ILogObj & {
  requestId?: string | (() => string | undefined);
};

const als = new AsyncLocalStorage<{ requestId: string }>();

function parseLogType() {
  const raw = (process.env.LOG_TYPE ?? '').trim().toLowerCase();
  if (raw === 'json' || raw === 'pretty' || raw === 'hidden') return raw;
  return process.env.NODE_ENV === 'production' ? 'json' : 'pretty';
}

function parseMinLevel() {
  const raw = (process.env.LOG_LEVEL ?? '').trim().toLowerCase();
  const map: Record<string, number> = {
    silly: 0,
    trace: 1,
    debug: 2,
    info: 3,
    warn: 4,
    error: 5,
    fatal: 6,
  };
  if (raw in map) return map[raw]!;
  const num = Number(raw);
  if (Number.isFinite(num) && num >= 0 && num <= 6) return Math.floor(num);
  return process.env.NODE_ENV === 'production' ? 3 : 2;
}

const defaultLogObject: Partial<AppLogObj> = {
  requestId: () => als.getStore()?.requestId,
};

export const log: Logger<AppLogObj> = new Logger<AppLogObj>(
  {
    name: 'ai-ensaio',
    type: parseLogType(),
    minLevel: parseMinLevel(),
    hideLogPositionForProduction: process.env.NODE_ENV === 'production',
    maskValuesOfKeys: [
      'password',
      'authorization',
      'cookie',
      'jwt',
      'jwt_secret',
      'gemini_api_key',
      'groq_api_key',
      'r2_secret_access_key',
      'r2_secret_key',
      'r2_access_key_id',
      'r2_access_key',
      'api_key',
      'secret',
      'token',
    ],
    maskValuesOfKeysCaseInsensitive: true,
  },
  defaultLogObject,
);

export function runWithRequestId<T>(requestId: string, fn: () => T): T {
  return als.run({ requestId }, fn);
}

export function currentRequestId() {
  return als.getStore()?.requestId;
}
