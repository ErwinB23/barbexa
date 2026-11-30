import {
  ImageError,
  imageCommand,
  type ValidatedImage,
} from '../domain/types.ts';
export interface ImageClaim {
  readonly uploadId: string;
  readonly fence: string;
  readonly source: string;
  readonly candidate: string;
  readonly expectedBytes: number;
  readonly expectedMime: string;
}
export interface ImageObjectGateway {
  readStaging(key: string, maxBytes: number): Promise<Uint8Array>;
  putCandidate(key: string, bytes: Uint8Array): Promise<void>;
  verifyCandidate(key: string, sha256: string, bytes: number): Promise<void>;
}
export interface ImageValidationGateway {
  validate(bytes: Uint8Array): Promise<ValidatedImage>;
}
export interface ImageLifecycleGateway {
  begin(
    actor: string,
    command: Record<string, unknown>,
  ): Promise<
    | { readonly kind: 'receipt'; readonly result: unknown }
    | { readonly kind: 'claim'; readonly claim: ImageClaim }
  >;
  publish(
    actor: string,
    command: Record<string, unknown>,
    claim: ImageClaim,
    image: Omit<ValidatedImage, 'bytes'> & { readonly byteLength: number },
  ): Promise<unknown>;
  fail(actor: string, claim: ImageClaim): Promise<void>;
}
export function createImageReplacement(ports: {
  objects: ImageObjectGateway;
  validation: ImageValidationGateway;
  lifecycle: ImageLifecycleGateway;
}) {
  return async (actor: string, raw: unknown): Promise<unknown> => {
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        actor,
      )
    )
      throw new ImageError('INVALID_INPUT');
    const command = imageCommand(raw);
    const personal = command.action === 'save-personal-photo';
    const profile = command.action === 'save-shop-profile-photo';
    const shop = command.action === 'save-shop-photo';
    const gallery = command.action === 'save-gallery-photo';
    const change = (
      personal || shop || gallery || profile
        ? command.photoChange
        : command.qrChange
    ) as Record<string, unknown> | undefined;
    if (
      (!personal &&
        !shop &&
        !gallery &&
        !profile &&
        command.action !== 'save-yape-configuration') ||
      change?.kind !== 'replace'
    )
      throw new ImageError('INVALID_INPUT');
    // begin authorizes current membership, checks replay/CAS, acquires the
    // decoder lease and records the unique candidate key before any object PUT.
    const begun = await ports.lifecycle.begin(actor, command);
    if (begun.kind === 'receipt') return begun.result;
    const claim = begun.claim;
    try {
      const input = await ports.objects.readStaging(claim.source, 5242880);
      if (
        input.length !== claim.expectedBytes ||
        input.length < 1 ||
        input.length > 5242880
      )
        throw new ImageError('INVALID_IMAGE');
      const image = await ports.validation.validate(input);
      if (
        image.inputMime !== claim.expectedMime ||
        image.bytes.length < 1 ||
        image.bytes.length >
          (shop || gallery || profile
            ? 1048576
            : personal
              ? 524288
              : 5242880) ||
        !Number.isInteger(image.width) ||
        !Number.isInteger(image.height) ||
        image.width < (personal || shop || gallery || profile ? 1 : 128) ||
        image.height < (personal || shop || gallery || profile ? 1 : 128) ||
        image.width >
          (profile ? 512 : shop || gallery ? 1280 : personal ? 512 : 4096) ||
        image.height >
          (profile
            ? 512
            : gallery
              ? 1280
              : shop
                ? 720
                : personal
                  ? 512
                  : 4096) ||
        (profile && image.width !== image.height) ||
        (shop && image.width * 9 !== image.height * 16) ||
        image.width * image.height > 4194304 ||
        !/^[a-f0-9]{64}$/.test(image.inputSha256) ||
        !/^[a-f0-9]{64}$/.test(image.outputSha256)
      )
        throw new ImageError('INVALID_IMAGE');
      await ports.objects.putCandidate(claim.candidate, image.bytes);
      await ports.objects.verifyCandidate(
        claim.candidate,
        image.outputSha256,
        image.bytes.length,
      );
      const { bytes: _bytes, ...metadata } = image;
      return await ports.lifecycle.publish(actor, command, claim, {
        ...metadata,
        byteLength: image.bytes.length,
      });
    } catch (error) {
      // The claim already registered a durable cleanup job. Never compensate by
      // deleting an object here: a lost commit response may mean it is current.
      try {
        await ports.lifecycle.fail(actor, claim);
      } catch {
        /* durable lease/queue reconciles independently */
      }
      throw error;
    }
  };
}
