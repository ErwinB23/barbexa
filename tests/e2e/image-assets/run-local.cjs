const assert = require('node:assert/strict');
assert.equal(
  process.argv[2],
  '--execute=local-synthetic-019',
  'EXPLICIT_LOCAL_OPERATOR_REQUIRED',
);
const fs = require('node:fs');
const path = require('node:path');
process.env.PLAYWRIGHT_BROWSERS_PATH = path.resolve(
  '.artifacts/eq09/tools/browsers',
);
const { chromium } = require(
  path.resolve('.artifacts/019-images/tools/node_modules/playwright'),
);
const out = path.resolve(
  '.artifacts/019-images/web',
  'attempt-' + require('node:crypto').randomUUID(),
);
fs.mkdirSync(out, { recursive: true });
const publicKey = require('node:util').parseEnv(
  fs.readFileSync('.env.local', 'utf8'),
).EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const recoveryMode = [
    '--lost-commit-response',
    '--missing-upload-recovery',
  ].includes(process.argv[3]);
  const recovery = {
    uploads: 0,
    saves: 0,
    statusReads: 0,
    droppedAfterCommit: false,
    skippedFirstUpload: false,
    receipt: null,
  };
  const ownFixture = JSON.parse(
    fs.readFileSync('.artifacts/019-images/integration/fixtures.private.json'),
  );
  await context.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.origin === 'http://127.0.0.1:54421') {
      if (
        recoveryMode &&
        u.pathname.startsWith('/storage/v1/object/image-staging/') &&
        route.request().method() === 'POST'
      ) {
        recovery.uploads++;
        assert.ok(
          u.pathname.includes('/' + ownFixture.shop + '/'),
          'OWN_SYNTHETIC_STORAGE_ONLY',
        );
        if (
          process.argv[3] === '--missing-upload-recovery' &&
          recovery.uploads === 1
        ) {
          recovery.skippedFirstUpload = true;
          return route.abort('failed');
        }
      }
      if (
        recoveryMode &&
        u.pathname === '/functions/v1/image-command' &&
        route.request().method() === 'POST'
      ) {
        const input = route.request().postDataJSON();
        if (['get-operation-state', 'get-upload-state'].includes(input.action))
          recovery.statusReads++;
        if (input.action === 'save-yape-configuration') {
          assert.equal(
            input.barbershopId,
            ownFixture.shop,
            'OWN_SYNTHETIC_SAVE_ONLY',
          );
          recovery.saves++;
          if (process.argv[3] === '--lost-commit-response') {
            assert.equal(recovery.saves, 1, 'NO_WRITE_RETRY_EXPECTED');
            const response = await route.fetch();
            assert.equal(response.status(), 200, 'REAL_SERVER_COMMIT_REQUIRED');
            recovery.receipt = await response.json();
            recovery.droppedAfterCommit = true;
            return route.abort('failed');
          }
        }
      }
      return route.continue();
    }
    if (
      [
        'http://localhost:8081',
        'http://127.0.0.1:8081',
        'http://localhost:8085',
        'http://127.0.0.1:8085',
      ].includes(u.origin)
    ) {
      u.host = '127.0.0.1:8085';
      return route.fulfill({ response: await context.request.fetch(u.href) });
    }
    return route.abort('blockedbyclient');
  });
  const page = await context.newPage();
  const observed = [];
  page.on('response', (r) => {
    const u = new URL(r.url());
    if (u.origin === 'http://127.0.0.1:54421')
      observed.push({
        method: r.request().method(),
        path: u.pathname,
        status: r.status(),
      });
  });
  page.on('requestfailed', (r) => {
    const u = new URL(r.url());
    observed.push({
      failed: true,
      path: u.origin + u.pathname,
      error: r.failure()?.errorText,
    });
  });
  const accessTokens = new Set();
  page.on('response', async (response) => {
    if (
      new URL(response.url()).pathname === '/auth/v1/token' &&
      response.status() === 200
    )
      try {
        const value = await response.json();
        if (typeof value.access_token === 'string')
          accessTokens.add(value.access_token);
      } catch {}
  });
  await context.grantPermissions(['local-network-access'], {
    origin: 'http://localhost:8081',
  });
  page.on('console', (message) => {
    if (message.type() === 'error')
      observed.push({ consoleError: message.text().slice(0, 500) });
  });
  try {
    await page.goto('http://localhost:8081/sign-in', {
      waitUntil: 'domcontentloaded',
      timeout: 120000,
    });
    await page
      .getByLabel('Correo electrónico', { exact: true })
      .waitFor({ timeout: 90000 });
    const account = JSON.parse(
      fs.readFileSync('.artifacts/004-client/credenciales-locales.json'),
    ).accounts.find(
      (a) =>
        a.role ===
        (process.argv[3] === '--customer-read-only'
          ? 'cliente'
          : 'administradorA'),
    );
    if (!account.email.endsWith('@example.invalid'))
      throw Error('SYNTHETIC_ONLY');
    await page
      .getByLabel('Correo electrónico', { exact: true })
      .fill(account.email);
    await page.getByLabel('Contraseña', { exact: true }).fill(account.password);
    await page
      .getByRole('button', { name: 'Iniciar sesión', exact: true })
      .click();
    await page.waitForURL(
      (url) => ['/account', '/context'].includes(url.pathname),
      { timeout: 45000 },
    );
    await page
      .getByRole('button', { name: 'Reintentar sesión', exact: true })
      .waitFor({ state: 'hidden', timeout: 1000 });
    await page.screenshot({
      path: path.join(out, 'after-login.private.png'),
      fullPage: true,
    });
    fs.writeFileSync(
      path.join(out, 'after-login.private.txt'),
      await page.locator('body').innerText(),
    );
    console.log(
      'Synthetic Web navigation observed; readiness must be checked from the snapshot: ' +
        out,
    );
    if (process.argv[3] === '--customer-read-only') {
      const fixture = JSON.parse(
        fs.readFileSync(
          '.artifacts/019-images/integration/fixtures.private.json',
        ),
      );
      assert.match(fixture.paymentBooking, /^[a-f0-9-]{36}$/i);
      await page.goto('http://localhost:8081/my-reservations', {
        waitUntil: 'domcontentloaded',
      });
      await page
        .getByText('019 QR synthetic ' + fixture.id.slice(0, 8), {
          exact: true,
        })
        .first()
        .click({ timeout: 30000 });
      await page
        .getByRole('button', { name: 'Consultar atención y pago', exact: true })
        .click({ timeout: 30000 });
      const image = page.getByAltText(
        'Código QR de Yape de la barbería de esta reserva',
        { exact: true },
      );
      await image.waitFor({ timeout: 30000 });
      assert.equal(
        await image.evaluate(
          (element) => element.complete && element.naturalWidth > 0,
        ),
        true,
      );
      await page
        .getByText('Escanea el QR con tu app de Yape.', { exact: true })
        .waitFor();
      await page.screenshot({
        path: path.join(out, 'customer-qr.private.png'),
        fullPage: true,
      });
      fs.writeFileSync(
        path.join(out, 'result.json'),
        JSON.stringify(
          {
            passed: true,
            customerQrRendered: true,
            paymentConfirmationSubmitted: false,
            cloudBlocked: true,
          },
          null,
          2,
        ),
      );
      console.log(
        '019: QR real mostrado al dueño de la reserva, sin confirmar ningún pago; ' +
          out,
      );
      return;
    }
    await page.goto('http://localhost:8081/context', {
      waitUntil: 'domcontentloaded',
    });
    const fixture = JSON.parse(
      fs.readFileSync(
        '.artifacts/019-images/integration/fixtures.private.json',
      ),
    );
    const shopName = '019 QR synthetic ' + fixture.id.slice(0, 8);
    await page
      .getByRole('button', {
        name: 'Elegir ' + shopName + ' (Administrador)',
        exact: true,
      })
      .click({ timeout: 30000 });
    await page
      .getByRole('heading', { name: shopName, exact: true })
      .waitFor({ timeout: 30000 });
    await page.goto('http://localhost:8081/payments-rules', {
      waitUntil: 'domcontentloaded',
    });
    await page
      .getByRole('heading', { name: 'Configuración de pagos', exact: true })
      .waitFor({ timeout: 30000 });
    await page
      .getByRole('button', { name: 'Editar datos', exact: true })
      .click();
    if (recoveryMode) {
      await page
        .getByLabel('Seleccionar código QR de Yape', { exact: true })
        .setInputFiles('tests/fixtures/image-assets/synthetic-qr.png');
      await page
        .getByText(
          'Archivo seleccionado. Se validará y guardará al pulsar Guardar cambios.',
          { exact: true },
        )
        .waitFor();
      const saveButton = page.getByRole('button', {
        name: 'Guardar cambios',
        exact: true,
      });
      await saveButton.click();
      if (process.argv[3] === '--missing-upload-recovery') {
        await page
          .getByText(
            'No se confirmó el QR. La imagen guardada se conserva; reintenta o consulta la configuración.',
            { exact: true },
          )
          .waitFor();
        assert.equal(recovery.uploads, 1);
        await page
          .getByRole('button', {
            name: 'Reintentar guardado pendiente',
            exact: true,
          })
          .click();
        await page
          .getByText(
            'La subida no se completó. Tu QR anterior se conserva. Pulsa Guardar cambios para iniciar una nueva subida del archivo seleccionado.',
            { exact: true },
          )
          .waitFor({ timeout: 30000 });
        assert.equal(recovery.uploads, 1, 'NO_AUTOMATIC_REUPLOAD');
        await saveButton.click();
      }
      await page
        .getByText(
          'Configuración guardada. La recepción del pago se confirma manualmente.',
          { exact: true },
        )
        .waitFor({ timeout: 40000 });
      assert.ok(recovery.statusReads >= 1);
      assert.equal(
        recovery.saves,
        process.argv[3] === '--lost-commit-response' ? 1 : 2,
      );
      assert.equal(
        recovery.uploads,
        process.argv[3] === '--lost-commit-response' ? 1 : 2,
      );
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page
        .getByRole('button', { name: 'Editar datos', exact: true })
        .click({ timeout: 30000 });
      const image = page.getByAltText(
        'Código QR de Yape seleccionado o guardado',
        { exact: true },
      );
      await image.waitFor({ timeout: 30000 });
      assert.equal(
        await image.evaluate(
          (element) => element.complete && element.naturalWidth > 0,
        ),
        true,
      );
      await page.screenshot({
        path: path.join(out, 'recovered.private.png'),
        fullPage: true,
      });
      fs.writeFileSync(
        path.join(out, 'result.json'),
        JSON.stringify(
          {
            passed: true,
            mode: process.argv[3],
            ...recovery,
            survivesReload: true,
            realAuthAndBackend: true,
            faultInjection:
              'Playwright interrupts only the transport described by mode; no simulated success',
            cloudBlocked: true,
          },
          null,
          2,
        ),
      );
      console.log(
        '019: recuperación Web comprobada con fallo de transporte controlado; ' +
          out,
      );
      return;
    }
    if (process.argv[3] === '--context-conflict-read-only') {
      await page
        .getByLabel('Nombre del Yape (titular)', { exact: true })
        .fill('019 CHANGED DRAFT ONLY');
      const rejected = page.waitForResponse(
        (r) => {
          if (
            !r.url().endsWith('/functions/v1/image-command') ||
            r.request().method() !== 'POST'
          )
            return false;
          try {
            return (
              JSON.parse(r.request().postData()).action ===
              'save-yape-configuration'
            );
          } catch {
            return false;
          }
        },
        { timeout: 30000 },
      );
      rejected.catch(() => {});
      await page
        .getByRole('button', { name: 'Guardar cambios', exact: true })
        .click();
      const response = await rejected;
      assert.equal(response.status(), 409);
      await page
        .getByText(
          'Las instrucciones cambiaron. Sustituye el QR o confirma retirarlo antes de guardar.',
          { exact: true },
        )
        .waitFor({ timeout: 5000 });
      await page
        .getByRole('group', { name: 'Confirmar retirada del QR', exact: true })
        .waitFor();
      assert.equal(
        await page
          .getByLabel('Nombre del Yape (titular)', { exact: true })
          .inputValue(),
        '019 CHANGED DRAFT ONLY',
      );
      await page
        .getByRole('button', { name: 'Conservar QR', exact: true })
        .click();
      await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
      fs.writeFileSync(
        path.join(out, 'result.json'),
        JSON.stringify(
          {
            passed: true,
            changedInstructionsRejected: 409,
            explicitChoiceOffered: true,
            draftRetained: true,
            noSuccessfulSave: true,
          },
          null,
          2,
        ),
      );
      console.log(
        '019: instrucciones incompatibles rechazadas con elección explícita y borrador conservado; ' +
          out,
      );
      return;
    }
    if (process.argv[3] === '--replacement-removal') {
      const changes = [];
      async function saveQr(expectedStatus, expectedState) {
        const response = page.waitForResponse(
          (r) => {
            if (
              !r.url().endsWith('/functions/v1/image-command') ||
              r.request().method() !== 'POST'
            )
              return false;
            try {
              return (
                JSON.parse(r.request().postData()).action ===
                'save-yape-configuration'
              );
            } catch {
              return false;
            }
          },
          { timeout: 40000 },
        );
        response.catch(() => {});
        await page
          .getByRole('button', { name: 'Guardar cambios', exact: true })
          .click();
        const r = await response;
        const body = await r.json();
        assert.equal(r.status(), expectedStatus);
        if (expectedState) assert.equal(body.qr, expectedState);
        changes.push({
          status: r.status(),
          qr: body.qr ?? null,
          revision: body.revision ?? null,
        });
        await page
          .getByRole('button', { name: 'Guardar cambios', exact: true })
          .waitFor({ state: 'visible' });
        await page.waitForFunction(() => {
          const b = [...document.querySelectorAll('button')].find((x) =>
            x.textContent.includes('Guardar cambios'),
          );
          return b && !b.disabled;
        });
        return body;
      }
      await page
        .getByLabel('Seleccionar código QR de Yape', { exact: true })
        .setInputFiles('tests/fixtures/image-assets/synthetic-qr.jpg');
      await page
        .getByText(
          'Archivo seleccionado. Se validará y guardará al pulsar Guardar cambios.',
          { exact: true },
        )
        .waitFor();
      await saveQr(200, 'ready');
      await page
        .getByRole('button', { name: 'Retirar código QR', exact: true })
        .click();
      await page
        .getByRole('button', { name: 'Retirar al guardar', exact: true })
        .click();
      await saveQr(200, 'absent');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page
        .getByRole('button', { name: 'Editar datos', exact: true })
        .click({ timeout: 30000 });
      assert.equal(
        await page
          .getByAltText('Código QR de Yape seleccionado o guardado', {
            exact: true,
          })
          .count(),
        0,
      );
      // Restore a usable QR for subsequent client checks, using the normal UI.
      await page
        .getByLabel('Seleccionar código QR de Yape', { exact: true })
        .setInputFiles('tests/fixtures/image-assets/synthetic-qr.png');
      await page
        .getByText(
          'Archivo seleccionado. Se validará y guardará al pulsar Guardar cambios.',
          { exact: true },
        )
        .waitFor();
      await saveQr(200, 'ready');
      fs.writeFileSync(
        path.join(out, 'result.json'),
        JSON.stringify(
          {
            passed: true,
            replacement: true,
            removalSurvivesReload: true,
            qrRestored: true,
            changes,
            cloudBlocked: true,
          },
          null,
          2,
        ),
      );
      console.log(
        '019 Web: sustitución JPEG, retirada persistente y restauración PNG aprobadas; ' +
          out,
      );
      return;
    }
    if (process.argv[3] === '--second-session-read-only') {
      const image = page.getByAltText(
        'Código QR de Yape seleccionado o guardado',
        { exact: true },
      );
      await image.waitFor({ timeout: 30000 });
      if (
        !(await image.evaluate(
          (element) => element.complete && element.naturalWidth > 0,
        ))
      )
        throw Error('SECOND_SESSION_QR_MISSING');
      await page
        .locator('#yape-editor')
        .screenshot({ path: path.join(out, 'persisted-card.private.png') });
      fs.writeFileSync(
        path.join(out, 'result.json'),
        JSON.stringify(
          {
            passed: true,
            qrInIndependentSession: true,
            writesRequested: false,
            cloudBlocked: true,
          },
          null,
          2,
        ),
      );
      console.log(
        '019: QR recuperado en segunda sesión independiente, sin guardado nuevo; ' +
          out,
      );
      return;
    }
    if (process.argv[3] === '--draft-retention-read-only') {
      const holder = page.getByLabel('Nombre del Yape (titular)', {
          exact: true,
        }),
        phone = page.getByLabel('Número de Yape', { exact: true });
      const savedHolder = await holder.inputValue(),
        savedPhone = await phone.inputValue();
      await holder.fill('UNSAVED DRAFT 019');
      await phone.fill('900000018');
      await page
        .getByLabel('Seleccionar código QR de Yape', { exact: true })
        .setInputFiles('tests/fixtures/image-assets/synthetic-qr.png');
      await page
        .getByText(
          'Archivo seleccionado. Se validará y guardará al pulsar Guardar cambios.',
          { exact: true },
        )
        .waitFor();
      if (
        (await holder.inputValue()) !== 'UNSAVED DRAFT 019' ||
        (await phone.inputValue()) !== '900000018'
      )
        throw Error('EDITOR_REMOUNTED');
      await page
        .getByRole('button', { name: 'Guardar cambios', exact: true })
        .waitFor();
      await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
      await page
        .getByRole('button', { name: 'Editar datos', exact: true })
        .click();
      if (
        (await holder.inputValue()) !== savedHolder ||
        (await phone.inputValue()) !== savedPhone
      )
        throw Error('CANCEL_DID_NOT_DISCARD');
      fs.writeFileSync(
        path.join(out, 'result.json'),
        JSON.stringify(
          {
            passed: true,
            draftSurvivesQrSelection: true,
            cancelDiscardsDraft: true,
            writesRequested: false,
          },
          null,
          2,
        ),
      );
      console.log(
        '019: borrador conservado al elegir QR y descartado al cancelar; ' +
          out,
      );
      return;
    }
    await page
      .getByLabel('Nombre del Yape (titular)', { exact: true })
      .fill('SYNTHETIC 019 NOT A PAYMENT');
    await page.getByLabel('Número de Yape', { exact: true }).fill('900000019');
    await page
      .getByLabel('Seleccionar código QR de Yape', { exact: true })
      .setInputFiles('tests/fixtures/image-assets/synthetic-qr.png');
    const saving = page.waitForResponse(
      (response) => {
        if (
          !response.url().endsWith('/functions/v1/image-command') ||
          response.request().method() !== 'POST'
        )
          return false;
        try {
          return (
            JSON.parse(response.request().postData()).action ===
            'save-yape-configuration'
          );
        } catch {
          return false;
        }
      },
      { timeout: 40000 },
    );
    saving.catch(() => {});
    await page
      .getByRole('button', { name: 'Guardar cambios', exact: true })
      .click();
    const result = await saving;
    const saved = await result.json();
    if (result.status() !== 200 || saved.qr !== 'ready')
      throw Error('WEB_SAVE_NOT_CONFIRMED: ' + result.status());
    await page.screenshot({
      path: path.join(out, 'saved.private.png'),
      fullPage: true,
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page
      .getByRole('button', { name: 'Editar datos', exact: true })
      .click({ timeout: 30000 });
    await page
      .getByAltText('Código QR de Yape seleccionado o guardado', {
        exact: true,
      })
      .waitFor({ timeout: 30000 });
    const image = page.getByAltText(
      'Código QR de Yape seleccionado o guardado',
      { exact: true },
    );
    if (
      !(await image.evaluate(
        (element) => element.complete && element.naturalWidth > 0,
      ))
    )
      throw Error('PERSISTED_IMAGE_NOT_LOADED');
    await page.screenshot({
      path: path.join(out, 'persisted.private.png'),
      fullPage: true,
    });
    fs.writeFileSync(
      path.join(out, 'result.json'),
      JSON.stringify(
        {
          passed: true,
          saveStatus: result.status(),
          revision: saved.revision,
          qrAfterReload: true,
          scope: 'synthetic 019 shop only',
          cloudBlocked: true,
          localNetworkPermission: 'origin localhost:8081 only',
        },
        null,
        2,
      ),
    );
    console.log('019 Web: guardar y recargar QR persistido aprobados; ' + out);
  } catch (e) {
    fs.writeFileSync(path.join(out, 'browser-error.private.txt'), e.message);
    await page.screenshot({
      path: path.join(out, 'browser-error.private.png'),
      fullPage: true,
    });
    throw Error(
      'WEB_019_INSPECTION_FAILED; private screenshot retained: ' + out,
    );
  } finally {
    for (const token of accessTokens)
      try {
        const response = await context.request.post(
          'http://127.0.0.1:54421/auth/v1/logout?scope=local',
          { headers: { apikey: publicKey, Authorization: 'Bearer ' + token } },
        );
        observed.push({ path: '/auth/v1/logout', status: response.status() });
      } catch {}
    fs.writeFileSync(
      path.join(out, 'network.private.json'),
      JSON.stringify(observed, null, 2),
    );
    await context.close();
    await browser.close();
  }
})();
