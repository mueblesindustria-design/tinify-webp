import { NextRequest } from 'next/server';
import tinify from 'tinify';

export async function POST(request: NextRequest) {
  let body: { apiKey?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const { apiKey } = body;
  if (!apiKey) {
    return Response.json({ error: 'Missing API key' }, { status: 400 });
  }

  try {
    tinify.key = apiKey;
    await tinify.validate();
    return Response.json({ compressionCount: tinify.compressionCount ?? 0 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Invalid API key';
    const status = message.includes('Unauthorized') || message.includes('credentials') ? 401 : 500;
    return Response.json({ error: message }, { status });
  }
}
