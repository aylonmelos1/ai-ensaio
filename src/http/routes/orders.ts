import type { Router } from 'express';
import { Plan, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db';
import { PLAN_CONFIG } from '../../domain/plans';
import { asyncHandler } from '../async';
import { requireAdminKey, requireAuth } from '../auth';
import { HttpError } from '../errors';

const createOrderSchema = z.object({
  plan: z.nativeEnum(Plan),
  styleSlugs: z.array(z.string().min(2)).min(1),
  uploadSessionId: z.string().min(1).optional(),
});

export function mountOrderRoutes(router: Router) {
  router.post(
    '/orders',
    requireAuth,
    asyncHandler(async (req, res) => {
      const auth = req.auth!;
      const body = createOrderSchema.parse(req.body);

      const cfg = PLAN_CONFIG[body.plan];
      if (body.styleSlugs.length > cfg.maxStyles) {
        throw new HttpError(400, 'TOO_MANY_STYLES', `Max styles for plan is ${cfg.maxStyles}`);
      }

      const styles = await prisma.style.findMany({
        where: { slug: { in: body.styleSlugs }, active: true },
      });
      if (styles.length !== body.styleSlugs.length) {
        throw new HttpError(400, 'INVALID_STYLE', 'One or more styles are invalid');
      }

      let uploadSessionConnect: Prisma.UploadSessionWhereUniqueInput | undefined;
      if (body.uploadSessionId) {
        const session = await prisma.uploadSession.findFirst({
          where: { id: body.uploadSessionId, userId: auth.id },
          select: { id: true },
        });
        if (!session) throw new HttpError(404, 'UPLOAD_SESSION_NOT_FOUND', 'Upload session not found');
        uploadSessionConnect = { id: session.id };
      }

      const order = await prisma.order.create({
        data: {
          user: { connect: { id: auth.id } },
          plan: body.plan,
          amountCents: cfg.amountCents,
          currency: cfg.currency,
          status: 'AWAITING_PAYMENT',
          uploadSession: uploadSessionConnect ? { connect: uploadSessionConnect } : undefined,
          styles: {
            create: styles.map((style) => ({ styleId: style.id })),
          },
        },
        include: {
          styles: { include: { style: true } },
        },
      });

      res.status(201).json({ order });
    }),
  );

  router.get(
    '/orders',
    requireAuth,
    asyncHandler(async (req, res) => {
      const auth = req.auth!;
      const orders = await prisma.order.findMany({
        where: { userId: auth.id },
        orderBy: { createdAt: 'desc' },
        include: {
          styles: { include: { style: true } },
          results: true,
        },
      });
      res.json({ orders });
    }),
  );

  router.get(
    '/orders/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const auth = req.auth!;
      const id = z.string().min(1).parse(req.params.id);
      const order = await prisma.order.findFirst({
        where: { id, userId: auth.id },
        include: {
          styles: { include: { style: true } },
          results: true,
          jobs: { orderBy: { createdAt: 'desc' } },
        },
      });
      if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Order not found');
      res.json({ order });
    }),
  );

  router.post(
    '/admin/orders/:id/mark-paid',
    requireAdminKey,
    asyncHandler(async (req, res) => {
      const id = z.string().min(1).parse(req.params.id);
      const order = await prisma.order.findUnique({ where: { id } });
      if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Order not found');

      if (order.status === 'PAID' || order.status === 'PROCESSING' || order.status === 'COMPLETED' || order.status === 'DELIVERED') {
        return res.json({ order });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const payment = await tx.paymentAttempt.upsert({
          where: { orderId: id },
          update: { status: 'CONFIRMED', provider: 'manual', rawJson: { markedAt: new Date().toISOString() } },
          create: {
            orderId: id,
            provider: 'manual',
            status: 'CONFIRMED',
            rawJson: { markedAt: new Date().toISOString() },
          },
        });
        const orderUpdated = await tx.order.update({
          where: { id },
          data: { status: 'PAID' },
        });
        if (order.uploadSessionId) {
          await tx.uploadSession.update({
            where: { id: order.uploadSessionId },
            data: { status: 'LOCKED' },
          });
        }
        await tx.generationJob.create({ data: { orderId: id, status: 'QUEUED' } });
        return { orderUpdated, payment };
      });

      res.json({ order: updated.orderUpdated });
    }),
  );
}
