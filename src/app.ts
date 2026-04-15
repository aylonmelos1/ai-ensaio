import express from 'express';
import cors from 'cors';
import { env } from './env';
import { parseCorsOrigins, parseTrustProxy } from './env';
import { requestLoggingMiddleware } from './http/request_logging';
import { notFound, errorHandler } from './http/errors';
import { mountAuthRoutes } from './http/routes/auth';
import { mountStyleRoutes } from './http/routes/styles';
import { mountOrderRoutes } from './http/routes/orders';
import { mountUploadRoutes } from './http/routes/uploads';
import { mountStorageRoutes } from './http/routes/storage';
import { mountPromptRoutes } from './http/routes/prompts';
import { storageRoot } from './storage/local';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', parseTrustProxy(env()));

  const allowedOrigins = parseCorsOrigins(env());
  if (allowedOrigins.length > 0) {
    app.use(
      cors({
        origin(origin, cb) {
          if (!origin) return cb(null, true);
          return cb(null, allowedOrigins.includes(origin));
        },
        credentials: false,
      }),
    );
  } else if (env().NODE_ENV !== 'production') {
    app.use(cors({ origin: '*', credentials: false }));
  }
  app.use(express.json({ limit: '2mb' }));
  app.use(requestLoggingMiddleware);

  app.get('/health', (_req, res) => res.json({ ok: true }));

  const api = express.Router();
  mountAuthRoutes(api);
  mountStyleRoutes(api);
  mountUploadRoutes(api);
  mountOrderRoutes(api);
  mountStorageRoutes(api);
  mountPromptRoutes(api);
  app.use('/api', api);

  if (env().STORAGE_DRIVER === 'local') {
    const root = storageRoot();
    app.use('/storage', express.static(root, { maxAge: '1h', immutable: false }));
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export function baseUrl() {
  return env().BASE_URL.replace(/\/+$/, '');
}
