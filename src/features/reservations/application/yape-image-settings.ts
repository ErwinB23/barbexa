// Composition injects an image-aware implementation; the reservation feature
// does not depend on the image feature or its provider contracts.
export interface YapeImageSettingsGateway {
  execute(input: Readonly<Record<string, unknown>>): Promise<unknown>;
}
