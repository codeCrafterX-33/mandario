export class RequestValidationError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    throw new RequestValidationError('Cross-site requests are not allowed.', 403);
  }
  // Non-browser clients may omit Origin; browser JSON mutations send it.
  const allowedOrigins = new Set([new URL(request.url).origin]);
  const publicUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (publicUrl) {
    // Use server configuration, not caller-controlled forwarded headers, when
    // the hosting proxy exposes an internal URL to the route handler.
    allowedOrigins.add(new URL(publicUrl).origin);
  }
  if (origin && !allowedOrigins.has(origin)) {
    throw new RequestValidationError('Cross-site requests are not allowed.', 403);
  }
}

export async function readBoundedJson(request: Request, maxBytes = 65_536): Promise<unknown> {
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) throw new RequestValidationError('Request is too large.', 413);
  if (!request.body) throw new RequestValidationError('Invalid JSON payload.', 400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new RequestValidationError('Request is too large.', 413);
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder().decode(bytes)); }
  catch { throw new RequestValidationError('Invalid JSON payload.', 400); }
}
