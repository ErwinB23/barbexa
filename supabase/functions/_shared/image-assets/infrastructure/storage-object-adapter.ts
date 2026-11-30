import { ImageError } from '../domain/types.ts';
import type { ImageObjectGateway } from '../application/lifecycle.ts';
export function createImageObjects(
  baseUrl: string,
  serviceKey: string,
  fetcher: typeof fetch = fetch,
) {
  const keyPattern = /^[a-f0-9-]{36}\/[a-f0-9-]{36}(?:\.(?:png|webp))?$/i;
  function url(bucket: string, key: string) {
    if (
      !['image-staging', 'image-assets'].includes(bucket) ||
      !keyPattern.test(key)
    )
      throw new ImageError('INVALID_INPUT');
    return baseUrl + '/storage/v1/object/' + bucket + '/' + key;
  }
  const headers: Record<string, string> = { apikey: serviceKey };
  if (!serviceKey.startsWith('sb_secret_'))
    headers.Authorization = 'Bearer ' + serviceKey;
  async function request(target: string, init: RequestInit) {
    try {
      return await fetcher(target, {
        ...init,
        headers: { ...headers, ...init.headers },
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new ImageError('STORAGE_UNAVAILABLE');
    }
  }
  async function read(bucket: string, key: string, max: number) {
    const response = await request(url(bucket, key), { method: 'GET' });
    if (!response.ok || !response.body)
      throw new ImageError('STORAGE_UNAVAILABLE');
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.length;
        if (size > max) {
          await reader.cancel();
          throw new ImageError('IMAGE_TOO_LARGE');
        }
        chunks.push(part.value);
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
    return bytes;
  }
  const sha = async (bytes: Uint8Array) =>
    Array.from(
      new Uint8Array(
        await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>),
      ),
      (v) => v.toString(16).padStart(2, '0'),
    ).join('');
  const objects: ImageObjectGateway = {
    readStaging: (key, max) => read('image-staging', key, max),
    async putCandidate(key, bytes) {
      const response = await request(url('image-assets', key), {
        method: 'POST',
        headers: {
          'Content-Type': key.endsWith('.webp') ? 'image/webp' : 'image/png',
          'x-upsert': 'false',
        },
        body: bytes as Uint8Array<ArrayBuffer>,
      });
      if (!response.ok) throw new ImageError('STORAGE_UNAVAILABLE');
    },
    async verifyCandidate(key, expected, bytes) {
      const actual = await read('image-assets', key, 5242880);
      if (actual.length !== bytes || (await sha(actual)) !== expected)
        throw new ImageError('STORAGE_UNAVAILABLE');
    },
  };
  return {
    objects,
    read,
    async remove(bucket: string, key: string) {
      const response = await request(url(bucket, key), { method: 'DELETE' });
      if (response.ok || response.status === 404) return;
      if (response.status === 400) {
        let value: unknown;
        try {
          value = await response.json();
        } catch {
          throw new ImageError('STORAGE_UNAVAILABLE');
        }
        if (
          value &&
          typeof value === 'object' &&
          'statusCode' in value &&
          String(value.statusCode) === '404' &&
          'error' in value &&
          value.error === 'not_found' &&
          'code' in value &&
          value.code === 'NoSuchKey'
        )
          return;
      }
      throw new ImageError('STORAGE_UNAVAILABLE');
    },
  };
}
