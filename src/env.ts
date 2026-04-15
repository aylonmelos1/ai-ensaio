import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  BASE_URL: z.string().url().default('http://localhost:3000'),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16),
  ADMIN_API_KEY: z.string().min(1).default('change-me'),
  TRUST_PROXY: z.string().optional(),
  CORS_ORIGINS: z.string().optional(),
  STORAGE_DRIVER: z.enum(['local', 'r2']).optional(),
  STORAGE_DIR: z.string().min(1).default('storage'),

  // Cloudflare R2 (S3 compatible)
  R2_ENDPOINT: z.string().url().optional(),
  R2_ACCESS_KEY_ID: z.string().min(1).optional(),
  R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  R2_BUCKET: z.string().min(1).optional(),
  R2_PUBLIC_BASE_URL: z.string().url().optional(),
  R2_REGION: z.string().min(1).optional(),

  // Aliases used in this repo's `.env`
  R2_ACCESS_KEY: z.string().min(1).optional(),
  R2_SECRET_KEY: z.string().min(1).optional(),
  R2_BUCKET_NAME: z.string().min(1).optional(),
  R2_CUSTOM_DOMAIN: z.string().url().optional(),

  // AI (Gemini)
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_IMAGE_MODEL: z.string().min(1).optional(),
  NODE_ENV: z.string().optional(),
});

type ParsedEnv = z.infer<typeof envSchema>;

export type Env = ParsedEnv & {
  STORAGE_DRIVER: 'local' | 'r2';
};

let cachedEnv: Env | undefined;

export function env(): Env {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment:\n${message}`);
  }
  const raw = parsed.data;

  const normalized = {
    ...raw,
    R2_ACCESS_KEY_ID: raw.R2_ACCESS_KEY_ID ?? raw.R2_ACCESS_KEY,
    R2_SECRET_ACCESS_KEY: raw.R2_SECRET_ACCESS_KEY ?? raw.R2_SECRET_KEY,
    R2_BUCKET: raw.R2_BUCKET ?? raw.R2_BUCKET_NAME,
    R2_PUBLIC_BASE_URL: raw.R2_PUBLIC_BASE_URL ?? raw.R2_CUSTOM_DOMAIN,
  };

  // Normalize common quoting mistakes (e.g. DATABASE_URL='postgresql://...')
  if (
    (normalized.DATABASE_URL.startsWith("'") && normalized.DATABASE_URL.endsWith("'")) ||
    (normalized.DATABASE_URL.startsWith('"') && normalized.DATABASE_URL.endsWith('"'))
  ) {
    normalized.DATABASE_URL = normalized.DATABASE_URL.slice(1, -1);
  }

  const hasR2Config =
    !!normalized.R2_ENDPOINT &&
    !!normalized.R2_ACCESS_KEY_ID &&
    !!normalized.R2_SECRET_ACCESS_KEY &&
    !!normalized.R2_BUCKET;

  const storageDriver = normalized.STORAGE_DRIVER ?? (hasR2Config ? 'r2' : 'local');
  if (storageDriver === 'r2' && !hasR2Config) {
    throw new Error(
      'Invalid environment:\nR2 is selected but one or more vars are missing: R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET',
    );
  }

  cachedEnv = { ...normalized, STORAGE_DRIVER: storageDriver };
  return cachedEnv;
}

export function parseCorsOrigins(e: Env) {
  const raw = e.CORS_ORIGINS?.trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseTrustProxy(e: Env) {
  const raw = e.TRUST_PROXY?.trim().toLowerCase();
  if (!raw) return e.NODE_ENV === 'production';
  return raw === '1' || raw === 'true' || raw === 'yes' || raw === 'on';
}
