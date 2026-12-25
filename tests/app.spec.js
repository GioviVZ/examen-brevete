// @ts-check
const { test, expect } = require('@playwright/test');

// La primera vez las licencias están a la vista; después, plegadas dentro del carné.
async function chooseLicense(page, key) {
  const summary = page.locator('.license-picker summary');
  if (await summary.count()) await summary.click();
  await page.click(`[data-action="set-category"][data-arg="${key}"]`);
}

test.describe('Brevete Perú - Examen de Reglas', () => {

  test('la página de inicio carga sin errores de consola y muestra los 4 accesos', async ({ page }) => {
    const consoleErrors = [];
    page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
    page.on('pageerror', err => consoleErrors.push(err.message));

    await page.goto('/index.html');
    await expect(page.locator('.hero h1')).toHaveText(/Simulacro del examen de conocimientos/);
    await expect(page.locator('.hero')).toContainText('35/40');
    await expect(page.locator('.action-card')).toHaveCount(4);
    await expect(page.locator('.action-card', { hasText: 'Estudiar' })).toBeVisible();
    await expect(page.locator('.action-card', { hasText: 'Simulacro de examen' })).toBeVisible();
    await expect(page.locator('.action-card', { hasText: 'Refuerzo de fallos' })).toBeVisible();
    await expect(page.locator('.action-card', { hasText: 'Estadísticas' })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.examenbrevetesperu.com/');
    // stats start at 0 (índice 0 es la racha de días, índice 1 la precisión)
    await expect(page.locator('.hero-stat .big').nth(1)).toHaveText('0%');

    expect(consoleErrors, `Errores de consola: ${consoleErrors.join(' | ')}`).toEqual([]);
  });

  test('SEO identifica el sitio, la app educativa y la referencia oficial del MTC', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/index.html');

    await expect(page).toHaveTitle('Simulacro Examen de Conocimientos MTC 2027: A1, A2, A3 y Moto');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /examen de conocimientos del MTC/);
    for (const code of ['A1', 'A2A', 'A2B', 'A3A', 'A3B', 'A3C', 'B2A', 'B2B', 'B2C'])
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', new RegExp(`\\b${code}\\b`));
    await expect(page.locator('meta[name="googlebot"]')).toHaveAttribute('content', /max-image-preview:large/);

    const officialLink = page.locator('.official-link');
    await expect(officialLink).toBeVisible();
    await expect(officialLink).toHaveAttribute('href', 'https://sierdgtt.mtc.gob.pe/');
    const officialLinkBox = await officialLink.boundingBox();
    expect(officialLinkBox).not.toBeNull();
    expect(officialLinkBox.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);

    const structuredData = await page.locator('script[type="application/ld+json"]').allTextContents();
    const entities = structuredData.map(text => JSON.parse(text));
    expect(entities.some(entity => entity['@type'] === 'WebSite' && entity.name === 'Brevete Perú')).toBe(true);
    expect(entities.some(entity => entity['@type'] === 'WebApplication'
      && entity.applicationCategory === 'EducationalApplication'
      && entity.isBasedOn?.url === 'https://sierdgtt.mtc.gob.pe/')).toBe(true);
  });

  test('la donación permanente explica el destino y tiene un objetivo táctil accesible', async ({ page }) => {
    await page.goto('/index.html');

    const link = page.locator('.footer-support-link');
    await expect(link).toBeVisible();
    await expect(link).toContainText('Donar a Brevete Perú');
    await expect(link).toContainText('Mercado Pago');
    await expect(link).toHaveAttribute('href', 'https://link.mercadopago.com.pe/paraelchaufa');
    await expect(link).toHaveAttribute('target', '_blank');

    const box = await link.boundingBox();
    expect(box).not.toBeNull();
    expect(box.height).toBeGreaterThanOrEqual(44);

    await link.focus();
    await expect(link).toBeFocused();
    const outline = await link.evaluate(el => getComputedStyle(el).outlineStyle);
    expect(outline).not.toBe('none');
  });

  test('el pedido contextual de apoyo es claro, opcional y usable en móvil', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/index.html');
    await page.click('[data-nav="study-setup"]');
    await page.click('.chip-group[data-group="count"] .chip[data-val="10"]');
    await page.click('[data-action="start-study"]');

    for (let i = 0; i < 10; i++) {
      const correctIndex = await page.evaluate(() => {
        const banks = [
          QUESTIONS,
          ESPECIFICAS_2A,
          ESPECIFICAS_2B,
          ESPECIFICAS_3A,
          ESPECIFICAS_3B,
          ESPECIFICAS_3C,
        ].flat();
        const text = document.querySelector('.q-text').textContent.trim();
        return banks.find(q => q.q === text).a;
      });
      await page.locator('.opt-btn').nth(correctIndex).click();
      await page.click('[data-action="next-question"]');
    }

    const banner = page.locator('#supportBanner');
    const donate = banner.locator('.support-cta');
    const later = banner.locator('.support-later');
    await expect(banner).toBeVisible();
    await expect(banner.locator('h3')).toHaveText('¿Te ayudó esta práctica?');
    await expect(banner).toContainText('La contribución es opcional');
    await expect(donate).toContainText('Donar con Mercado Pago');
    await expect(donate).toHaveAttribute('target', '_blank');

    for (const control of [donate, later]) {
      const controlBox = await control.boundingBox();
      expect(controlBox).not.toBeNull();
      expect(controlBox.height).toBeGreaterThanOrEqual(44);
    }
    const hasHorizontalOverflow = await banner.evaluate(el => el.scrollWidth > el.clientWidth);
    expect(hasHorizontalOverflow).toBe(false);

    await later.click();
    await expect(banner).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem('brevete_support_dismissed'))).toBe('1');
  });

  test('modo estudio: responde correcto e incorrecto y muestra retroalimentación', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('[data-nav="study-setup"]');
    await expect(page.locator('h2')).toHaveText('Modo estudio');

    // 5 preguntas, sin tiempo (default)
    await page.click('.chip-group[data-group="count"] .chip[data-val="10"]');
    await page.click('[data-action="start-study"]');

    await expect(page.locator('.q-card')).toBeVisible();

    for (let i = 0; i < 10; i++) {
      await expect(page.locator('.progress-label')).toContainText(`${i + 1}/10`);
      const options = page.locator('.opt-btn');
      await expect(options).toHaveCount(4);

      // click first option
      await options.nth(0).click();

      // feedback must appear (either ok or bad) with exactly one correct highlighted
      await expect(page.locator('.feedback')).toBeVisible();
      await expect(page.locator('.opt-btn.correct')).toHaveCount(1);
      const wrongCount = await page.locator('.opt-btn.wrong').count();
      expect(wrongCount).toBeLessThanOrEqual(1);

      // options should no longer be clickable to change answer (disabled) except in exam mode
      await expect(options.nth(1)).toBeDisabled();

      const nextBtn = page.locator('[data-action="next-question"]');
      await expect(nextBtn).toBeVisible();
      await nextBtn.click();
    }

    // after last question -> session summary
    await expect(page.locator('.results-card h2')).toHaveText('Ronda completada');
    await expect(page.locator('.score-circle span')).toHaveText(/\d+\/10/);
  });

  test('el ícono de señal (imagen real o SVG de respaldo) se renderiza cuando la pregunta tiene una señal asociada', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('[data-nav="study-setup"]');
    await page.click('.chip-group[data-group="filter"] .chip[data-val="senales"]');
    await page.click('.chip-group[data-group="count"] .chip[data-val="10"]');
    await page.click('[data-action="start-study"]');

    // En modo "solo señales" cada pregunta debe traer un sign-box con una imagen real
    // (assets/signs|diagrams/*.png) o, si no existe imagen fuente (ej. R-6), un <svg> de respaldo.
    const media = page.locator('.sign-box img.sign-img, .sign-box svg');
    await expect(media).toBeVisible();
  });

  test('las imágenes de señales extraídas del balotario cargan correctamente (sin 404)', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('[data-nav="study-setup"]');
    await page.click('.chip-group[data-group="filter"] .chip[data-val="senales"]');
    await page.click('.chip-group[data-group="count"] .chip[data-val="40"]');
    await page.click('[data-action="start-study"]');

    const failedImgSrcs = [];
    for (let i = 0; i < 40; i++) {
      const img = page.locator('.sign-box img.sign-img');
      if (await img.count()) {
        // espera a que termine de cargar (o falle) antes de leer naturalWidth
        const { src, ok } = await img.evaluate(el => new Promise(resolve => {
          const finish = () => resolve({ src: el.src, ok: el.naturalWidth > 0 });
          if (el.complete) return finish();
          el.addEventListener('load', finish, { once: true });
          el.addEventListener('error', finish, { once: true });
        }));
        if (!ok) failedImgSrcs.push(src);
      }
      await page.locator('.opt-btn').first().click();
      if (i < 39) await page.click('[data-action="next-question"]');
    }
    expect(failedImgSrcs, `Imágenes que no cargaron: ${failedImgSrcs.join(', ')}`).toEqual([]);
  });

  test('simulacro de examen: 40 preguntas, navegador funcional, resultados con aprobado/no aprobado', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('[data-nav="exam-setup"]');
    await expect(page.locator('h2')).toHaveText('Simulacro de examen');
    await page.click('[data-action="start-exam"]');

    // 40 casillas del navegador
    await expect(page.locator('.navdot')).toHaveCount(40);
    await expect(page.locator('.progress-label')).toContainText('0/40 respondidas');

    // responder las 40 preguntas seleccionando la opción A cada vez, usando "Siguiente"
    for (let i = 0; i < 40; i++) {
      await page.locator('.opt-btn').nth(0).click();
      if (i < 39) {
        await page.click('[data-action="next-question-exam"]');
      }
    }
    await expect(page.locator('.progress-label')).toContainText('40/40 respondidas');

    // finalizar examen -> modal de confirmación propio (no confirm() nativo)
    await page.click('[data-action="finish-exam-confirm"]');
    await expect(page.locator('.modal-box')).toBeVisible();
    await page.click('.modal-box [data-modal="ok"]');

    // pantalla de resultados
    await expect(page.locator('.pass-banner')).toBeVisible();
    const banner = await page.locator('.pass-banner').textContent();
    expect(banner).toMatch(/APROBADO|NO APROBADO/);
    await expect(page.locator('.score-circle span')).toHaveText(/\d+\/40/);
    await expect(page.locator('.review-row')).toHaveCount(40);
  });

  test('refuerzo de fallos: aparecen preguntas pendientes tras fallar un examen', async ({ page }) => {
    await page.goto('/index.html');

    // fuerza que TODAS las respuestas del examen sean incorrectas para generar fallos:
    // seleccionamos siempre la última opción (d) que rara vez es la correcta, y confirmamos vía DOM cuál falló.
    await page.click('[data-nav="exam-setup"]');
    await page.click('[data-action="start-exam"]');
    for (let i = 0; i < 40; i++) {
      await page.locator('.opt-btn').nth(3).click();
      if (i < 39) await page.click('[data-action="next-question-exam"]');
    }
    await page.click('[data-action="finish-exam-confirm"]');
    await page.click('.modal-box [data-modal="ok"]');
    await expect(page.locator('.pass-banner')).toBeVisible();

    // ir a refuerzo: debe haber preguntas pendientes / con fallos
    await page.click('[data-nav="reinforce-setup"]');
    await expect(page.locator('h2')).toHaveText('Refuerzo de fallos');
    const dueBig = await page.locator('.hero-stat .big').first().textContent();
    expect(Number(dueBig)).toBeGreaterThan(0);

    await page.click('.chip-group[data-group="count"] .chip[data-val="10"]');
    await page.click('[data-action="start-reinforce"]');
    await expect(page.locator('.q-card')).toBeVisible();
    await expect(page.locator('.progress-label')).toContainText('Refuerzo · 1/10');
  });

  test('temporizador por pregunta: al agotarse el tiempo revela la respuesta automáticamente', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('[data-nav="study-setup"]');
    await page.click('.chip-group[data-group="count"] .chip[data-val="10"]');
    await page.click('.chip-group[data-group="timer"] .chip[data-val="20"]');
    await page.click('[data-action="start-study"]');

    await expect(page.locator('#qRing')).toBeVisible();
    // esperar a que el tiempo se agote (20s + margen)
    await expect(page.locator('.feedback')).toBeVisible({ timeout: 25000 });
    const text = await page.locator('.feedback').textContent();
    expect(text).toMatch(/Correcto|Incorrecto|Sin respuesta/);
  });

  test('estadísticas reflejan el progreso y persisten tras recargar la página', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('[data-nav="study-setup"]');
    await page.click('.chip-group[data-group="count"] .chip[data-val="10"]');
    await page.click('[data-action="start-study"]');
    for (let i = 0; i < 10; i++) {
      await page.locator('.opt-btn').nth(0).click();
      await page.click('[data-action="next-question"]');
    }

    await page.click('[data-nav="stats"]');
    await expect(page.locator('h2')).toHaveText('Estadísticas');
    const attempted = await page.locator('.hero-stat .big').nth(0).textContent();
    expect(attempted).toMatch(/^\d+\/200$/);
    expect(attempted.startsWith('0/')).toBeFalsy();

    // recargar y verificar persistencia via localStorage
    await page.reload();
    await page.click('[data-nav="stats"]');
    const attemptedAfterReload = await page.locator('.hero-stat .big').nth(0).textContent();
    expect(attemptedAfterReload).toEqual(attempted);
  });

  test('racha de días seguidos se activa al practicar y persiste tras recargar', async ({ page }) => {
    await page.goto('/index.html');
    await expect(page.locator('.hero-stat .big').first()).toHaveText('0');

    await page.click('[data-nav="study-setup"]');
    await page.click('[data-action="start-study"]');
    await page.locator('.opt-btn').first().click();

    await page.click('[data-nav="home"]');
    await expect(page.locator('.hero-stat .big').first()).toHaveText('1');

    await page.reload();
    await expect(page.locator('.hero-stat .big').first()).toHaveText('1');
  });

  test('el buscador de estadísticas encuentra preguntas y permite practicarlas', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('[data-nav="stats"]');

    await page.fill('#searchQ', 'ceda el paso');
    const results = page.locator('.search-results .mf-row');
    await expect(results.first()).toBeVisible();
    const count = await results.count();
    expect(count).toBeGreaterThan(0);

    await page.click('[data-action="search-practice"]');
    await expect(page.locator('.q-card')).toBeVisible();
    await expect(page.locator('.progress-label')).toContainText(`1/${count}`);

    // sin coincidencias
    await page.click('[data-nav="stats"]');
    await page.fill('#searchQ', 'zzzznoexiste');
    await expect(page.locator('.search-results .empty-note')).toBeVisible();
  });

  test('la app es instalable (manifest + ícono) y registra el service worker', async ({ page }) => {
    await page.goto('/index.html');

    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(manifestHref).toBe('manifest.webmanifest');
    const manifestRes = await page.request.get('/manifest.webmanifest');
    expect(manifestRes.ok()).toBeTruthy();
    const manifest = await manifestRes.json();
    expect(manifest.name).toContain('Brevete');
    expect(manifest.icons.length).toBeGreaterThan(0);
    for (const icon of manifest.icons) {
      const res = await page.request.get(`/${icon.src}`);
      expect(res.ok()).toBeTruthy();
    }

    const swRegistered = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      try { return !!(await navigator.serviceWorker.ready); } catch (e) { return false; }
    });
    expect(swRegistered).toBeTruthy();
  });

  test('la app sigue funcionando sin conexión tras la primera carga', async ({ page, context }) => {
    await page.goto('/index.html');
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.waitForTimeout(1000); // deja tiempo a que el SW termine de cachear el app shell

    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.hero h1')).toBeVisible();
    await expect(page.locator('.action-card')).toHaveCount(4);
    await context.setOffline(false);
  });

  test('reiniciar progreso limpia las estadísticas mediante el modal propio', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('[data-nav="study-setup"]');
    await page.click('.chip-group[data-group="count"] .chip[data-val="10"]');
    await page.click('[data-action="start-study"]');
    await page.locator('.opt-btn').nth(0).click();
    await page.click('[data-nav="stats"]');

    await page.click('[data-action="reset-progress"]');
    await expect(page.locator('.modal-box')).toBeVisible();
    await page.click('.modal-box [data-modal="ok"]');

    // vuelve a inicio con estadísticas en cero (índice 0 es la racha de días)
    await expect(page.locator('.hero-stat .big').nth(1)).toHaveText('0%');
    const stored = await page.evaluate(() => localStorage.getItem('brevete_v1'));
    const parsed = JSON.parse(stored);
    expect(Object.keys(parsed.perQuestion).length).toBe(0);
    expect(parsed.examHistory.length).toBe(0);
  });

  test('selector de categoría cambia el banco de preguntas y persiste tras recargar', async ({ page }) => {
    await page.goto('/index.html');
    await expect(page.locator('.brand-sub')).toHaveText('Elige tu licencia');
    const totalCatI = await page.locator('.hero-stat .big').nth(2).textContent();
    expect(totalCatI).toContain('/200');

    await chooseLicense(page, '3c');
    await expect(page.locator('.brand-sub')).toHaveText('Clase A · Categoría III-C');
    const totalCatIII = await page.locator('.hero-stat .big').nth(2).textContent();
    expect(totalCatIII).toContain('/339');

    await page.reload();
    await expect(page.locator('.brand-sub')).toHaveText('Clase A · Categoría III-C');
    await expect(page.locator('.chip[data-arg="3c"]')).toHaveClass(/active/);
  });

  test('la primera visita invita a elegir licencia y la recuerda', async ({ page }) => {
    await page.goto('/index.html');
    const start = page.getByRole('group', { name: '¿Qué licencia vas a sacar?' });
    await expect(start.locator('.license-option')).toHaveCount(9);
    await expect(start.locator('[aria-pressed="true"]')).toHaveCount(0);
    await expect(page.locator('.hero-actions')).toHaveCount(0);

    // quien entra directo a practicar ve qué preguntas saldrán y puede ir a elegir
    await page.click('[data-nav="study-setup"]');
    await expect(page.locator('.license-note')).toContainText('A I');
    await page.click('[data-action="pick-license"]');
    await expect(start.locator('.license-option').first()).toBeFocused();

    // elegir la A I (la que se usa por defecto) también cuenta como elección
    await page.click('[data-arg="1"][data-action="set-category"]');
    await expect(page.locator('.hero-actions [data-arg="exam-setup"]')).toBeFocused();
    await expect(page.locator('.brand-sub')).toHaveText('Clase A · Categoría I');
    await page.reload();
    await expect(page.locator('.license-code')).toHaveText('A I');
    await expect(start).toHaveCount(0);
  });

  test('explica para qué sirve cada licencia y coincide con los datos para buscadores', async ({ page }) => {
    await page.goto('/index.html');
    await chooseLicense(page, '2b');
    await page.locator('.license-picker').evaluate(el => { el.open = true; });
    await expect(page.locator('.license-use')).toContainText('hasta 12 toneladas');
    const question = '¿Para qué sirve cada licencia de conducir?';
    const item = page.locator('.faq-item', { hasText: question });
    await item.locator('summary').click();
    await expect(item.locator('li')).toHaveCount(9);
    const schemas = (await page.locator('script[type="application/ld+json"]').allTextContents()).map(t => JSON.parse(t));
    const answer = schemas.find(s => s['@type'] === 'FAQPage').mainEntity.find(q => q.name === question).acceptedAnswer.text;
    const uses = (await item.locator('li').allTextContents()).map(text => text.slice(text.indexOf(': ') + 2));
    for (const use of uses) expect(answer).toContain(use);
  });

  test('categorías de Clase B (motos) tienen su propio banco y persisten tras recargar', async ({ page }) => {
    await page.goto('/index.html');

    await chooseLicense(page, 'b2a');
    await expect(page.locator('.brand-sub')).toHaveText('Clase B · Categoría II-A (bicimotos hasta 50cc)');
    const totalB2A = await page.locator('.hero-stat .big').nth(2).textContent();
    expect(totalB2A).toContain('/200');

    await chooseLicense(page, 'b2b');
    await expect(page.locator('.brand-sub')).toHaveText('Clase B · Categoría II-B (motos lineales)');
    const totalB2B = await page.locator('.hero-stat .big').nth(2).textContent();
    expect(totalB2B).toContain('/200');

    await chooseLicense(page, 'b2c');
    await expect(page.locator('.brand-sub')).toHaveText('Clase B · Categoría II-C (mototaxis)');
    const totalB2C = await page.locator('.hero-stat .big').nth(2).textContent();
    expect(totalB2C).toContain('/208');

    await page.reload();
    await expect(page.locator('.brand-sub')).toHaveText('Clase B · Categoría II-C (mototaxis)');
    await expect(page.locator('.chip[data-arg="b2c"]')).toHaveClass(/active/);
  });

  test('motos usa el balotario 2020 y muestra sus señales y gráficos', async ({ page }) => {
    await page.goto('/index.html');
    await chooseLicense(page, 'b2b');
    const bank = await page.evaluate(() => ({
      b: QUESTIONS_B.map(q => q.id), c: QUESTIONS_B2C.map(q => q.id),
      bad: QUESTIONS_B2C.concat(QUESTIONS_B).filter(q => q.o.length !== 4 || !(q.a >= 0 && q.a < 4)).length,
      signs: [...new Set(QUESTIONS_B.map(q => q.sign).filter(s => s && s !== 'R-6'))],
      diagrams: QUESTIONS_B.map(q => q.diagram).filter(Boolean),
    }));
    expect(bank.b).toEqual(Array.from({ length: 200 }, (_, i) => 72001 + i));
    expect(new Set(bank.c).size).toBe(208);
    expect(bank.bad).toBe(0);
    const files = bank.signs.map(s => `/assets/signs/${s}.png`).concat(bank.diagrams.map(d => `/assets/diagrams/${d}.png`));
    const status = await Promise.all(files.map(async f => (await page.request.get(f)).status()));
    expect(files.filter((f, i) => status[i] !== 200)).toEqual([]);

    await page.click('[data-nav="study-setup"]');
    await page.click('.chip-group[data-group="filter"] .chip[data-val="senales"]');
    await page.click('[data-action="start-study"]');
    await expect(page.locator('.sign-box')).toBeVisible();
  });

  test('una sesión guardada con preguntas retiradas se descarta sin romper el inicio', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('brevete_category', 'b2b');
      localStorage.setItem('brevete_session', JSON.stringify({ cat: 'b2b', mode: 'study', queue: [70001, 70002], index: 0, answers: {}, savedAt: Date.now() }));
    });
    await page.goto('/index.html');
    await expect(page.locator('.hero h1')).toBeVisible();
    await expect(page.locator('.resume-banner')).toHaveCount(0);
    await page.click('[data-nav="study-setup"]');
    await page.click('[data-action="start-study"]');
    await expect(page.locator('.q-text')).toBeVisible();
  });

  test('preguntas de rótulos de mercancías peligrosas (III-C) muestran imágenes como alternativas', async ({ page }) => {
    await page.goto('/index.html');
    await chooseLicense(page, '3c');
    await page.click('[data-nav="study-setup"]');
    await page.click('.chip-group[data-group="count"] .chip[data-val="9999"]');
    await page.click('[data-action="start-study"]');

    let found = false;
    for (let i = 0; i < 339 && !found; i++) {
      if (await page.locator('.options.img-options').count()) {
        found = true;
        const imgs = page.locator('.options.img-options .opt-thumb');
        const n = await imgs.count();
        expect(n).toBeGreaterThan(0);
        for (let j = 0; j < n; j++) {
          const ok = await imgs.nth(j).evaluate(el => new Promise(resolve => {
            const finish = () => resolve(el.naturalWidth > 0);
            if (el.complete) return finish();
            el.addEventListener('load', finish, { once: true });
            el.addEventListener('error', finish, { once: true });
          }));
          expect(ok).toBe(true);
        }
        // hay que fallar a propósito: la nota con la respuesta correcta solo sale al equivocarse
        const wrongIndex = await page.evaluate(() => {
          const text = document.querySelector('.q-text').textContent.trim();
          const thumb = document.querySelector('.opt-thumb').getAttribute('src');
          const q = ESPECIFICAS_3C.find(x => x.q.trim() === text && x.oImg && x.oImg.includes(thumb));
          return q.a === 0 ? 1 : 0;
        });
        await page.locator('.opt-btn').nth(wrongIndex).click();
        await expect(page.locator('.correct-note')).toBeVisible();
        break;
      }
      if (await page.locator('.opt-btn').count()) await page.locator('.opt-btn').first().click();
      const nextBtn = page.locator('[data-action="next-question"]');
      if (await nextBtn.count()) await nextBtn.click();
    }
    expect(found).toBe(true);
  });

  test('recupera una sesión de estudio interrumpida al recargar', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('[data-nav="study-setup"]');
    await page.click('.chip-group[data-group="count"] .chip[data-val="10"]');
    await page.click('[data-action="start-study"]');

    // responde 3 de las 10 preguntas
    for (let i = 0; i < 3; i++) {
      await page.locator('.opt-btn').first().click();
      await page.click('[data-action="next-question"]');
    }
    await expect(page.locator('.progress-label')).toContainText('4/10');

    // recarga sin salir explícitamente (simula cierre/recarga accidental)
    await page.reload();

    await expect(page.locator('#resumeBanner')).toBeVisible();
    await expect(page.locator('#resumeBanner')).toContainText('Modo estudio');
    await expect(page.locator('#resumeBanner')).toContainText('4 de 10');

    await page.click('[data-action="resume-session"]');
    await expect(page.locator('.q-card')).toBeVisible();
    await expect(page.locator('.progress-label')).toContainText('4/10');

    // termina la ronda y confirma que la sesión guardada se limpia
    for (let i = 0; i < 7; i++) {
      await page.locator('.opt-btn').first().click();
      await page.click('[data-action="next-question"]');
    }
    await expect(page.locator('.results-card')).toBeVisible();
    const saved = await page.evaluate(() => localStorage.getItem('brevete_session'));
    expect(saved).toBeNull();
  });

  test('descarta una sesión guardada sin reanudarla', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('[data-nav="study-setup"]');
    await page.click('[data-action="start-study"]');
    await page.locator('.opt-btn').first().click();
    await page.click('[data-action="next-question"]');
    await page.reload();

    await expect(page.locator('#resumeBanner')).toBeVisible();
    await page.click('[data-action="discard-session"]');
    await expect(page.locator('#resumeBanner')).toHaveCount(0);
    const saved = await page.evaluate(() => localStorage.getItem('brevete_session'));
    expect(saved).toBeNull();
  });

  test('el catálogo de señales carga sin errores, enlaza al simulador y se linkea desde el inicio', async ({ page }) => {
    const consoleErrors = [];
    page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
    page.on('pageerror', err => consoleErrors.push(err.message));

    // enlace visible desde el inicio
    await page.goto('/index.html');
    const resourceLink = page.locator('.resource-link');
    await expect(resourceLink).toBeVisible();
    await expect(resourceLink).toHaveAttribute('href', 'senales-transito.html');

    await page.goto('/senales-transito.html');
    await expect(page).toHaveTitle(/Señales de Tránsito/);
    await expect(page.locator('h1')).toContainText('Señales de Tránsito');
    const cards = page.locator('.sign-card');
    await expect(cards).toHaveCount(64);

    // las tres secciones por tipo están presentes
    await expect(page.locator('#R-heading')).toContainText('Reglamentarias');
    await expect(page.locator('#P-heading')).toContainText('Preventivas');
    await expect(page.locator('#I-heading')).toContainText('Informativas');

    // todas las imágenes cargan (recorre lazy-load bajando por la página)
    for (let i = 0; i < 6; i++) {
      await page.mouse.wheel(0, 1200);
      await page.waitForTimeout(150);
    }
    const brokenImgs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.sign-card-img img')).filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src)
    );
    expect(brokenImgs).toEqual([]);

    // el botón vuelve al simulador
    await page.locator('.content-cta .btn-primary').first().click();
    await expect(page).toHaveURL(/index\.html/);

    expect(consoleErrors).toEqual([]);
  });

  test('la referencia al MTC es discreta: una línea al final del inicio', async ({ page }) => {
    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/index.html');
      const ref = await page.locator('.official-reference').boundingBox();
      const faq = await page.locator('.faq-section').boundingBox();
      expect(ref.height).toBeLessThanOrEqual(75);
      expect(ref.y).toBeGreaterThan(faq.y + faq.height - 1);
    }
  });

  test('en celular la acción principal y la pregunta se ven sin desplazarse', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto('/index.html');
    await expect(page.locator('.license-option').first()).toBeInViewport({ ratio: 1 });
    await chooseLicense(page, 'b2b');
    await expect(page.locator('.hero-actions [data-arg="exam-setup"]')).toBeInViewport({ ratio: 1 });
    await page.click('.hero-actions [data-arg="exam-setup"]');
    await page.click('[data-action="start-exam"]');
    await expect(page.locator('.q-text')).toBeInViewport();
    await expect(page.locator('.mainnav')).toBeHidden();
  });

  test('marcar una respuesta en el examen no mueve la página; cambiar de pregunta sí vuelve arriba', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 500 });
    await page.goto('/index.html');
    await page.click('[data-nav="exam-setup"]');
    await page.click('[data-action="start-exam"]');
    const option = page.locator('.opt-btn').nth(3);
    await option.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, 150));
    // clic por DOM: evita que Playwright desplace la página por su cuenta
    await option.evaluate(el => el.click());
    await expect(page.locator('.opt-btn').nth(3)).toHaveClass(/selected/);
    expect(await page.evaluate(() => window.scrollY)).toBe(150);
    await page.locator('[data-action="next-question-exam"]').evaluate(el => el.click());
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('el modal de confirmación se maneja con teclado', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('[data-nav="exam-setup"]');
    await page.click('[data-action="start-exam"]');
    await page.click('[data-action="finish-exam-confirm"]');
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.locator('[data-modal="cancel"]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('[data-action="finish-exam-confirm"]')).toBeFocused();
  });

  test('ninguna vista desborda horizontalmente a 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    const overflows = () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    await page.goto('/index.html');
    const clippedTabs = await page.locator('.navbtn').evaluateAll(els => els.filter(el => el.scrollWidth > el.clientWidth).length);
    expect(clippedTabs, 'pestañas recortadas').toBe(0);
    expect(await overflows(), 'inicio sin licencia').toBe(false);
    await chooseLicense(page, '3c');
    await page.click('.license-picker summary');
    expect(await overflows(), 'inicio').toBe(false);
    for (const view of ['study-setup', 'reinforce-setup', 'exam-setup']) {
      await page.click(`[data-nav="${view}"]`);
      expect(await overflows(), view).toBe(false);
    }
    // Peor caso: todas las preguntas con la línea para completar más larga del balotario.
    await page.evaluate(() => QUESTIONS.concat(ESPECIFICAS_3C).forEach(q => {
      q.q = 'La infracción____________________que ' + q.q;
      q.o[0] = 'infracción____________________que';
    }));
    await page.click('[data-action="start-exam"]');
    expect(await overflows(), 'examen').toBe(false);
    await page.click('[data-action="finish-exam-confirm"]');
    await page.click('[data-modal="ok"]');
    await expect(page.locator('.review-row')).toHaveCount(40);
    expect(await overflows(), 'resultados').toBe(false);
    await page.click('[data-nav="stats"]');
    expect(await overflows(), 'estadísticas').toBe(false);
    await page.goto('/senales-transito.html');
    expect(await overflows(), 'señales').toBe(false);
  });

  test('hay una página por licencia, al día con los bancos y distinta de las demás', async ({ page, request }) => {
    const root = require('path').join(__dirname, '..');
    require('child_process').execFileSync(process.execPath, [root + '/tools/generar-licencias.js', '--check']);

    const slugs = ['a1', 'a2a', 'a2b', 'a3a', 'a3b', 'a3c', 'b2a', 'b2b', 'b2c'];
    const sitemap = await (await request.get('/sitemap.xml')).text();
    const home = await (await request.get('/index.html')).text();
    const titles = new Set(), questions = new Set();
    for (const slug of slugs) {
      const url = `https://www.examenbrevetesperu.com/simulacro-${slug}`;
      expect(sitemap).toContain(`<loc>${url}</loc>`);
      expect(home).toContain(`href="simulacro-${slug}.html"`);
      await page.goto(`/simulacro-${slug}.html`);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url);
      await expect(page.locator('h1')).toContainText(slug.toUpperCase());
      await expect(page.locator('.license-links a')).toHaveCount(8);
      const info = await page.evaluate(() => ({
        title: document.title,
        description: document.querySelector('meta[name="description"]').content,
        samples: [...document.querySelectorAll('.sample')].map(s => s.querySelector('h3').textContent + s.querySelector('ol').textContent),
        images: [...document.querySelectorAll('.sample img')].map(i => i.getAttribute('src')),
      }));
      expect(info.title.length).toBeLessThanOrEqual(65);
      expect(info.description.length).toBeLessThanOrEqual(165);
      expect(info.samples).toHaveLength(20);
      titles.add(info.title);
      info.samples.forEach(q => questions.add(q));
      for (const src of info.images) expect((await request.get('/' + src)).status(), src).toBe(200);
    }
    expect(titles.size).toBe(9);
    expect(questions.size).toBe(180);
  });

  test('la página de una licencia abre el simulador con esa licencia elegida', async ({ page }) => {
    await page.goto('/simulacro-a2b.html');
    await page.locator('.content-cta .btn-primary').first().click();
    await expect(page.locator('.brand-sub')).toHaveText('Clase A · Categoría II-B');
    await expect(page.locator('.hero-actions')).toBeVisible();
    expect(new URL(page.url()).search).toBe('');
    await page.reload();
    await expect(page.locator('.brand-sub')).toHaveText('Clase A · Categoría II-B');

    // una licencia inexistente no cambia lo elegido
    await page.goto('/index.html?licencia=constructor');
    await expect(page.locator('.brand-sub')).toHaveText('Clase A · Categoría II-B');
  });

  test('el inicio trae su contenido escrito en el HTML y coincide con el de la aplicación', async ({ page, browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 800 } });
    const plain = await context.newPage();
    await plain.goto('http://127.0.0.1:4173/index.html');
    await page.goto('/index.html');
    const read = async p => ({
      h1: await p.locator('#app h1').allInnerTexts(),
      intro: await p.locator('.hero-copy p').innerText(),
      options: (await p.locator('.license-option').allTextContents()).map(t => t.trim()),
    });
    const written = await read(plain);
    expect(written.h1).toHaveLength(1);
    expect(written.options).toHaveLength(9);
    expect(written).toEqual(await read(page));
    const modes = await page.locator('.action-description').allInnerTexts();
    for (const copy of modes.slice(0, 4)) await expect(plain.locator('.cards-grid')).toContainText(copy);
    expect(await plain.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    // Sin JavaScript la barra inferior puede tapar el botón: se abre con el teclado.
    await plain.locator('.license-option', { hasText: 'Moto lineal' }).press('Enter');
    await expect(plain).toHaveURL(/simulacro-b2b\.html/);
    await context.close();
  });

  test('la página 404 no se indexa, se publica y sus enlaces sirven desde cualquier carpeta', async ({ page, request }) => {
    const deploy = require('fs').readFileSync(require('path').join(__dirname, '../deploy/publicar-cloudflare.sh'), 'utf8');
    expect(deploy).toContain(' 404.html ');
    await page.goto('/404.html');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await expect(page.locator('h1')).toHaveText('No encontramos esta página');
    const links = await page.evaluate(() => [...document.querySelectorAll('[href],[src]')]
      .map(e => e.getAttribute('href') || e.getAttribute('src')).filter(u => !/^https?:/.test(u)));
    for (const link of new Set(links)) {
      expect(link).toMatch(/^\//);
      expect((await request.get(link)).status(), link).toBe(200);
    }
  });

  test('los títulos caben en los resultados de Google', async ({ request }) => {
    for (const file of ['/index.html', '/senales-transito.html']) {
      const title = (await (await request.get(file)).text()).match(/<title>([^<]+)/)[1];
      expect(title.length, title).toBeLessThanOrEqual(65);
    }
  });

  test('CSS y JS llevan la misma versión en los HTML y en el service worker', async ({ request }) => {
    const sw = await (await request.get('/sw.js')).text();
    const version = sw.match(/"brevete-v(\d+)"/)[1];
    for (const file of ['/index.html', '/senales-transito.html', '/privacidad.html', '/simulacro-a1.html', '/simulacro-b2c.html', '/404.html']) {
      const html = await (await request.get(file)).text();
      const assets = [...html.matchAll(/(?:href|src)="\/?((?:css|js)\/[^"]+)"/g)].map(m => m[1]);
      expect(assets.length).toBeGreaterThan(0);
      for (const asset of assets) {
        expect(asset).toMatch(new RegExp(`\\?v=${version}$`));
        expect(sw, `${asset} falta en sw.js`).toContain(`"${asset}"`);
      }
    }
  });

  test('los espacios de publicidad están ocultos y no cargan nada de Google Ads', async ({ page }) => {
    const adRequests = [];
    page.on('request', r => { if (/googlesyndication|doubleclick/.test(r.url())) adRequests.push(r.url()); });
    await page.goto('/index.html');
    await expect(page.locator('.ad-slot')).toHaveCount(1);
    await expect(page.locator('.ad-slot')).toBeHidden();
    await page.goto('/senales-transito.html');
    await expect(page.locator('.ad-slot')).toHaveCount(2);
    await expect(page.locator('.ad-slot:visible')).toHaveCount(0);
    expect(adRequests).toEqual([]);
  });

  test('con publicidad activa solo aparece en inicio y resultados, nunca durante el simulacro', async ({ browser }) => {
    const fs = require('fs'), path = require('path');
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 360, height: 760 } });
    const page = await context.newPage();
    await page.route(/googlesyndication/, route => route.fulfill({ contentType: 'text/javascript', body: '' }));
    await page.route('https://www.examenbrevetesperu.com/**', route => {
      const name = new URL(route.request().url()).pathname.slice(1);
      const file = path.join(__dirname, '..', name);
      if (name !== 'js/ads.js') return route.fulfill({ path: file });
      const body = fs.readFileSync(file, 'utf8').replace(/enabled: (true|false)/, 'enabled: true')
        .replace(/slots: \{[^}]*\}/, 'slots: { inicio: "1", catalogo: "2", resultados: "3" }');
      return route.fulfill({ contentType: 'text/javascript', body });
    });
    await page.goto('https://www.examenbrevetesperu.com/index.html');
    const visible = page.locator('.ad-slot:visible');
    await expect(visible).toHaveCount(1);
    await expect(visible).toContainText('Publicidad');
    expect((await visible.boundingBox()).height).toBeLessThanOrEqual(130);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);

    await page.click('[data-nav="study-setup"]');
    await expect(page.locator('.ad-slot')).toHaveCount(0);
    await page.click('[data-nav="exam-setup"]');
    await expect(page.locator('.ad-slot')).toHaveCount(0);
    await page.click('[data-action="start-exam"]');
    await expect(page.locator('.opt-btn').first()).toBeVisible();
    await expect(page.locator('.ad-slot, ins')).toHaveCount(0);
    await page.click('[data-action="finish-exam-confirm"]');
    await page.click('[data-modal="ok"]');
    await expect(page.locator('.ad-slot[data-ad="resultados"]')).toBeVisible();
    await expect(page.locator('.support-banner')).toHaveCount(0);
    expect(await page.locator('script[src*="googlesyndication"]').count()).toBe(1);

    await page.goto('https://www.examenbrevetesperu.com/senales-transito.html');
    await expect(visible).toHaveCount(2);
    await page.screenshot({ path: test.info().outputPath('catalogo.png') });
    await context.close();
  });

  test('el dominio sin www y http redirigen a la dirección principal', async () => {
    const source = require('fs').readFileSync(require('path').join(__dirname, '../deploy/cloudflare/_worker.js'), 'utf8');
    const { default: worker } = await import('data:text/javascript,' + encodeURIComponent(source));
    const env = { ASSETS: { fetch: async () => new Response('sitio') } };
    const visit = url => worker.fetch(new Request(url), env);

    for (const origin of ['https://examenbrevetesperu.com', 'http://examenbrevetesperu.com', 'http://www.examenbrevetesperu.com']) {
      const res = await visit(origin + '/senales-transito?a=1');
      expect(res.status).toBe(301);
      expect(res.headers.get('location')).toBe('https://www.examenbrevetesperu.com/senales-transito?a=1');
    }
    for (const url of ['https://www.examenbrevetesperu.com/', 'https://examen-brevete.pages.dev/']) {
      expect(await (await visit(url)).text()).toBe('sitio');
    }
  });
});
