import { NextRequest } from 'next/server';
import tinify from 'tinify';

export async function POST(request: NextRequest) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: 'Invalid form data' }, { status: 400 });
  }

  const file = formData.get('file') as File | null;
  const apiKey = formData.get('apiKey') as string | null;

  if (!file || !apiKey) {
    return Response.json({ error: 'Missing file or API key' }, { status: 400 });
  }

  if (!file.type.startsWith('image/')) {
    return Response.json({ error: 'File must be an image' }, { status: 400 });
  }

  try {
    tinify.key = apiKey;

    const arrayBuffer = await file.arrayBuffer();
    const inputBuffer = Buffer.from(arrayBuffer);
    const originalSize = inputBuffer.length;

    const converted = tinify.fromBuffer(inputBuffer).convert({ type: 'image/webp' });
    const outputBuffer = await converted.toBuffer();

    const compressedSize = outputBuffer.length;
    const savings = Math.round((1 - compressedSize / originalSize) * 100);
    const base64 = Buffer.from(outputBuffer).toString('base64');
    const outputFilename = file.name.replace(/\.[^.]+$/, '') + '.webp';

    return Response.json({
      filename: outputFilename,
      originalFilename: file.name,
      originalSize,
      compressedSize,
      savings,
      webpData: `data:image/webp;base64,${base64}`,
      compressionCount: tinify.compressionCount,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Compression failed';
    const status = message.includes('Unauthorized') || message.includes('credentials') ? 401 : 500;
    return Response.json({ error: message }, { status });
  }
}
