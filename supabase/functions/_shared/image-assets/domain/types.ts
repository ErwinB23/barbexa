export class ImageError extends Error {}
export type ImageMime = 'image/png' | 'image/jpeg' | 'image/webp';
export interface ValidatedImage {
  readonly bytes: Uint8Array;
  readonly width: number;
  readonly height: number;
  readonly inputSha256: string;
  readonly outputSha256: string;
  readonly inputMime: ImageMime;
}
export function imageCommand(input: unknown): Record<string, unknown> {
  const invalid = (): never => {
    throw new ImageError('INVALID_INPUT');
  };
  const object = (value: unknown): Record<string, unknown> =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : invalid();
  const closed = (value: Record<string, unknown>, keys: string[]) => {
    if (
      Object.keys(value).length !== keys.length ||
      keys.some((k) => !Object.hasOwn(value, k))
    )
      invalid();
  };
  const uuid = (value: unknown) => {
    if (
      typeof value !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value,
      )
    )
      invalid();
  };
  const settings = (value: unknown) => {
    const s = object(value);
    closed(s, ['noShowToleranceMin', 'yapeInstructions']);
    if (
      !Number.isInteger(s.noShowToleranceMin) ||
      Number(s.noShowToleranceMin) < 0 ||
      Number(s.noShowToleranceMin) > 1440 ||
      (s.yapeInstructions !== null &&
        (typeof s.yapeInstructions !== 'string' ||
          !s.yapeInstructions.trim() ||
          s.yapeInstructions.length > 2000))
    )
      invalid();
  };
  const d = object(input);
  const keys: Record<string, string[]> = {
    'list-shop-gallery': ['barbershopId', 'context'],
    'read-gallery-photo': ['barbershopId', 'context', 'imageId'],
    'prepare-gallery-upload': [
      'barbershopId',
      'requestId',
      'expectedRevision',
      'declaredFile',
    ],
    'save-gallery-photo': [
      'barbershopId',
      'requestId',
      'expectedRevision',
      'photoChange',
    ],
    'update-shop-gallery': [
      'barbershopId',
      'requestId',
      'expectedRevision',
      'change',
    ],
    'get-gallery-operation': ['barbershopId', 'requestId'],
    'get-shop-profile-configuration': ['barbershopId'],
    'read-shop-profile-photo': ['barbershopId', 'context'],
    'prepare-shop-profile-upload': [
      'barbershopId',
      'requestId',
      'expectedRevision',
      'declaredFile',
    ],
    'save-shop-profile-photo': [
      'barbershopId',
      'requestId',
      'expectedRevision',
      'photoChange',
    ],
    'get-shop-profile-operation': ['barbershopId', 'requestId'],
    'get-shop-configuration': ['barbershopId'],
    'read-shop-photo': ['barbershopId', 'context'],
    'get-shop-operation': ['barbershopId', 'requestId'],
    'prepare-shop-upload': [
      'barbershopId',
      'requestId',
      'expectedRevision',
      'declaredFile',
    ],
    'save-shop-photo': [
      'barbershopId',
      'requestId',
      'expectedRevision',
      'photoChange',
    ],
    'get-personal-configuration': [],
    'read-personal-photo': [],
    'read-professional-photo': ['barbershopId', 'barberId'],
    'get-personal-operation': ['requestId'],
    'prepare-personal-upload': [
      'requestId',
      'expectedRevision',
      'declaredFile',
    ],
    'save-personal-photo': ['requestId', 'expectedRevision', 'photoChange'],
    'get-yape-configuration': ['barbershopId'],
    'prepare-upload': [
      'barbershopId',
      'requestId',
      'expectedRevision',
      'proposedSettings',
      'declaredFile',
    ],
    'save-yape-configuration': [
      'barbershopId',
      'requestId',
      'expectedRevision',
      'settings',
      'qrChange',
    ],
    'get-upload-state': ['uploadId'],
    'get-operation-state': ['barbershopId', 'requestId'],
    'cancel-upload': ['uploadId', 'requestId'],
  };
  if (d.action === 'read-yape-qr') {
    if (
      typeof d.context !== 'string' ||
      !['administration', 'reservation'].includes(d.context)
    )
      invalid();
    const id =
      d.context === 'administration' ? 'barbershopId' : 'reservationId';
    closed(d, ['action', 'context', id]);
    uuid(d[id]);
  } else {
    const fields =
      typeof d.action === 'string' && Object.hasOwn(keys, d.action)
        ? keys[d.action]
        : invalid();
    closed(d, ['action', ...fields]);
    if (
      [
        'read-shop-photo',
        'read-shop-profile-photo',
        'list-shop-gallery',
        'read-gallery-photo',
      ].includes(String(d.action)) &&
      !['administration', 'catalog'].includes(String(d.context))
    )
      invalid();
    for (const k of [
      'barbershopId',
      'barberId',
      'uploadId',
      'requestId',
      'imageId',
    ])
      if (Object.hasOwn(d, k)) uuid(d[k]);
    if (
      Object.hasOwn(d, 'expectedRevision') &&
      (typeof d.expectedRevision !== 'string' ||
        !/^(0|[1-9][0-9]{0,17})$/.test(d.expectedRevision))
    )
      invalid();
    if (
      d.action === 'prepare-upload' ||
      d.action === 'prepare-personal-upload' ||
      d.action === 'prepare-shop-upload' ||
      d.action === 'prepare-shop-profile-upload' ||
      d.action === 'prepare-gallery-upload'
    ) {
      if (d.action === 'prepare-upload') settings(d.proposedSettings);
      const f = object(d.declaredFile);
      closed(f, ['mime', 'bytes']);
      if (
        typeof f.mime !== 'string' ||
        !['image/png', 'image/jpeg', 'image/webp'].includes(f.mime) ||
        !Number.isInteger(f.bytes) ||
        Number(f.bytes) < 1 ||
        Number(f.bytes) > 5242880
      )
        invalid();
    }
    if (
      d.action === 'save-yape-configuration' ||
      d.action === 'save-personal-photo' ||
      d.action === 'save-shop-photo' ||
      d.action === 'save-shop-profile-photo' ||
      d.action === 'save-gallery-photo'
    ) {
      if (d.action === 'save-yape-configuration') settings(d.settings);
      const change = object(
        d.action !== 'save-yape-configuration' ? d.photoChange : d.qrChange,
      );
      if (change.kind === 'keep' && d.action === 'save-yape-configuration')
        closed(change, ['kind']);
      else if (change.kind === 'replace') {
        closed(change, ['kind', 'uploadId']);
        uuid(change.uploadId);
      } else if (
        change.kind === 'remove' &&
        d.action !== 'save-gallery-photo'
      ) {
        closed(change, ['kind', 'confirmed']);
        if (change.confirmed !== true) invalid();
      } else invalid();
    }
  }
  if (d.action === 'update-shop-gallery') {
    const change = object(d.change);
    if (change.kind === 'remove') {
      closed(change, ['kind', 'imageId']);
      uuid(change.imageId);
    } else if (change.kind === 'reorder') {
      closed(change, ['kind', 'imageIds']);
      if (
        !Array.isArray(change.imageIds) ||
        change.imageIds.length > 12 ||
        new Set(change.imageIds).size !== change.imageIds.length
      )
        invalid();
      for (const value of change.imageIds as unknown[]) uuid(value);
    } else invalid();
  }
  return Object.freeze({ ...d });
}
