import type { ImageGateway } from '../application/image-gateway';
import { ImageError } from '../domain/types';
export function createImageTransfer(options: {
  baseUrl: string;
  publicKey: string;
  cloudEnabled?: boolean;
  getAccessToken: () => Promise<string | null>;
  expectedScope: () => string | null;
  fetcher?: typeof fetch;
}): ImageGateway {
  const cloud = options.baseUrl === 'https://vuoncrtkkkquvddunrxx.supabase.co';
  if (
    options.publicKey.startsWith('sb_secret_') ||
    (options.baseUrl !== 'http://127.0.0.1:54421' &&
      !(
        cloud &&
        options.cloudEnabled === true &&
        /^sb_publishable_[A-Za-z0-9_-]{16,200}$/.test(options.publicKey)
      ))
  )
    throw new ImageError('INVALID_INPUT');
  const fetcher = options.fetcher ?? fetch;
  async function request(path: string, init: RequestInit) {
    const before = options.expectedScope();
    if (!before) throw new ImageError('UNAUTHENTICATED');
    const token = await options.getAccessToken();
    if (!token || before !== options.expectedScope())
      throw new ImageError('UNAUTHENTICATED');
    if (cloud) {
      try {
        const claims = JSON.parse(
          atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')),
        ) as { iss?: unknown; role?: unknown };
        if (
          claims.iss !== options.baseUrl + '/auth/v1' ||
          claims.role !== 'authenticated'
        )
          throw Error('TOKEN_TARGET');
      } catch {
        throw new ImageError('UNAUTHENTICATED');
      }
    }
    let response: Response;
    try {
      response = await fetcher(options.baseUrl + path, {
        ...init,
        headers: {
          ...init.headers,
          apikey: options.publicKey,
          Authorization: 'Bearer ' + token,
        },
        redirect: 'error',
        signal: AbortSignal.timeout(30000),
      });
    } catch {
      throw new ImageError('STORAGE_UNAVAILABLE');
    }
    if (before !== options.expectedScope())
      throw new ImageError('UNAUTHENTICATED');
    if (!response.ok) {
      let code = 'STORAGE_UNAVAILABLE';
      try {
        const data = await response.json();
        if (typeof data?.error?.code === 'string') code = data.error.code;
      } catch {
        /* safe generic provider error */
      }
      throw new ImageError(code);
    }
    return response;
  }
  return {
    identityScope: options.expectedScope,
    async control(command) {
      const scope = options.expectedScope();
      const result = await (
        await request('/functions/v1/image-command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(command),
        })
      ).json();
      if (scope !== options.expectedScope())
        throw new ImageError('UNAUTHENTICATED');
      return result;
    },
    async upload(descriptor, bytes, mime) {
      if (!descriptor || typeof descriptor !== 'object')
        throw new ImageError('INVALID_INPUT');
      const d = descriptor as Record<string, unknown>;
      if (
        d.bucket !== 'image-staging' ||
        typeof d.objectKey !== 'string' ||
        !/^[a-f0-9-]{36}\/[a-f0-9-]{36}$/i.test(d.objectKey) ||
        !['image/png', 'image/jpeg', 'image/webp'].includes(mime) ||
        bytes.length < 1 ||
        bytes.length > 5242880
      )
        throw new ImageError('INVALID_INPUT');
      await request('/storage/v1/object/image-staging/' + d.objectKey, {
        method: 'POST',
        headers: { 'Content-Type': mime, 'x-upsert': 'false' },
        body: bytes as Uint8Array<ArrayBuffer>,
      });
    },
    async read(command) {
      const scope = options.expectedScope();
      const response = await request('/functions/v1/image-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(command),
      });
      if (response.status === 204)
        return {
          state: response.headers.get('X-Image-State') ?? 'absent',
          bytes: null,
        };
      if (
        response.headers.get('Content-Type') !==
        (command.action === 'read-personal-photo' ||
        command.action === 'read-professional-photo' ||
        command.action === 'read-shop-photo' ||
        command.action === 'read-shop-profile-photo' ||
        command.action === 'read-gallery-photo'
          ? 'image/webp'
          : 'image/png')
      )
        throw new ImageError('INVALID_IMAGE');
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (scope !== options.expectedScope())
        throw new ImageError('UNAUTHENTICATED');
      if (bytes.length < 1 || bytes.length > 5242880)
        throw new ImageError('INVALID_IMAGE');
      return { state: 'ready', bytes };
    },
  };
}
