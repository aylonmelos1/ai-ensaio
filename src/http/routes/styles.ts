import type { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db';
import { asyncHandler } from '../async';
import { requireAdminKey } from '../auth';

export function mountStyleRoutes(router: Router) {
  router.get(
    '/styles',
    asyncHandler(async (_req, res) => {
      const styles = await prisma.style.findMany({
        where: { active: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      });
      res.json({ styles });
    }),
  );

  router.post(
    '/admin/styles',
    requireAdminKey,
    asyncHandler(async (req, res) => {
      const body = z
        .object({
          slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
          name: z.string().min(1),
          description: z.string().min(1).optional(),
          coverUrl: z.string().url().optional(),
          active: z.boolean().optional(),
          sortOrder: z.number().int().optional(),
        })
        .parse(req.body);

      const style = await prisma.style.create({
        data: {
          slug: body.slug,
          name: body.name,
          description: body.description,
          coverUrl: body.coverUrl,
          active: body.active ?? true,
          sortOrder: body.sortOrder ?? 0,
        },
      });
      res.status(201).json({ style });
    }),
  );
}

