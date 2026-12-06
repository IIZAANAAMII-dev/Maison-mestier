// Isolated, synthetic contact journeys. No mailto link is activated and no
// non-read request is allowed. This module never changes application sources.
const DRAFT = 'Projet de validation : préparer un stand de salon pour notre équipe.';
const TIMEOUT = 10_000;

export function contactDom({ mode = 'open', context = false } = {}) {
  const visible = element => {
    if (!element || element.hidden) return false;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || rect.bottom <= 0 || rect.right <= 0 || rect.top >= innerHeight || rect.left >= innerWidth) return false;
    for (let node = element; node instanceof Element; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (node.hidden || style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) <= 0.01) return false;
    }
    return true;
  };
  const dialog = document.querySelector('#bureau-correspondance');
  const menu = document.querySelector('#sommaire');
  const html = document.documentElement;
  const locks = ['data-scroll-locked', 'data-menu-open', 'data-brief-open', 'data-curtain', 'data-route', 'data-vt', 'data-modal']
    .filter(name => html.hasAttribute(name));
  const visibleDialogs = [...document.querySelectorAll('dialog[open]')].filter(visible).length;
  if (mode === 'closed') return !dialog?.open && !visible(dialog) && !visible(menu)
    && document.querySelectorAll('dialog[open]').length === 0 && locks.length === 0
    && !document.querySelector('main[inert], footer[inert]');
  const contextVisible = !context || [...(dialog?.querySelectorAll('h2,h3,p,span,a,button') || [])].some(element => {
    if (!/salon/iu.test(element.textContent || '') || !visible(element)) return false;
    const rect = element.getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth;
  });
  return Boolean(dialog?.open && visible(dialog) && visibleDialogs === 1 && dialog.contains(document.activeElement)
    && visible(dialog.querySelector('#brief-message')) && visible(dialog.querySelector('button.brief-close'))
    && !visible(menu) && contextVisible);
}

export function inspectPreparedMail(href, expected) {
  if (typeof href !== 'string' || !href.startsWith('mailto:')) throw new Error('La relecture ne prépare pas un lien mailto.');
  const url = new URL(href);
  if (url.pathname !== 'discutons@maisonmestier.fr') throw new Error('Destinataire de la relecture inattendu.');
  const body = url.searchParams.get('body') || '';
  for (const text of expected) if (!body.includes(text)) throw new Error(`Le message préparé ne contient pas le contenu attendu : ${text}.`);
  if (!url.searchParams.get('subject')?.trim()) throw new Error('Objet du message vide.');
  return 'Destinataire, objet, brouillon, atelier et coordonnées synthétiques présents ; lien non activé.';
}

async function ready(page, origin, path) {
  const response = await page.goto(origin + path, { waitUntil: 'load', timeout: 30_000 });
  if (response?.status() !== 200) throw new Error(`Page de départ indisponible : ${response?.status()}.`);
  await page.waitForTimeout(1800);
  const skip = page.locator('button.trait-skip');
  if (await skip.isVisible().catch(() => false)) { await skip.click(); await page.waitForTimeout(1000); }
}

async function waitState(page, mode, context = false) {
  await page.waitForFunction(contactDom, { mode, context }, { polling: 100, timeout: TIMEOUT });
}

