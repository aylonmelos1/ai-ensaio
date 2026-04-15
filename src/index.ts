import 'dotenv/config';
import { createServer } from 'http';
import { createApp } from './app';
import { env } from './env';
import { log } from './logger';
import { prisma } from './db';

const app = createApp();
const server = createServer(app);

server.listen(env().PORT, () => {
  log.info({ msg: 'api_listening', port: env().PORT });
});

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  log.warn({ msg: 'shutdown_start', signal });
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.$disconnect().catch(() => undefined);
  log.warn({ msg: 'shutdown_done', signal });
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  log.fatal({ msg: 'unhandledRejection', reason });
});
process.on('uncaughtException', (err) => {
  log.fatal({ msg: 'uncaughtException', err });
});
