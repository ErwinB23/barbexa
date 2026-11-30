interface MaintenanceOptions {
  readonly cloud: boolean;
  readonly serviceToken?: string;
  readonly secret?: string;
  readonly run: () => Promise<{ completed: number; failed: number }>;
}
async function sameSecret(
  expected: string,
  supplied: string,
): Promise<boolean> {
  const encoder = new TextEncoder();
  const message = encoder.encode('barbexa-image-maintenance-v1');
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(expected),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const candidate = await crypto.subtle.importKey(
    'raw',
    encoder.encode(supplied),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return crypto.subtle.verify(
    'HMAC',
    key,
    await crypto.subtle.sign('HMAC', candidate, message),
    message,
  );
}
export function createImageMaintenanceHandler(options: MaintenanceOptions) {
  const reply = (status: number, value: unknown) =>
    new Response(JSON.stringify(value), {
      status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  return async (request: Request) => {
    const kind = options.cloud ? 'scheduled-cleanup' : 'local-cleanup';
    if (
      request.method !== 'POST' ||
      request.headers.has('Origin') ||
      request.headers.get('X-Image-Maintenance') !== kind
    )
      return reply(403, { error: { code: 'FORBIDDEN' } });
    if (
      !options.serviceToken ||
      (options.cloud &&
        (!options.secret ||
          options.secret.length < 32 ||
          options.secret.length > 128))
    )
      return reply(503, { error: { code: 'MAINTENANCE_NOT_CONFIGURED' } });
    const token = /^Bearer ([^\s]{1,16384})$/i.exec(
      request.headers.get('Authorization') ?? '',
    )?.[1];
    const secret = request.headers.get('X-Image-Maintenance-Secret') ?? '';
    if (
      !token ||
      !(await sameSecret(options.serviceToken, token)) ||
      (options.cloud &&
        (!secret ||
          secret.length > 128 ||
          !(await sameSecret(options.secret!, secret))))
    )
      return reply(403, { error: { code: 'FORBIDDEN' } });
    const reader = request.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      if (reader)
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > 128) {
            await reader.cancel();
            return reply(413, { error: { code: 'PAYLOAD_TOO_LARGE' } });
          }
          chunks.push(value);
        }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
      const input: unknown = JSON.parse(new TextDecoder().decode(bytes));
      if (
        !input ||
        typeof input !== 'object' ||
        Object.keys(input).length !== 1 ||
        !('action' in input) ||
        input.action !== 'cleanup'
      )
        return reply(400, { error: { code: 'INVALID_INPUT' } });
    } catch {
      return reply(400, { error: { code: 'INVALID_INPUT' } });
    } finally {
      reader?.releaseLock();
    }
    try {
      return reply(200, await options.run());
    } catch {
      return reply(503, { error: { code: 'STORAGE_UNAVAILABLE' } });
    }
  };
}
