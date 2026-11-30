import {
  imageRuntimeConfiguration,
  imageMaintenanceToken,
} from './infrastructure/runtime-configuration.ts';
import { createImageMaintenanceHandler } from './presentation/maintenance-handler.ts';
import { createImageReplacement } from './application/lifecycle.ts';
import { ImageError } from './domain/types.ts';
import { createImagePersistence } from './infrastructure/postgres-lifecycle-adapter.ts';
import { createImageObjects } from './infrastructure/storage-object-adapter.ts';
import {
  createImageValidator,
  createPersonalImageValidator,
  createShopImageValidator,
  createShopProfileImageValidator,
  createGalleryImageValidator,
} from './infrastructure/image-validation-adapter.ts';
import { createImageHandler } from './presentation/image-handler.ts';
import {
  createImageCleanup,
  type CleanupJob,
} from './application/image-cleanup.ts';
export function createImageService(
  verify: (token: string) => Promise<{ readonly userId: string }>,
) {
  const config = imageRuntimeConfiguration((name) => Deno.env.get(name));
  if (!config)
    return async () =>
      new Response(JSON.stringify({ error: { code: 'NOT_AVAILABLE' } }), {
        status: 404,
        headers: { 'Cache-Control': 'no-store' },
      });
  const base = config.baseUrl;
  const key =
    Deno.env.get('BARBERIA_SERVICE_SECRET_KEY') ??
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!key) throw Error('SERVER_CONFIGURATION_MISSING');
  const persistence = createImagePersistence(base, key),
    storage = createImageObjects(base, key);
  const replace = createImageReplacement({
    objects: storage.objects,
    validation: createImageValidator(),
    lifecycle: persistence.lifecycle,
  });
  const handler = createImageHandler({
    verify,
    allowedOrigins: (Deno.env.get('BARBERIA_ALLOWED_ORIGINS') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    async execute(actor, command) {
      if (
        command.action === 'save-personal-photo' ||
        command.action === 'save-shop-profile-photo' ||
        command.action === 'save-shop-photo' ||
        command.action === 'save-gallery-photo'
      ) {
        if ((command.photoChange as { kind: string }).kind === 'replace')
          return createImageReplacement({
            objects: storage.objects,
            validation:
              command.action === 'save-shop-profile-photo'
                ? createShopProfileImageValidator()
                : command.action === 'save-gallery-photo'
                  ? createGalleryImageValidator()
                  : command.action === 'save-shop-photo'
                    ? createShopImageValidator()
                    : createPersonalImageValidator(),
            lifecycle: persistence.lifecycle,
          })(actor, command);
        const raw = await persistence.execute(actor, command);
        if (!raw || typeof raw !== 'object' || !('result' in raw))
          throw new ImageError('STORAGE_UNAVAILABLE');
        return raw.result;
      }
      if (command.action === 'update-shop-gallery') {
        const result = await persistence.execute(actor, command);
        if (!result || typeof result !== 'object' || !('result' in result))
          throw new ImageError('STORAGE_UNAVAILABLE');
        return result.result;
      }
      if (command.action === 'save-yape-configuration') {
        if ((command.qrChange as { kind: string }).kind === 'replace')
          return replace(actor, command);
        const result = await persistence.execute(actor, command);
        if (!result || typeof result !== 'object' || !('result' in result))
          throw new ImageError('STORAGE_UNAVAILABLE');
        return result.result;
      }
      return persistence.execute(actor, command);
    },
    async read(actor, command) {
      const raw = await persistence.execute(actor, command);
      if (!raw || typeof raw !== 'object' || !('state' in raw))
        throw new ImageError('STORAGE_UNAVAILABLE');
      if (raw.state !== 'ready') return { state: String(raw.state) };
      const result = raw as {
        state: string;
        objectKey: string;
        sha256: string;
        bytes: number;
        revision: string;
      };
      await storage.objects.verifyCandidate(
        result.objectKey,
        result.sha256,
        result.bytes,
      );
      return {
        state: 'ready',
        bytes: await storage.read('image-assets', result.objectKey, 5242880),
        revision: result.revision,
      };
    },
  });
  const cleanup = createImageCleanup(
    {
      async claim() {
        const value = await persistence.cleanup({ action: 'claim' });
        if (!Array.isArray(value) || value.length > 20)
          throw new ImageError('STORAGE_UNAVAILABLE');
        for (const j of value)
          if (
            !j ||
            typeof j !== 'object' ||
            ['id', 'token', 'bucket', 'objectKey'].some(
              (k) => typeof j[k] !== 'string',
            )
          )
            throw new ImageError('STORAGE_UNAVAILABLE');
        return value as CleanupJob[];
      },
      async complete(job, success) {
        await persistence.cleanup({
          action: 'complete',
          id: job.id,
          token: job.token,
          success,
        });
      },
    },
    storage,
  );
  const maintenance = createImageMaintenanceHandler({
    cloud: config.cloud,
    serviceToken: imageMaintenanceToken(
      (name) => Deno.env.get(name),
      config.cloud,
    ),
    secret: Deno.env.get('BARBEXA_IMAGE_MAINTENANCE_SECRET'),
    run: () => {
      const started = performance.now();
      return cleanup(() => performance.now() - started < 45000);
    },
  });
  return (request: Request) =>
    request.headers.has('X-Image-Maintenance')
      ? maintenance(request)
      : handler(request);
}
