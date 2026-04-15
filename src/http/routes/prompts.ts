import type { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db';
import { asyncHandler } from '../async';
import { requireAdminKey } from '../auth';

export function mountPromptRoutes(router: Router) {
  router.get(
    '/admin/prompts',
    requireAdminKey,
    asyncHandler(async (req, res) => {
      const q = z
        .object({
          category: z.string().min(1).optional(),
          source: z.string().min(1).optional(),
          limit: z.coerce.number().int().min(1).max(200).optional(),
          cursor: z.string().min(1).optional(),
        })
        .parse(req.query);

      const take = q.limit ?? 50;
      const where = {
        category: q.category,
        source: q.source,
      } as const;

      const items = await prisma.promptLibraryItem.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        take,
        ...(q.cursor ? { skip: 1, cursor: { id: q.cursor } } : {}),
      });

      const nextCursor = items.length === take ? items[items.length - 1]!.id : null;
      res.json({ prompts: items, nextCursor });
    }),
  );
}

