import { imageCommand } from '../../../supabase/functions/_shared/image-assets/domain/types.ts';
const id = '11111111-1111-4111-8111-111111111111';
const settings = {
  noShowToleranceMin: 10,
  yapeInstructions: 'synthetic instructions',
};
const good = [
  { action: 'get-yape-configuration', barbershopId: id },
  { action: 'get-upload-state', uploadId: id },
  { action: 'get-operation-state', barbershopId: id, requestId: id },
  { action: 'cancel-upload', uploadId: id, requestId: id },
  { action: 'read-yape-qr', context: 'administration', barbershopId: id },
  {
    action: 'prepare-upload',
    barbershopId: id,
    requestId: id,
    expectedRevision: '0',
    proposedSettings: settings,
    declaredFile: { mime: 'image/png', bytes: 1 },
  },
  ...[
    { kind: 'keep' },
    { kind: 'remove', confirmed: true },
    { kind: 'replace', uploadId: id },
  ].map((qrChange) => ({
    action: 'save-yape-configuration',
    barbershopId: id,
    requestId: id,
    expectedRevision: '0',
    settings,
    qrChange,
  })),
];
for (const [index, command] of good.entries())
  Deno.test(
    `closed image command ${index} retains its semantic payload`,
    () => {
      if (JSON.stringify(imageCommand(command)) !== JSON.stringify(command))
        throw Error('COMMAND_CHANGED');
    },
  );
const prepare = good[5],
  save = good[6];
const invalid: unknown[] = [
  null,
  [],
  1,
  {},
  { action: 'toString' },
  { ...good[4], context: 'forged' },
  { ...prepare, expectedRevision: '-1' },
  { ...prepare, expectedRevision: 0 },
  { ...prepare, proposedSettings: { ...settings, role: 'admin' } },
  { ...prepare, proposedSettings: { ...settings, noShowToleranceMin: -1 } },
  { ...prepare, proposedSettings: { ...settings, noShowToleranceMin: 1441 } },
  { ...prepare, proposedSettings: { ...settings, noShowToleranceMin: 1.5 } },
  { ...prepare, proposedSettings: { ...settings, yapeInstructions: '' } },
  { ...prepare, declaredFile: { mime: 'image/svg+xml', bytes: 1 } },
  { ...prepare, declaredFile: { mime: 'image/png', bytes: 0 } },
  { ...prepare, declaredFile: { mime: 'image/png', bytes: 5242881 } },
  { ...save, qrChange: { kind: 'remove', confirmed: false } },
  { ...save, qrChange: { kind: 'replace', uploadId: 'invalid' } },
  { ...save, qrChange: { kind: 'unknown' } },
  { ...save, qrChange: { kind: 'keep', objectKey: 'forged' } },
];
invalid.push({
  ...prepare,
  declaredFile: { mime: { toString: () => 'image/png' }, bytes: 1 },
});
for (const [index, command] of invalid.entries())
  Deno.test(`invalid image command ${index} fails before persistence`, () => {
    let code = '';
    try {
      imageCommand(command);
    } catch (e) {
      code = (e as Error).message;
    }
    if (code !== 'INVALID_INPUT') throw Error('NOT_REJECTED');
  });
