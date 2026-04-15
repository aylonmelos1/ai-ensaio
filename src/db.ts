import { PrismaClient } from '@prisma/client';
import { env } from './env';

declare global {
  var __prisma: PrismaClient | undefined;
}

export const prisma: PrismaClient =
  globalThis.__prisma ??
  new PrismaClient({
    datasources: { db: { url: env().DATABASE_URL } },
  });

if (process.env.NODE_ENV !== 'production') globalThis.__prisma = prisma;
