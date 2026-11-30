export interface ImageGateway {
  control(command: Readonly<Record<string, unknown>>): Promise<unknown>;
  upload(descriptor: unknown, bytes: Uint8Array, mime: string): Promise<void>;
  read(
    command: Readonly<Record<string, unknown>>,
  ): Promise<{ state: string; bytes: Uint8Array | null }>;
  identityScope(): string | null;
}
