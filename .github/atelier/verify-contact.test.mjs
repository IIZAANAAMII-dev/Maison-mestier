import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { contactDom, inspectPreparedMail } from './verify-contact.mjs';

test('prepared mail retains the expected recipient and Unicode draft without activating any link', () => {
  const draft = 'Création d’un stand à Marseille\r\nStands de salon';
  const href = 'mailto:discutons@maisonmestier.fr?subject=Projet&body=' + encodeURIComponent(draft);
  assert.match(inspectPreparedMail(href, ['Création d’un stand', 'Stands de salon']), /non activé/);
  assert.throws(() => inspectPreparedMail(href.replace('discutons@maisonmestier.fr', 'other@example.com'), []), /Destinataire/);
  assert.throws(() => inspectPreparedMail(href, ['message perdu']), /ne contient pas/);
  assert.throws(() => inspectPreparedMail('https://example.com', []), /mailto/);
});

test('contact readiness rejects hidden context, retained locks and a menu left on screen', async t => {
  let chromium;
  try {
    const module = process.env.ATELIER_PLAYWRIGHT_MODULE;
    ({ chromium } = await import(module ? pathToFileURL(module).href : 'playwright'));
  } catch (error) {
    if (process.env.ATELIER_PLAYWRIGHT_MODULE || error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    t.skip('Playwright absent ; utiliser ATELIER_PLAYWRIGHT_MODULE pour les fixtures UI.'); return;
  }
  const browser = await chromium.launch({ headless: true,
    ...(process.env.ATELIER_BROWSER_EXECUTABLE ? { executablePath: process.env.ATELIER_BROWSER_EXECUTABLE } : {}),
    args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent('<main>Page</main><div id="sommaire" hidden>Menu</div><dialog id="bureau-correspondance"><div id="context"><p>Stands de salon</p></div><textarea id="brief-message"></textarea><button class="brief-close">Fermer</button></dialog>');
  await page.evaluate(() => { const d = document.querySelector('dialog'); d.showModal(); d.querySelector('button').focus(); });
  assert.equal(await page.evaluate(contactDom, { context: true }), true);
  await page.evaluate(() => { document.querySelector('dialog').style.transform = 'translateX(5000px)'; });
  assert.equal(await page.evaluate(contactDom, {}), false);
  await page.evaluate(() => { document.querySelector('dialog').style.transform = ''; document.querySelector('dialog').style.display = 'none'; });
  assert.equal(await page.evaluate(contactDom, { mode: 'closed' }), false);
  await page.evaluate(() => { document.querySelector('dialog').style.display = ''; });
  await page.evaluate(() => { document.querySelector('#context').style.opacity = '0'; });
  assert.equal(await page.evaluate(contactDom, { context: true }), false);
  await page.evaluate(() => { document.querySelector('#context').style.opacity = '1'; document.querySelector('#sommaire').hidden = false; });
  assert.equal(await page.evaluate(contactDom, {}), false);
  await page.evaluate(() => { document.querySelector('#sommaire').hidden = true; document.querySelector('dialog').close(); });
  assert.equal(await page.evaluate(contactDom, { mode: 'closed' }), true);
  for (const name of ['data-route', 'data-vt', 'data-modal', 'data-scroll-locked']) {
    await page.evaluate(name => document.documentElement.setAttribute(name, ''), name);
    assert.equal(await page.evaluate(contactDom, { mode: 'closed' }), false, name);
    await page.evaluate(name => document.documentElement.removeAttribute(name), name);
  }
});
