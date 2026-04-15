import 'dotenv/config';
import crypto from 'crypto';
import * as cheerio from 'cheerio';
import { prisma } from '../db';
import { log } from '../logger';

type Args = {
  baseUrl: string;
  limit: number; // overall limit across pages
  category?: string;
  source: string;
  startPage: number;
  maxPages: number;
  sleepMs: number;
  userAgent: string;
};

function parseArgs(argv: string[]): Args {
  const args: Args = {
    baseUrl: 'https://nanobananaprompt.org/prompts',
    limit: 50,
    source: 'nanobananaprompt.org',
    startPage: 1,
    maxPages: 20,
    sleepMs: 250,
    userAgent: 'ai-ensaio/1.0 (prompt-importer)',
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--url') args.baseUrl = (argv[++i] ?? args.baseUrl).replace(/\/+$/, '');
    else if (a === '--limit') args.limit = Number(argv[++i] ?? args.limit);
    else if (a === '--category') args.category = argv[++i];
    else if (a === '--source') args.source = argv[++i] ?? args.source;
    else if (a === '--start-page') args.startPage = Number(argv[++i] ?? args.startPage);
    else if (a === '--max-pages') args.maxPages = Number(argv[++i] ?? args.maxPages);
    else if (a === '--sleep-ms') args.sleepMs = Number(argv[++i] ?? args.sleepMs);
    else if (a === '--user-agent') args.userAgent = argv[++i] ?? args.userAgent;
  }

  if (!Number.isFinite(args.limit) || args.limit <= 0) args.limit = 50;
  if (!Number.isFinite(args.startPage) || args.startPage <= 0) args.startPage = 1;
  if (!Number.isFinite(args.maxPages) || args.maxPages <= 0) args.maxPages = 20;
  if (!Number.isFinite(args.sleepMs) || args.sleepMs < 0) args.sleepMs = 0;
  return args;
}

function sha256(text: string) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function pageUrl(baseUrl: string, page: number) {
  if (page <= 1) return `${baseUrl}/`;
  return `${baseUrl}/page/${page}`;
}

async function fetchHtml(url: string, userAgent: string) {
  const res = await fetch(url, {
    redirect: 'follow',
    headers: {
      'user-agent': userAgent,
      accept: 'text/html,application/xhtml+xml',
    },
  });
  if (!res.ok) throw new Error(`fetch_failed ${res.status} ${res.statusText}`);
  return await res.text();
}

function discoverLastPage($: cheerio.CheerioAPI) {
  let max = 1;
  $('nav.pagination a[aria-label^="Page"]').each((_i, el) => {
    const label = String($(el).attr('aria-label') ?? '');
    const m = label.match(/Page\s+(\d+)/i);
    if (m?.[1]) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > max) max = n;
    }
  });
  return max;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  log.info({ args }, 'import start');

  const firstUrl = pageUrl(args.baseUrl, args.startPage);
  const firstHtml = await fetchHtml(firstUrl, args.userAgent);
  const $first = cheerio.load(firstHtml);
  const lastPage = discoverLastPage($first);

  const items: Array<{
    source: string;
    sourceUrl: string;
    category: string | null;
    author: string | null;
    imageUrl: string | null;
    promptText: string;
    promptHash: string;
  }> = [];

  const endPage = Math.min(lastPage, args.startPage + args.maxPages - 1);
  for (let page = args.startPage; page <= endPage; page++) {
    const url = pageUrl(args.baseUrl, page);
    const html = page === args.startPage ? firstHtml : await fetchHtml(url, args.userAgent);
    const $ = page === args.startPage ? $first : cheerio.load(html);

    const cards = $('.prompt-card').toArray();
    for (const el of cards) {
      const card = $(el);
      const category = (card.attr('data-category') ?? '').trim() || null;
      if (args.category && category !== args.category) continue;

      const promptText = card.find('p').first().text().trim();
      if (!promptText) continue;

      const author = (card.find('.author-info').attr('data-author') ?? '').trim() || null;
      const imageUrl = (card.find('img').first().attr('src') ?? '').trim() || null;
      const promptHash = sha256(promptText);

      items.push({
        source: args.source,
        sourceUrl: url,
        category,
        author,
        imageUrl,
        promptText,
        promptHash,
      });

      if (items.length >= args.limit) break;
    }

    log.info({ page, url, collected: items.length }, 'page parsed');
    if (items.length >= args.limit) break;
    if (args.sleepMs > 0 && page < endPage) await sleep(args.sleepMs);
  }

  let created = 0;
  let skipped = 0;

  for (const it of items) {
    try {
      await prisma.promptLibraryItem.create({ data: it });
      created++;
    } catch (err) {
      const e = err as { code?: string };
      if (e.code === 'P2002') skipped++;
      else throw err;
    }
  }

  log.info({ totalFound: items.length, created, skipped }, 'import done');
  await prisma.$disconnect();
}

void main().catch(async (err) => {
  log.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
