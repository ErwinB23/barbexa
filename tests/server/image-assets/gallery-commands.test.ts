import { imageCommand } from '../../../supabase/functions/_shared/image-assets/domain/types.ts';
const id = '11111111-1111-4111-8111-111111111111';
Deno.test('gallery commands close identity, context and order', () => {
  for (const command of [
    { action: 'list-shop-gallery', barbershopId: id, context: 'catalog' },
    {
      action: 'read-gallery-photo',
      barbershopId: id,
      context: 'catalog',
      imageId: id,
    },
    {
      action: 'update-shop-gallery',
      barbershopId: id,
      requestId: id,
      expectedRevision: '0',
      change: { kind: 'reorder', imageIds: [id] },
    },
  ])
    imageCommand(command);
  for (const command of [
    { action: 'list-shop-gallery', barbershopId: id, context: 'anything' },
    {
      action: 'update-shop-gallery',
      barbershopId: id,
      requestId: id,
      expectedRevision: '0',
      change: { kind: 'replace-all', imageIds: [id] },
    },
    {
      action: 'read-gallery-photo',
      barbershopId: id,
      context: 'catalog',
      imageId: id,
      userId: id,
    },
    {
      action: 'update-shop-gallery',
      barbershopId: id,
      requestId: id,
      expectedRevision: '0',
      change: { kind: 'reorder', imageIds: [id, id] },
    },
    {
      action: 'update-shop-gallery',
      barbershopId: id,
      requestId: id,
      expectedRevision: '0',
      change: { kind: 'remove', imageId: id, ownerId: id },
    },
  ]) {
    let denied = false;
    try {
      imageCommand(command);
    } catch {
      denied = true;
    }
    if (!denied) throw Error('UNSAFE_GALLERY_COMMAND');
  }
});
