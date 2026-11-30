export interface CleanupJob {
  readonly id: string;
  readonly token: string;
  readonly bucket: string;
  readonly objectKey: string;
}
export interface ImageCleanupGateway {
  claim(): Promise<readonly CleanupJob[]>;
  complete(job: CleanupJob, success: boolean): Promise<void>;
}
export function createImageCleanup(
  jobs: ImageCleanupGateway,
  objects: { remove(bucket: string, key: string): Promise<void> },
) {
  return async (
    shouldContinue: () => boolean = () => true,
  ): Promise<{ completed: number; failed: number }> => {
    const batch = await jobs.claim();
    if (batch.length > 20) throw Error('INVALID_CLEANUP_BATCH');
    let completed = 0,
      failed = 0;
    for (const job of batch) {
      // Unprocessed leases expire and remain recoverable; never mark them deleted.
      if (!shouldContinue()) break;
      let success = false;
      try {
        await objects.remove(job.bucket, job.objectKey);
        success = true;
      } catch {
        /* record the failure without discarding the registered object key */
      }
      await jobs.complete(job, success);
      if (success) completed++;
      else failed++;
    }
    return { completed, failed };
  };
}
