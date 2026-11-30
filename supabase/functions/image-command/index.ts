import { createFoundationActorVerifier } from '../_shared/tenant-foundation/composition.ts';
import { createImageService } from '../_shared/image-assets/composition.ts';
Deno.serve(createImageService(createFoundationActorVerifier()));
