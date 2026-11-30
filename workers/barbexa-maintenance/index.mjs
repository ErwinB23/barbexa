// Server-only scheduler. No fetch handler, HTTP routes or configurable destination.
const ENDPOINT =
  'https://vuoncrtkkkquvddunrxx.supabase.co/functions/v1/image-command';
const TIMEOUT_MS = 100_000;
const MAX_RESPONSE_BYTES = 1024;

async function readResult(response) {
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw Error('MAINTENANCE_RESPONSE_INVALID');
  }
  const reader = response.body?.getReader();
  if (!reader) throw Error('MAINTENANCE_RESPONSE_INVALID');
  let text = '';
  let bytes = 0;
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_RESPONSE_BYTES)
        throw Error('MAINTENANCE_RESPONSE_INVALID');
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return JSON.parse(text);
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
}

// Dependencies are injectable only for offline unit tests, never from the event.
export async function runMaintenance(env, runtime = {}) {
  const send = runtime.fetch ?? globalThis.fetch;
  const log = runtime.log ?? ((line) => console.log(line));
  const startTimer = runtime.setTimeout ?? globalThis.setTimeout;
  const stopTimer = runtime.clearTimeout ?? globalThis.clearTimeout;
  const now = runtime.now ?? Date.now;
  const started = now();
  const controller = new AbortController();
  let timer;
  let code = 'MAINTENANCE_CONFIGURATION_INVALID';
  let httpStatus;
  let counts;
  try {
    const jwt = env?.BARBEXA_IMAGE_MAINTENANCE_JWT;
    const secret = env?.BARBEXA_IMAGE_MAINTENANCE_SECRET;
    if (
      typeof jwt !== 'string' ||
      jwt.length > 4096 ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(jwt) ||
      typeof secret !== 'string' ||
      !/^[\x21-\x7e]{32,128}$/.test(secret)
    )
      throw Error(code);
    timer = startTimer(() => controller.abort(), TIMEOUT_MS);
    code = 'MAINTENANCE_TRANSPORT_FAILED';
    const response = await send(ENDPOINT, {
      method: 'POST',
      // Cloudflare runtime supports manual; reject every non-200 below, including redirects.
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${jwt}`,
        apikey: jwt,
        'X-Image-Maintenance': 'scheduled-cleanup',
        'X-Image-Maintenance-Secret': secret,
      },
      body: '{"action":"cleanup"}',
    });
    httpStatus = response.status;
    if (httpStatus !== 200) {
      code = 'MAINTENANCE_HTTP_REJECTED';
      await response.body?.cancel();
      throw Error(code);
    }
    code = 'MAINTENANCE_RESPONSE_INVALID';
    const result = await readResult(response);
    if (
      !result ||
      !Number.isInteger(result.completed) ||
      !Number.isInteger(result.failed) ||
      result.completed < 0 ||
      result.failed < 0 ||
      result.completed + result.failed > 20
    )
      throw Error(code);
    counts = { completed: result.completed, failed: result.failed };
    if (counts.failed !== 0) {
      code = 'MAINTENANCE_CLEANUP_FAILED';
      throw Error(code);
    }
    log(
      JSON.stringify({
        event: 'maintenance_ok',
        ...counts,
        elapsed_ms: now() - started,
      }),
    );
    return counts;
  } catch {
    // Never forward response bodies, exception messages, tokens or request headers.
    if (controller.signal.aborted) code = 'MAINTENANCE_TIMEOUT';
    log(
      JSON.stringify({
        event: 'maintenance_failed',
        code,
        ...(httpStatus === undefined ? {} : { http_status: httpStatus }),
        ...counts,
        elapsed_ms: now() - started,
      }),
    );
    throw Error(code);
  } finally {
    if (timer !== undefined) stopTimer(timer);
  }
}

export default {
  async scheduled(controller, env) {
    if (controller.cron !== '*/5 * * * *')
      throw Error('MAINTENANCE_SCHEDULE_INVALID');
    await runMaintenance(env);
  },
};
