import { imageCommand } from '../../../supabase/functions/_shared/image-assets/domain/types.ts';
import {
  createImageReplacement,
  type ImageClaim,
  type ImageLifecycleGateway,
  type ImageObjectGateway,
  type ImageValidationGateway,
} from '../../../supabase/functions/_shared/image-assets/application/lifecycle.ts';
function equal(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw Error('NOT_EQUAL');
}
Deno.test('image command retains a closed, identity-free read context', () => {
  equal(
    imageCommand({
      action: 'read-yape-qr',
      context: 'reservation',
      reservationId: '11111111-1111-4111-8111-111111111111',
    }),
    {
      action: 'read-yape-qr',
      context: 'reservation',
      reservationId: '11111111-1111-4111-8111-111111111111',
    },
  );
});

const id = '11111111-1111-4111-8111-111111111111';
const command = {
  action: 'save-yape-configuration',
  barbershopId: id,
  requestId: id,
  expectedRevision: '0',
  settings: { noShowToleranceMin: 10, yapeInstructions: 'synthetic' },
  qrChange: { kind: 'replace', uploadId: id },
};
function fixture(failure: string | null = null) {
  const events: string[] = [];
  let current = 'previous';
  const claim: ImageClaim = {
    uploadId: id,
    fence: id,
    source: 'server-staging',
    candidate: 'server-candidate',
    expectedBytes: 3,
    expectedMime: 'image/png',
  };
  const image = {
    bytes: new Uint8Array([4, 5]),
    width: 128,
    height: 128,
    inputSha256: 'a'.repeat(64),
    outputSha256: 'b'.repeat(64),
    inputMime: 'image/png' as const,
  };
  const step = (name: string) => {
    events.push(name);
    if (failure === name) throw Error('TEST_FAILURE');
  };
  const objects: ImageObjectGateway = {
    async readStaging(key, max) {
      equal(key, claim.source);
      equal(max, 5242880);
      step('read');
      return new Uint8Array([1, 2, 3]);
    },
    async putCandidate(key, bytes) {
      equal(key, claim.candidate);
      equal([...bytes], [4, 5]);
      step('put');
    },
    async verifyCandidate(key, hash, bytes) {
      equal([key, hash, bytes], [claim.candidate, image.outputSha256, 2]);
      step('verify');
    },
  };
  const validation: ImageValidationGateway = {
    async validate(bytes) {
      equal([...bytes], [1, 2, 3]);
      step('decode');
      return image;
    },
  };
  const lifecycle: ImageLifecycleGateway = {
    async begin(actor) {
      equal(actor, id);
      step('claim');
      return failure === 'replay'
        ? { kind: 'receipt', result: { revision: '1' } }
        : { kind: 'claim', claim };
    },
    async publish(actor, _, received, metadata) {
      equal(actor, id);
      equal(received, claim);
      equal(Object.hasOwn(metadata, 'bytes'), false);
      step('publish');
      current = 'new';
      return { revision: '1' };
    },
    async fail(actor, received) {
      equal(actor, id);
      equal(received, claim);
      step('queue');
    },
  };
  return { events, objects, validation, lifecycle, current: () => current };
}
Deno.test(
  'replacement verifies the immutable candidate before publishing and sends no bytes to persistence',
  async () => {
    const f = fixture();
    equal(await createImageReplacement(f)(id, command), { revision: '1' });
    equal(f.events, ['claim', 'read', 'decode', 'put', 'verify', 'publish']);
    equal(f.current(), 'new');
  },
);
for (const failure of ['read', 'decode', 'put', 'verify', 'publish'])
  Deno.test(
    `a ${failure} failure preserves the old QR and schedules reconciliation`,
    async () => {
      const f = fixture(failure);
      let error = '';
      try {
        await createImageReplacement(f)(id, command);
      } catch (e) {
        error = (e as Error).message;
      }
      equal(error, 'TEST_FAILURE');
      equal(f.current(), 'previous');
      equal(f.events.at(-1), 'queue');
    },
  );
Deno.test(
  'a replay returns its receipt without reading or writing Storage',
  async () => {
    const f = fixture('replay');
    equal(await createImageReplacement(f)(id, command), { revision: '1' });
    equal(f.events, ['claim']);
  },
);
Deno.test(
  'unauthenticated or non-replacement commands cannot reach a lifecycle claim',
  async () => {
    const f = fixture();
    for (const [actor, input] of [
      ['forged', command],
      [id, { ...command, qrChange: { kind: 'keep' } }],
    ]) {
      let error = '';
      try {
        await createImageReplacement(f)(actor as string, input);
      } catch (e) {
        error = (e as Error).message;
      }
      equal(error, 'INVALID_INPUT');
    }
    equal(f.events, []);
  },
);
Deno.test('foreign paths, roles and user identifiers are rejected', () => {
  for (const value of [
    {
      action: 'read-yape-qr',
      context: 'reservation',
      reservationId: '11111111-1111-4111-8111-111111111111',
      role: 'administrator',
    },
    {
      action: 'read-yape-qr',
      context: 'administration',
      barbershopId: 'invalid',
    },
    { action: 'save-yape-configuration', userId: 'forged' },
  ]) {
    let message = '';
    try {
      imageCommand(value);
    } catch (e) {
      message = (e as Error).message;
    }
    equal(message, 'INVALID_INPUT');
  }
});
Deno.test(
  'invalid declared length never reaches the decoder or changes the old image',
  async () => {
    const f = fixture();
    const begin = f.lifecycle.begin;
    f.lifecycle.begin = async (actor, cmd) => {
      const result = await begin(actor, cmd);
      return result.kind === 'claim'
        ? { kind: 'claim', claim: { ...result.claim, expectedBytes: 4 } }
        : result;
    };
    f.lifecycle.fail = async (actor, claim) => {
      equal(actor, id);
      equal(claim.expectedBytes, 4);
      f.events.push('queue');
    };
    let message = '';
    try {
      await createImageReplacement(f)(id, command);
    } catch (e) {
      message = (e as Error).message;
    }
    equal(message, 'INVALID_IMAGE');
    equal(f.current(), 'previous');
    equal(f.events, ['claim', 'read', 'queue']);
  },
);
Deno.test(
  'invalid decoder metadata is rejected before PUT, even if the validation port misbehaves',
  async () => {
    const f = fixture();
    const validate = f.validation.validate;
    f.validation.validate = async (bytes) => ({
      ...(await validate(bytes)),
      width: 4096,
      height: 4096,
    });
    let message = '';
    try {
      await createImageReplacement(f)(id, command);
    } catch (e) {
      message = (e as Error).message;
    }
    equal(message, 'INVALID_IMAGE');
    equal(f.current(), 'previous');
    equal(f.events, ['claim', 'read', 'decode', 'queue']);
  },
);
Deno.test(
  'a failed reconciliation notification never masks the original provider error',
  async () => {
    const f = fixture('put');
    f.lifecycle.fail = async () => {
      throw Error('QUEUE_NOT_REACHABLE');
    };
    let message = '';
    try {
      await createImageReplacement(f)(id, command);
    } catch (e) {
      message = (e as Error).message;
    }
    equal(message, 'TEST_FAILURE');
    equal(f.current(), 'previous');
  },
);