export async function inspectContactJourneys(browser, origin, resultDir, report, takeScreenshot) {
  for (const mobile of [false, true]) {
    const name = mobile ? 'mobile 360×800' : 'bureau 1440×900';
    const slug = mobile ? 'mobile' : 'desktop';
    const context = await browser.newContext({ viewport: mobile ? { width: 360, height: 800 } : { width: 1440, height: 900 },
      deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, locale: 'fr-FR', serviceWorkers: 'block' });
    const errors = [];
    const pass = (label, detail) => report.checks.push({ name: `Contact ${name} : ${label}`, passed: true, detail });
    let page;
    try {
      await context.route('**/*', async route => {
        const request = route.request(), url = new URL(request.url());
        if ((url.origin !== origin && !['data:', 'blob:'].includes(url.protocol)) || !['GET', 'HEAD'].includes(request.method())) {
          await route.abort('blockedbyclient'); return;
        }
        await route.continue();
      });
      page = await context.newPage();
      page.setDefaultTimeout(TIMEOUT);
      page.on('pageerror', error => { if (errors.length < 8) errors.push(error.message.slice(0, 400)); });
      // On the home, « Écrire » leads to its « Votre projet » chapter (/#projet), by design: the dialog opens from La Maison.
      await ready(page, origin, '/la-maison/');
      const opener = mobile ? page.locator('#sommaire .mm-sommaire__write')
        : page.getByRole('banner').getByRole('link', { name: 'Écrire', exact: true });
      if (mobile) {
        await page.locator('button[data-menu-toggle]').click();
        await page.locator('#sommaire[data-state="open"]').waitFor({ state: 'visible' });
      }
      const startUrl = page.url();
      await opener.click();
      await waitState(page, 'open');
      if (page.url() !== startUrl) throw new Error('L’ouverture du contact change l’URL de la page.');
      await page.locator('#brief-message').click({ trial: true });
      pass('ouverture depuis La Maison', 'Un seul dialogue de contact, focus à l’intérieur ; menu retiré, page conservée.');
      const dialog = page.locator('#bureau-correspondance');
      await takeScreenshot(page, resultDir, report, `contact-${slug}-ouverture`, `Contact ${name} · ouverture depuis ${mobile ? 'le menu' : 'Écrire'}`);
      await dialog.getByRole('button', { name: 'Continuer', exact: true }).click();
      await page.waitForFunction(() => {
        const field = document.querySelector('#brief-message');
        return field?.getAttribute('aria-invalid') === 'true' && document.activeElement === field
          && Boolean(document.querySelector('#brief-message-error')?.textContent?.trim());
      }, undefined, { timeout: TIMEOUT });
      pass('projet obligatoire', 'Un projet vide reste à la première étape, avec erreur lisible et focus sur le champ.');
      await page.locator('#brief-message').fill(DRAFT);
      await page.keyboard.press('Escape');
      await waitState(page, 'closed');
      const returnSelector = mobile ? 'button[data-menu-toggle]' : '.mm-head__write';
      if (!await page.locator(returnSelector).evaluate(element => document.activeElement === element)) throw new Error('Le focus ne revient pas au déclencheur après fermeture.');
      await page.locator(returnSelector).click({ trial: true });
      pass('fermeture et retour du focus', 'Échap retire réellement le panneau, libère les verrous et rend le focus au déclencheur disponible.');

      await ready(page, origin, '/ateliers/salons/');
      const detailUrl = page.url();
      const detailOpener = page.locator('[data-brief-open][data-brief-atelier="salons"]:visible').first();
      await detailOpener.click();
      await waitState(page, 'open', true);
      if (page.url() !== detailUrl) throw new Error('L’ouverture du contact quitte ou modifie l’URL de la fiche.');
      await page.locator('#brief-message').click({ trial: true });
      if (await page.locator('#brief-message').inputValue() !== DRAFT) throw new Error('Le brouillon a été perdu après fermeture ou navigation vers la fiche.');
      pass('contexte et brouillon', 'Salons est visible dès l’ouverture depuis sa fiche ; le brouillon commencé sur La Maison est conservé.');
      await takeScreenshot(page, resultDir, report, `contact-${slug}-contexte`, `Contact ${name} · atelier sélectionné et brouillon conservé`);
      await dialog.getByRole('button', { name: 'Continuer', exact: true }).click();
      const choice = dialog.getByRole('checkbox', { name: 'Salons', exact: true });
      await choice.waitFor({ state: 'attached' });
      if (!await choice.isChecked()) throw new Error('L’atelier de la fiche n’est pas sélectionné.');
      await choice.uncheck({ force: true }); // (the 1 px box lies under its chip, which takes the pointer)
      if (await choice.isChecked()) throw new Error('Le choix d’atelier ne peut pas être modifié.');
      await choice.check({ force: true });
      pass('choix modifiable', 'L’atelier présélectionné peut être retiré puis ajouté à nouveau.');
      await dialog.getByRole('button', { name: 'Préparer le message', exact: true }).click();
      await page.locator('#brief-name').fill('Test Atelier');
      await page.locator('#brief-email').fill('adresse-invalide');
      await page.locator('#brief-name').focus();
      await page.waitForFunction(() => document.querySelector('#brief-email')?.getAttribute('aria-invalid') === 'true', undefined, { timeout: TIMEOUT });
      await page.locator('#brief-email').fill('test@example.com');
      await page.locator('#brief-name').focus();
      await page.waitForFunction(() => document.querySelector('#brief-email')?.getAttribute('aria-invalid') !== 'true', undefined, { timeout: TIMEOUT });
      pass('validation de l’adresse', 'Une adresse invalide est signalée après sortie du champ ; l’erreur disparaît après correction.');
      const href = await dialog.getByRole('link', { name: 'Ouvrir ma messagerie', exact: true }).getAttribute('href');
      pass('relecture sans envoi', inspectPreparedMail(href, [DRAFT, 'Salons', 'Test Atelier', 'test@example.com']));
      await takeScreenshot(page, resultDir, report, `contact-${slug}-relecture`, `Contact ${name} · relecture, coordonnées synthétiques, aucun envoi`);
      await page.keyboard.press('Escape');
      await waitState(page, 'closed');
      if (!await detailOpener.evaluate(element => document.activeElement === element)) throw new Error('Le focus ne revient pas au CTA de la fiche.');
      await detailOpener.click({ trial: true });
      pass('sortie finale', 'Après relecture et Échap, aucun dialogue, menu ou verrou résiduel ; le CTA récupère le focus et reste actionnable.');
    } catch (error) {
      report.checks.push({ name: `Contact ${name} : parcours`, passed: false, detail: String(error.message || error).slice(0, 2500) });
      if (page) await takeScreenshot(page, resultDir, report, `contact-${slug}-echec`, `Contact ${name} · état après échec`);
    } finally {
      report.checks.push({ name: `Contact ${name} : JavaScript`, passed: errors.length === 0, detail: errors.join(' ; ') || 'Aucune exception non gérée pendant le parcours.' });
      await context.close();
    }
  }
  report.notes.push('Contact : données fictives dans des contextes isolés ; aucun lien mailto activé, aucun message envoyé. Le clavier virtuel matériel et la délivrabilité ne sont pas testés.');
}
