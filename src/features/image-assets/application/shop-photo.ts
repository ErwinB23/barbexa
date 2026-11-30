import type { ImageGateway } from './image-gateway';
import { createPersonalPhoto } from './personal-photo';

// Reuse the receipt/recovery coordinator. Only the closed command vocabulary and
// ownership context differ; bytes, uploads and session guards stay unchanged.
export function createShopPhoto(
  gateway: ImageGateway,
  shopId: string,
  id: () => string,
  purpose: 'cover' | 'profile' = 'cover',
) {
  const resource = purpose === 'profile' ? 'shop-profile' : 'shop';
  const actions: Record<string, string> = {
    'get-personal-configuration': `get-${resource}-configuration`,
    'prepare-personal-upload': `prepare-${resource}-upload`,
    'save-personal-photo': `save-${resource}-photo`,
    'get-personal-operation': `get-${resource}-operation`,
  };
  return createPersonalPhoto(
    {
      identityScope: () => gateway.identityScope(),
      read: gateway.read.bind(gateway),
      upload: (descriptor, bytes, mime) =>
        gateway.upload(descriptor, bytes, mime),
      control: (command) => {
        const action = actions[String(command.action)];
        return gateway.control(
          action ? { ...command, action, barbershopId: shopId } : command,
        );
      },
    },
    id,
  );
}
