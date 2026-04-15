import { GoogleGenAI } from '@google/genai';
import { env } from '../env';

export type GeminiInlineImage = {
  mimeType: string;
  bytes: Buffer;
};

let cachedAi: GoogleGenAI | undefined;

function ai() {
  if (cachedAi) return cachedAi;
  const e = env();
  if (!e.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is missing in environment');
  }
  cachedAi = new GoogleGenAI({ apiKey: e.GEMINI_API_KEY });
  return cachedAi;
}

export async function geminiGenerateImage(opts: {
  prompt: string;
  referenceImages?: Array<{ mimeType: string; bytes: Buffer }>;
  model?: string;
}) {
  const e = env();
  const model = opts.model ?? e.GEMINI_IMAGE_MODEL ?? 'gemini-3.1-flash-image-preview';

  const parts: Array<Record<string, unknown>> = [{ text: opts.prompt }];
  for (const img of opts.referenceImages ?? []) {
    parts.push({
      inlineData: {
        mimeType: img.mimeType,
        data: img.bytes.toString('base64'),
      },
    });
  }

  const response = await ai().models.generateContent({
    model,
    contents: parts,
    config: {
      responseModalities: ['TEXT', 'IMAGE'],
    },
  });

  const candidate = response.candidates?.[0];
  const outParts = candidate?.content?.parts ?? [];

  const images: GeminiInlineImage[] = [];
  const texts: string[] = [];

  for (const p of outParts) {
    const part = p as { text?: string; inlineData?: { mimeType?: string; data?: string } };
    if (part.text) texts.push(part.text);
    if (part.inlineData?.data) {
      images.push({
        mimeType: part.inlineData.mimeType ?? 'image/png',
        bytes: Buffer.from(part.inlineData.data, 'base64'),
      });
    }
  }

  return { images, text: texts.join('\n').trim(), raw: response };
}

