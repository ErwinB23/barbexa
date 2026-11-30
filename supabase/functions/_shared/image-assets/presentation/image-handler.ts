import { ImageError, imageCommand } from '../domain/types.ts';
export function createImageHandler(deps: {
  verify: (token: string) => Promise<{ readonly userId: string }>;
  execute: (actor: string, input: Record<string, unknown>) => Promise<unknown>;
  read: (
    actor: string,
    input: Record<string, unknown>,
  ) => Promise<{ state: string; bytes?: Uint8Array; revision?: string }>;
  allowedOrigins: readonly string[];
}) {
  return async (request: Request): Promise<Response> => {
    const headers = new Headers({
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Origin',
    });
    const reply = (status: number, value: unknown) =>
      new Response(status === 204 ? null : JSON.stringify(value), {
        status,
        headers,
      });
    const fail = (status: number, code: string) => {
      headers.set('Content-Type', 'application/json');
      return reply(status, { error: { code } });
    };
    const origin = request.headers.get('Origin');
    if (origin) {
      if (!deps.allowedOrigins.includes(origin)) return fail(403, 'FORBIDDEN');
      headers.set('Access-Control-Allow-Origin', origin);
      headers.set(
        'Access-Control-Allow-Headers',
        'authorization,apikey,content-type',
      );
      headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
      headers.set(
        'Access-Control-Expose-Headers',
        'X-Image-State,X-Image-Revision',
      );
    }
    if (request.method === 'OPTIONS') return reply(204, null);
    if (request.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED');
    const token = /^Bearer ([^\s]+)$/i.exec(
      request.headers.get('Authorization') ?? '',
    )?.[1];
    if (!token) return fail(401, 'UNAUTHENTICATED');
    try {
      let actor: { readonly userId: string };
      try {
        actor = await deps.verify(token);
      } catch {
        throw new ImageError('UNAUTHENTICATED');
      }
      if (!request.headers.get('Content-Type')?.startsWith('application/json'))
        return fail(415, 'INVALID_INPUT');
      const reader = request.body?.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      if (reader)
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.length;
            if (size > 16384) {
              await reader.cancel();
              return fail(413, 'PAYLOAD_TOO_LARGE');
            }
            chunks.push(value);
          }
        } finally {
          reader.releaseLock();
        }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.length;
      }
      let raw: unknown;
      try {
        raw = JSON.parse(
          new TextDecoder('utf-8', { fatal: true }).decode(bytes),
        );
      } catch {
        throw new ImageError('INVALID_INPUT');
      }
      const command = imageCommand(raw);
      if (
        command.action === 'read-yape-qr' ||
        command.action === 'read-personal-photo' ||
        command.action === 'read-professional-photo' ||
        command.action === 'read-shop-photo' ||
        command.action === 'read-shop-profile-photo' ||
        command.action === 'read-gallery-photo'
      ) {
        const result = await deps.read(actor.userId, command);
        headers.set('X-Image-State', result.state);
        if (!result.bytes) return reply(204, null);
        headers.set(
          'Content-Type',
          command.action !== 'read-yape-qr' ? 'image/webp' : 'image/png',
        );
        headers.set('X-Image-Revision', result.revision ?? '0');
        return new Response(result.bytes as Uint8Array<ArrayBuffer>, {
          status: 200,
          headers,
        });
      }
      headers.set('Content-Type', 'application/json');
      return reply(200, await deps.execute(actor.userId, command));
    } catch (error) {
      const code =
        error instanceof ImageError ? error.message : 'STORAGE_UNAVAILABLE';
      const status =
        code === 'UNAUTHENTICATED'
          ? 401
          : code === 'FORBIDDEN'
            ? 403
            : code === 'NOT_AVAILABLE'
              ? 404
              : ['INVALID_INPUT', 'INVALID_IMAGE'].includes(code)
                ? 400
                : code === 'IMAGE_TOO_LARGE'
                  ? 413
                  : code === 'UNSUPPORTED_IMAGE'
                    ? 415
                    : code === 'IMAGE_LIMITS_EXCEEDED'
                      ? 422
                      : code === 'UPLOAD_EXPIRED'
                        ? 410
                        : [
                              'REVISION_CONFLICT',
                              'GALLERY_LIMIT_REACHED',
                              'IDEMPOTENCY_CONFLICT',
                              'PAYMENT_CONTEXT_CHANGED',
                              'CONFLICT',
                            ].includes(code)
                          ? 409
                          : 503;
      return fail(status, code);
    }
  };
}
