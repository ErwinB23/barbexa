import fs from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
test('confirmation template preserves the secure provider URL, Spanish copy and SMTP identity without sending', () => {
  const template = fs.readFileSync(
    'supabase/templates/confirmation.html',
    'utf8',
  );
  const config = JSON.parse(
    fs.readFileSync('config/auth/confirmation-email.json', 'utf8'),
  );
  assert.match(template, /<html lang="es">/);
  assert.match(template, /Confirmar mi cuenta/);
  assert.equal(config.smtp_sender_name, 'BARBEXA');
  assert.equal(config.smtp_admin_email, 'no-reply@auth.barbexastyle.online');
  assert.equal(config.mailer_autoconfirm, false);
  assert.match(config.mailer_subjects_confirmation, /BARBEXA/);
  assert.equal(config.status, 'prepared_local_only_not_applied_to_cloud');
  const hrefs = [...template.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert(hrefs.length >= 1);
  assert(hrefs.every((h) => h === '{{ .ConfirmationURL }}'));
  assert.doesNotMatch(
    template,
    /TokenHash|access_token|refresh_token|<script|<form|https?:\/\/[^\s]*track/i,
  );
  assert.match(template, /role="presentation"/);
  assert.match(template, /mismo navegador/);
});
