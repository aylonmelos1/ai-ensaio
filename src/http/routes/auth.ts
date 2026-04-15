import type { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../db';
import { asyncHandler } from '../async';
import { HttpError } from '../errors';
import { requireAuth, signToken } from '../auth';

export function mountAuthRoutes(router: Router) {
  router.post(
    '/auth/register',
    asyncHandler(async (req, res) => {
      const body = z
        .object({
          email: z.string().email(),
          password: z.string().min(8),
          name: z.string().min(1).optional(),
        })
        .parse(req.body);

      const existing = await prisma.user.findUnique({ where: { email: body.email } });
      if (existing) throw new HttpError(409, 'EMAIL_TAKEN', 'Email already registered');

      const passwordHash = await bcrypt.hash(body.password, 12);
      const user = await prisma.user.create({
        data: { email: body.email, passwordHash, name: body.name },
        select: { id: true, email: true, name: true, role: true, createdAt: true },
      });

      const token = signToken({ id: user.id, email: user.email, role: user.role });
      res.status(201).json({ token, user });
    }),
  );

  router.post(
    '/auth/login',
    asyncHandler(async (req, res) => {
      const body = z
        .object({
          email: z.string().email(),
          password: z.string().min(1),
        })
        .parse(req.body);

      const user = await prisma.user.findUnique({ where: { email: body.email } });
      if (!user?.passwordHash) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid credentials');

      const ok = await bcrypt.compare(body.password, user.passwordHash);
      if (!ok) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid credentials');

      const token = signToken({ id: user.id, email: user.email, role: user.role });
      res.json({
        token,
        user: { id: user.id, email: user.email, name: user.name, role: user.role, createdAt: user.createdAt },
      });
    }),
  );

  router.get(
    '/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const auth = req.auth!;
      const user = await prisma.user.findUnique({
        where: { id: auth.id },
        select: { id: true, email: true, name: true, role: true, createdAt: true },
      });
      if (!user) throw new HttpError(401, 'UNAUTHENTICATED', 'Unknown user');
      res.json({ user });
    }),
  );
}

