// Operational client only; business cleanup is authorized and fenced by Edge/SQL.
import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
const args = process.argv.slice(2);
if (args.length !== 1 || !['--once', '--watch'].includes(args[0]))
  throw Error('Uso: node scripts/image-cleanup-local.mjs --once | --watch');
const base = 'http://127.0.0.1:54421';
const file = path.resolve('.artifacts/019-images/runtime/runtime.env.private');
const env = parseEnv(fs.readFileSync(file, 'utf8'));
if (env.SUPABASE_URL !== 'http://kong:8000' || !env.SUPABASE_SERVICE_ROLE_KEY)
  throw Error('Credencial operativa local no disponible.');
let stopping = false;
process.on('SIGINT', () => {
  stopping = true;
});
process.on('SIGTERM', () => {
  stopping = true;
});
do {
  const response = await fetch(base + '/functions/v1/image-command', {
    method: 'POST',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
      'X-Image-Maintenance': 'local-cleanup',
    },
    body: JSON.stringify({ action: 'cleanup' }),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok)
    throw Error(
      'No se confirmó el mantenimiento local: HTTP ' + response.status,
    );
  const result = await response.json();
  console.log(
    `Limpieza local: ${result.completed} objetos procesados; ${result.failed} fallos conservados para reintento.`,
  );
  if (args[0] === '--once' || stopping) break;
  // A timer never blocks Node's event loop or the terminal's cancellation handler.
  for (let seconds = 0; seconds < 300 && !stopping; seconds++)
    await delay(1000);
} while (!stopping);
