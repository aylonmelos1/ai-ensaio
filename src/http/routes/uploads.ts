import type { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../../db';
import { asyncHandler } from '../async';
import { requireAuth } from '../auth';
import { HttpError } from '../errors';
import { safeExtFromMime } from '../../storage/local';
import { putUploadPhoto } from '../../storage/service';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

const MAX_PHOTOS_PER_SESSION = 10;

export function mountUploadRoutes(router: Router) {
  router.post(
    '/upload-sessions',
    requireAuth,
    asyncHandler(async (req, res) => {
      const auth = req.auth!;
      const session = await prisma.uploadSession.create({
        data: { userId: auth.id, status: 'OPEN', photoCount: 0 },
      });
      res.status(201).json({ uploadSession: session });
    }),
  );

  router.get(
    '/upload-sessions/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const auth = req.auth!;
      const id = z.string().min(1).parse(req.params.id);
      const session = await prisma.uploadSession.findFirst({
        where: { id, userId: auth.id },
        include: { photos: { orderBy: { createdAt: 'asc' } } },
      });
      if (!session) throw new HttpError(404, 'UPLOAD_SESSION_NOT_FOUND', 'Upload session not found');
      res.json({ uploadSession: session });
    }),
  );

  router.post(
    '/upload-sessions/:id/photos',
    requireAuth,
    upload.single('photo'),
    asyncHandler(async (req, res) => {
      const auth = req.auth!;
      const uploadSessionId = z.string().min(1).parse(req.params.id);

      if (!req.file) throw new HttpError(400, 'MISSING_FILE', 'Missing file field "photo"');
      const ext = safeExtFromMime(req.file.mimetype);
      if (!ext) throw new HttpError(400, 'INVALID_FILE', 'Only jpeg/png/webp are allowed');

      const session = await prisma.uploadSession.findFirst({
        where: { id: uploadSessionId, userId: auth.id },
        select: { id: true, status: true, photoCount: true },
      });
      if (!session) throw new HttpError(404, 'UPLOAD_SESSION_NOT_FOUND', 'Upload session not found');
      if (session.status !== 'OPEN') throw new HttpError(409, 'SESSION_LOCKED', 'Upload session is locked');
      if (session.photoCount >= MAX_PHOTOS_PER_SESSION) {
        throw new HttpError(400, 'TOO_MANY_PHOTOS', `Max photos per session is ${MAX_PHOTOS_PER_SESSION}`);
      }

      const { storageKey, url } = await putUploadPhoto({
        userId: auth.id,
        uploadSessionId,
        ext,
        body: req.file.buffer,
        contentType: req.file.mimetype,
      });
      const photo = await prisma.$transaction(async (tx) => {
        const created = await tx.uploadPhoto.create({
          data: {
            uploadSessionId,
            userId: auth.id,
            originalName: req.file!.originalname,
            mimeType: req.file!.mimetype,
            sizeBytes: req.file!.size,
            storageKey,
            url,
          },
        });
        await tx.uploadSession.update({
          where: { id: uploadSessionId },
          data: { photoCount: { increment: 1 } },
        });
        return created;
      });

      res.status(201).json({ photo });
    }),
  );
}
