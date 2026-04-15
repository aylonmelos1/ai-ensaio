import type { Router } from 'express';
import { z } from 'zod';
import { env } from '../../env';
import { asyncHandler } from '../async';
import { HttpError } from '../errors';
import { r2SignedGetUrl } from '../../storage/r2';

export function mountStorageRoutes(router: Router) {
  router.get(
    '/storage/object',
    asyncHandler(async (req, res) => {
      const key = z.string().min(1).parse(req.query.key);
      const e = env();
      if (e.STORAGE_DRIVER !== 'r2') throw new HttpError(400, 'STORAGE_NOT_R2', 'Storage driver is not r2');

      const signed = await r2SignedGetUrl(key, 60 * 5);
      res.redirect(302, signed);
    }),
  );
}

