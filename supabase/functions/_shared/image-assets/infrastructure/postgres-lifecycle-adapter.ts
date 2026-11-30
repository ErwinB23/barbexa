import { ImageError } from '../domain/types.ts';
import type { ImageLifecycleGateway } from '../application/lifecycle.ts';
export function createImagePersistence(
  baseUrl: string,
  serviceKey: string,
  fetcher: typeof fetch = fetch,
) {
  async function rpc(
    name: string,
    body: Record<string, unknown>,
  ): Promise<unknown> {
    const headers: Record<string, string> = {
      apikey: serviceKey,
      'Content-Type': 'application/json',
    };
    if (!serviceKey.startsWith('sb_secret_'))
      headers.Authorization = 'Bearer ' + serviceKey;
    try {
      const response = await fetcher(baseUrl + '/rest/v1/rpc/' + name, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
      });
      const value: unknown = await response.json();
      if (!response.ok) {
        const message =
          value && typeof value === 'object' && 'message' in value
            ? String(value.message)
            : '';
        const allowed = [
          'INVALID_INPUT',
          'GALLERY_LIMIT_REACHED',
          'INVALID_IMAGE',
          'FORBIDDEN',
          'NOT_AVAILABLE',
          'REVISION_CONFLICT',
          'IDEMPOTENCY_CONFLICT',
          'PAYMENT_CONTEXT_CHANGED',
          'UPLOAD_EXPIRED',
          'VALIDATION_UNAVAILABLE',
          'CONFLICT',
        ];
        throw new ImageError(
          allowed.includes(message) ? message : 'STORAGE_UNAVAILABLE',
        );
      }
      return value;
    } catch (error) {
      if (error instanceof ImageError) throw error;
      throw new ImageError('STORAGE_UNAVAILABLE');
    }
  }
  const execute = (actor: string, command: Record<string, unknown>) =>
    command.action === 'read-professional-photo'
      ? rpc('read_professional_personal_photo', {
          p_actor_id: actor,
          p_barbershop_id: command.barbershopId,
          p_barber_id: command.barberId,
        })
      : [
            'get-shop-profile-configuration',
            'read-shop-profile-photo',
            'prepare-shop-profile-upload',
            'save-shop-profile-photo',
            'get-shop-profile-operation',
          ].includes(String(command.action))
        ? rpc('shop_profile_image_command', {
            p_actor_id: actor,
            p_data: command,
          })
        : [
              'list-shop-gallery',
              'read-gallery-photo',
              'prepare-gallery-upload',
              'save-gallery-photo',
              'update-shop-gallery',
              'get-gallery-operation',
            ].includes(String(command.action))
          ? rpc('gallery_command', { p_actor_id: actor, p_data: command })
          : rpc(
              [
                'get-shop-configuration',
                'read-shop-photo',
                'prepare-shop-upload',
                'save-shop-photo',
                'get-shop-operation',
              ].includes(String(command.action))
                ? 'shop_image_command'
                : 'image_command',
              { p_actor_id: actor, p_data: command },
            );
  const lifecycle: ImageLifecycleGateway = {
    async begin(actor, command) {
      const raw = await execute(actor, command);
      if (!raw || typeof raw !== 'object' || !('kind' in raw))
        throw new ImageError('STORAGE_UNAVAILABLE');
      if (raw.kind === 'receipt' && 'result' in raw)
        return { kind: 'receipt', result: raw.result };
      if (
        raw.kind !== 'claim' ||
        !('claim' in raw) ||
        !raw.claim ||
        typeof raw.claim !== 'object'
      )
        throw new ImageError('STORAGE_UNAVAILABLE');
      const c = raw.claim as Record<string, unknown>;
      for (const k of [
        'uploadId',
        'fence',
        'source',
        'candidate',
        'expectedMime',
      ])
        if (typeof c[k] !== 'string')
          throw new ImageError('STORAGE_UNAVAILABLE');
      if (!Number.isInteger(c.expectedBytes))
        throw new ImageError('STORAGE_UNAVAILABLE');
      return {
        kind: 'claim',
        claim: {
          uploadId: String(c.uploadId),
          fence: String(c.fence),
          source: String(c.source),
          candidate: String(c.candidate),
          expectedMime: String(c.expectedMime),
          expectedBytes: Number(c.expectedBytes),
        },
      };
    },
    async publish(actor, command, claim, image) {
      const raw = await rpc(
        command.action === 'save-shop-profile-photo'
          ? 'shop_profile_image_publish'
          : command.action === 'save-gallery-photo'
            ? 'gallery_publish'
            : command.action === 'save-shop-photo'
              ? 'shop_image_publish'
              : 'image_publish',
        {
          p_actor_id: actor,
          p_command: command,
          p_metadata: { ...image, fence: claim.fence },
        },
      );
      if (!raw || typeof raw !== 'object' || !('result' in raw))
        throw new ImageError('STORAGE_UNAVAILABLE');
      return raw.result;
    },
    async fail(actor, claim) {
      await rpc('image_fail', {
        p_actor_id: actor,
        p_upload_id: claim.uploadId,
        p_fence: claim.fence,
      });
    },
  };
  return {
    execute,
    lifecycle,
    cleanup: (command: Record<string, unknown>) =>
      rpc('image_cleanup', { p_data: command }),
  };
}
