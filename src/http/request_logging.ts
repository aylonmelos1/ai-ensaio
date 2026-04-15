import crypto from 'node:crypto';
import type { RequestHandler } from 'express';
import { log, runWithRequestId } from '../logger';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

function makeRequestId() {
  return crypto.randomBytes(8).toString('hex');
}

export const requestLoggingMiddleware: RequestHandler = (req, res, next) => {
  const headerId = req.header('x-request-id')?.trim();
  const requestId = headerId && headerId.length <= 128 ? headerId : makeRequestId();

  req.requestId = requestId;
  res.setHeader('x-request-id', requestId);

  const start = process.hrtime.bigint();

  runWithRequestId(requestId, () => {
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      log.info({
        msg: 'http_request',
        requestId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Math.round(ms),
      });
    });

    next();
  });
};

