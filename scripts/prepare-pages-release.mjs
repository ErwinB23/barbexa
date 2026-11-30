// Static release only. No database, DNS, account secret or deployment operation.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
const production = path.resolve('config/production');
const privateToken =
  /sbp_[A-Za-z0-9]{20,}|sb_secret_[A-Za-z0-9_-]{20,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/;

export function preparePagesRelease(output, sha) {
  if (!/^[a-f0-9]{40}$/.test(sha ?? ''))
    throw Error('PUBLIC_RELEASE_SHA_INVALID');
  const walk = (directory) =>
    fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      if (entry.isSymbolicLink())
        throw Error('PUBLIC_RELEASE_SYMLINK_FORBIDDEN');
      const file = path.join(directory, entry.name);
      return entry.isDirectory() ? walk(file) : [file];
    });
  const assets = [];
  for (const file of walk(output)) {
    const relative = path.relative(output, file).split(path.sep).join('/');
    const expoPublicAsset =
      relative.startsWith('assets/node_modules/') &&
      /[a-f0-9]{32}(?:@\d+x)?\.(?:png|jpg|jpeg|gif|webp|svg|woff2?|ttf|otf)$/.test(
        relative,
      );
    if (
      /(^|\/)(?:\.env[^/]*|\.dev\.vars[^/]*|_worker\.js|functions|\.git|\.wrangler)(\/|$)|\.(?:map|clixml|sql|ps1|pem|dump|backup)$|(^|\/)(?:session|credentials?|tokens?)\.json$/.test(
        relative,
      ) ||
      (/(^|\/)node_modules\//.test(relative) && !expoPublicAsset) ||
      relative === '404.html'
    )
      throw Error(`PUBLIC_RELEASE_FORBIDDEN_FILE: ${relative}`);
    const bytes = fs.readFileSync(file);
    if (privateToken.test(bytes.toString('utf8')))
      throw Error(`PUBLIC_RELEASE_SECRET_DETECTED: ${relative}`);
    if (relative.startsWith('_expo/static/')) {
      if (
        !/[a-f0-9]{16,}\.(?:js|css|woff2?|ttf|png|jpg|webp|svg)$/.test(relative)
      )
        throw Error('PUBLIC_RELEASE_UNVERSIONED_IMMUTABLE_ASSET');
      assets.push({
        path: '/' + relative,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      });
    }
  }
  const index = path.join(output, 'index.html');
  const html = fs.readFileSync(index, 'utf8');
  if (!html.includes('</head>')) throw Error('PUBLIC_RELEASE_HTML_INVALID');
  fs.writeFileSync(
    index,
    html.replace(
      '</head>',
      `<meta name="barbexa-release" content="${sha}"></head>`,
    ),
  );
  fs.copyFileSync(
    path.join(production, 'pages-headers'),
    path.join(output, '_headers'),
  );
  fs.copyFileSync(
    path.join(production, 'pages-redirects'),
    path.join(output, '_redirects'),
  );
  const manifest = {
    sha,
    origin: 'https://barbexastyle.online',
    backend: 'https://vuoncrtkkkquvddunrxx.supabase.co',
    builtAt: new Date().toISOString(),
    immutableAssets: assets.length,
    assets,
  };
  fs.writeFileSync(
    path.join(output, 'build-info.json'),
    JSON.stringify(manifest, null, 2) + '\n',
  );
  return manifest;
}
