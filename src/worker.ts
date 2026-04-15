import 'dotenv/config';
import { prisma } from './db';
import { PLAN_CONFIG } from './domain/plans';
import { log } from './logger';
import { putResultImage } from './storage/service';
import { getObjectBytes } from './storage/read';
import { geminiGenerateImage } from './ai/gemini';

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extFromMime(mimeType: string) {
  if (mimeType === 'image/jpeg') return 'jpg';
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'png';
}

async function processOneJob() {
  const next = await prisma.generationJob.findFirst({
    where: { status: 'QUEUED' },
    orderBy: { createdAt: 'asc' },
  });
  if (!next) return false;

  const claimed = await prisma.generationJob.updateMany({
    where: { id: next.id, status: 'QUEUED' },
    data: { status: 'RUNNING', progress: 0, logs: 'claimed' },
  });
  if (claimed.count === 0) return true;

  const job = await prisma.generationJob.findUnique({ where: { id: next.id } });
  if (!job) return true;

  try {
    const order = await prisma.order.findUnique({
      where: { id: job.orderId },
      include: {
        styles: { include: { style: true } },
        uploadSession: { include: { photos: true } },
      },
    });
    if (!order) throw new Error('order_not_found');

    await prisma.order.update({ where: { id: order.id }, data: { status: 'PROCESSING' } });

    const session = order.uploadSession;
    if (!session) throw new Error('missing_upload_session');
    if (session.photoCount < 5) throw new Error('not_enough_photos');

    const cfg = PLAN_CONFIG[order.plan];
    const styles = order.styles.map((s) => s.style.slug);

    const refPhotos = session.photos.slice(0, 8);
    const referenceImages = await Promise.all(
      refPhotos.map(async (p) => ({
        mimeType: p.mimeType,
        bytes: await getObjectBytes(p.storageKey),
      })),
    );

    const createdResults: Array<{ url: string; storageKey: string; styleSlug: string; index: number }> = [];
    for (let i = 0; i < cfg.outputCount; i++) {
      const styleSlug = styles[i % styles.length] ?? 'default';

      const prompt = [
        'Use as fotos de referência para manter a identidade facial.',
        'Gere um retrato/ensaio em alta qualidade (fotorealista), com iluminação e composição profissionais.',
        `Estilo do ensaio: "${styleSlug}".`,
        'Evite distorções no rosto, dedos e olhos. Não coloque texto, marca d’água ou logos.',
      ].join('\n');

      const gen = await geminiGenerateImage({ prompt, referenceImages });
      const img = gen.images[0];
      if (!img) throw new Error('gemini_no_image_returned');

      const { storageKey, url } = await putResultImage({
        orderId: order.id,
        ext: extFromMime(img.mimeType),
        body: img.bytes,
        contentType: img.mimeType,
      });
      createdResults.push({ url, storageKey, styleSlug, index: i });

      const progress = Math.floor(((i + 1) / cfg.outputCount) * 100);
      await prisma.generationJob.update({ where: { id: job.id }, data: { progress } });
    }

    await prisma.$transaction(async (tx) => {
      await tx.resultImage.deleteMany({ where: { orderId: order.id } });
      await tx.resultImage.createMany({
        data: createdResults.map((r) => ({
          orderId: order.id,
          url: r.url,
          thumbnailUrl: r.url,
          metadata: { style: r.styleSlug, index: r.index, storageKey: r.storageKey },
        })),
      });
      await tx.generationJob.update({
        where: { id: job.id },
        data: { status: 'SUCCEEDED', progress: 100, logs: 'ok' },
      });
      await tx.order.update({ where: { id: order.id }, data: { status: 'COMPLETED' } });
    });

    log.info(`job ${job.id} done: order ${order.id}`);
    return true;
  } catch (err) {
    log.error(err);
    await prisma.$transaction(async (tx) => {
      await tx.generationJob.update({
        where: { id: job.id },
        data: { status: 'FAILED', logs: String((err as Error)?.message ?? err), progress: 0 },
      });
      await tx.order.update({ where: { id: job.orderId }, data: { status: 'FAILED' } }).catch(() => undefined);
    });
    return true;
  }
}

async function main() {
  log.info('worker started');
  while (true) {
    const didWork = await processOneJob();
    if (!didWork) await sleep(1500);
  }
}

void main();

process.on('unhandledRejection', (reason) => {
  log.fatal({ msg: 'unhandledRejection', reason });
});
process.on('uncaughtException', (err) => {
  log.fatal({ msg: 'uncaughtException', err });
});
process.on('SIGINT', () => {
  log.warn({ msg: 'worker_shutdown', signal: 'SIGINT' });
  void prisma.$disconnect().finally(() => process.exit(0));
});
process.on('SIGTERM', () => {
  log.warn({ msg: 'worker_shutdown', signal: 'SIGTERM' });
  void prisma.$disconnect().finally(() => process.exit(0));
});
