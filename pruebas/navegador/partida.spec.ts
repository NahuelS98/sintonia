import { expect, test, type Browser, type Page } from '@playwright/test';

const FOTOS = process.env.FOTOS;
const foto = async (p: Page, n: string) => { if (FOTOS) await p.screenshot({ path: `${FOTOS}/${n}.png` }); };
/** Cada jugador en un contexto propio: sesiones de navegador independientes. */
async function gente(browser: Browser, n: number) {
  const errores: string[] = [], ps: Page[] = [];
  for (let i = 0; i < n; i++) { const c = await browser.newContext(); const p = await c.newPage(); p.on('pageerror', (e) => errores.push(e.message)); p.on('console', (m) => m.type() === 'error' && errores.push(m.text())); ps.push(p); }
  return { ps, errores };
}
async function crear(p: Page, modo: string, nombre = 'Nahuel') {
  await p.goto('/'); await p.getByRole('button', { name: 'Crear partida' }).click();
  await p.locator('.modos button', { has: p.locator('b', { hasText: new RegExp(`^${modo}$`) }) }).click();
  await p.getByLabel('Tu nombre').fill(nombre); return p;
}
const codigoDe = (p: Page) => p.locator('.tarjeta-codigo b').innerText();
async function unirse(p: Page, codigo: string, nombre: string) { await p.goto(`/?sala=${codigo}`); await p.getByLabel('Tu nombre').fill(nombre); await p.getByRole('button', { name: 'Entrar' }).click(); await expect(p.locator('.universo')).toBeVisible(); }
async function empezar(ps: Page[]) { for (const p of ps.slice(1)) await p.getByRole('button', { name: 'Estoy listo' }).click(); const b = ps[0].getByRole('button', { name: 'Empezar' }); await expect(b).toBeEnabled(); await b.click(); }
async function responder(p: Page, t: string) { const c = p.getByLabel('Tu respuesta'); await expect(c).toBeEditable({ timeout: 25_000 }); await c.fill(t); await c.press('Enter'); await expect(p.locator('.enviada, .revelacion, .resultado').first()).toBeVisible(); }

test('Clásico completo con dos navegadores', async ({ browser }) => {
  const { ps: [a, b], errores } = await gente(browser, 2);
  await a.goto('/'); await a.waitForTimeout(600); await foto(a, '01-inicio');
  await crear(a, 'Clásico'); await foto(a, '02-crear');
  await a.getByRole('radio', { name: '1', exact: true }).click(); await a.getByRole('button', { name: 'Crear sala' }).click();
  const cod = await codigoDe(a); expect(cod).toMatch(/^[A-Z2-9]{6}$/);
  await a.getByRole('button', { name: 'Invitar', exact: true }).first().click(); await expect(a.locator('.qr svg')).toBeVisible(); await a.waitForTimeout(400); await foto(a, '03-invitar'); await a.getByRole('button', { name: 'Cerrar' }).click();
  await b.goto(`/?sala=${cod}`); await b.getByLabel('Tu nombre').fill('Sofía'); await foto(b, '04-unirse'); await b.getByRole('button', { name: 'Entrar' }).click();
  await expect(a.locator('.universo li')).toHaveCount(2); await a.waitForTimeout(600); await foto(a, '05-sala');
  await empezar([a, b]); await a.waitForTimeout(700); await foto(a, '06-cuenta');
  await expect(a.locator('.palabra')).toHaveCount(2);
  const pal = await a.locator('.palabra').allInnerTexts(); expect(await b.locator('.palabra').allInnerTexts()).toEqual(pal);
  await expect(a.getByLabel('Tu respuesta')).toBeEditable();
  await a.getByLabel('Tu respuesta').fill(pal[0].toLowerCase().split(' ')[0]); await a.getByRole('button', { name: 'Confirmar' }).click(); await foto(a, '07-escribir');
  await responder(a, 'zafiro'); await expect(b.locator('.insignia.confirmado')).toHaveCount(1); expect(await b.content()).not.toMatch(/zafiro/i);
  await b.getByLabel('Tu respuesta').pressSequentially('esme', { delay: 40 }); await expect(a.locator('.insignia.escribiendo')).toHaveCount(1); await foto(a, '08-espera');
  await responder(b, 'esmeralda'); await a.waitForTimeout(2100); await foto(a, '09-revelacion');
  await expect(a.locator('.titular')).toHaveText('Todavía no'); await a.waitForTimeout(500); await foto(a, '10-no');
  await expect(a.locator('.palabra')).toHaveText(['ZAFIRO', 'ESMERALDA'], { timeout: 9000 });
  await responder(a, 'Joyería'); await responder(b, 'joyeria');
  await expect(a.locator('.titular')).toContainText('MISMA FRECUENCIA', { timeout: 9000 }); await a.waitForTimeout(700); await foto(a, '11-coincidencia');
  await expect(a.locator('.fin .titular')).toHaveText('2 intentos', { timeout: 15_000 }); await expect(b.locator('.fin .titular')).toHaveText('2 intentos'); await a.waitForTimeout(500); await foto(a, '12-fin');
  await a.getByRole('button', { name: 'Compartir' }).click(); await expect(a.locator('.previa canvas')).toBeVisible(); await a.waitForTimeout(500);
  for (const [f, w, h] of [['Historia', 1080, 1920], ['Publicación', 1080, 1350], ['Cuadrada', 1080, 1080]] as const) {
    await a.getByRole('radio', { name: f }).click(); await expect.poll(() => a.locator('.previa canvas').evaluate((c: HTMLCanvasElement) => [c.width, c.height])).toEqual([w, h]);
    const d = a.waitForEvent('download'); await a.getByRole('button', { name: 'Descargar' }).click(); const x = await d; expect(x.suggestedFilename()).toMatch(/\.png$/); if (FOTOS) await x.saveAs(`${FOTOS}/tarjeta-${f}.png`);
  }
  await foto(a, '13-compartir'); await a.getByRole('button', { name: 'Cerrar' }).click();
  await b.getByRole('button', { name: 'Revancha' }).click(); await expect(a.getByText('Sofía quiere revancha.')).toBeVisible(); await a.getByRole('button', { name: 'Revancha' }).click();
  await expect(b.locator('.palabra')).toHaveCount(2, { timeout: 12_000 });
  // Recargar en plena partida devuelve al mismo lugar.
  await b.reload(); await expect(b.locator('.palabra')).toHaveCount(2, { timeout: 12_000 }); await expect(a.locator('.velo')).toHaveCount(0);
  await a.getByRole('button', { name: 'Opciones' }).click(); await a.getByRole('button', { name: 'Terminar partida para todos' }).click(); await expect(a.locator('.fin')).toBeVisible();
  await a.getByRole('button', { name: 'Volver a la sala' }).click(); await expect(a.locator('.universo li')).toHaveCount(2);
  expect(errores).toEqual([]);
});

test('Fiesta con seis: grupos, ranking y resultados', async ({ browser }) => {
  const { ps, errores } = await gente(browser, 6), noms = ['Nahuel', 'Sofía', 'Martín', 'Lucía', 'Federico', 'Agustina'];
  await crear(ps[0], 'Fiesta'); await ps[0].getByLabel('Otra cantidad').fill('2'); await ps[0].getByRole('button', { name: 'Crear sala' }).click(); const cod = await codigoDe(ps[0]);
  for (let i = 1; i < 6; i++) await unirse(ps[i], cod, noms[i]);
  await ps[0].waitForTimeout(700); await foto(ps[0], '20-sala6'); await empezar(ps);
  for (let r = 0; r < 2; r++) {
    const resp = ['xmarea', 'xheladito', 'XMAREA', 'xsolcito', 'Xheladito', 'Xmareá'];
    for (let i = 0; i < 6; i++) { await responder(ps[i], resp[i]); if (i === 2 && !r) await foto(ps[0], '21-mesa6'); }
    if (!r) { await ps[0].waitForTimeout(2000); await foto(ps[0], '22-revela6'); }
    await expect(ps[0].locator('.grupos')).toBeVisible({ timeout: 9000 }); await ps[0].waitForTimeout(500); if (!r) await foto(ps[0], '23-grupos');
    await expect(ps[0].locator('.titular')).toHaveText('+200'); await expect(ps[3].locator('.titular')).toHaveText('Pensaste distinto');
    for (const p of ps) await p.getByRole('button', { name: 'Seguir', exact: true }).click({ timeout: 2000 }).catch(() => {});
  }
  await expect(ps[0].locator('.podio')).toBeVisible({ timeout: 12_000 }); await ps[0].waitForTimeout(1500); await foto(ps[0], '24-podio');
  await expect(ps[0].locator('.fin .posiciones li').first()).toContainText('400'); if (FOTOS) { await ps[0].screenshot({ path: `${FOTOS}/25-fin6.png`, fullPage: true }); await ps[0].getByRole('button', { name: 'Compartir' }).click(); await ps[0].waitForTimeout(900); const d = ps[0].waitForEvent('download'); await ps[0].getByRole('button', { name: 'Descargar' }).click(); await (await d).saveAs(`${FOTOS}/tarjeta-fiesta.png`); }
  expect(errores).toEqual([]);
});

test('Teclado del celular: nada importante queda tapado', async ({ browser }) => {
  const { ps: [a, b] } = await gente(browser, 2); await crear(a, 'Visual'); await a.getByRole('button', { name: 'Crear sala' }).click(); await unirse(b, await codigoDe(a), 'Sofía'); await empezar([a, b]);
  await expect(a.getByLabel('Tu respuesta')).toBeEditable({ timeout: 9000 }); await foto(a, '30-visual');
  await a.getByLabel('Tu respuesta').focus();
  for (const alto of [480, 400]) { // el teclado achica el alto visible
    await a.setViewportSize({ width: 412, height: alto }); await a.waitForTimeout(300); await foto(a, `31-teclado-${alto}`);
    for (const s of ['.palabra.a', '.palabra.b', '.tiempo', '.caja input', '.caja .boton']) { const c = (await a.locator(s).boundingBox())!; expect(c.y, s).toBeGreaterThanOrEqual(0); expect(c.x, s).toBeGreaterThanOrEqual(0); expect(c.x + c.width, s).toBeLessThanOrEqual(412); expect(c.y + c.height, s).toBeLessThanOrEqual(alto + 1); }
    const [x, y] = [await a.locator('.palabra.b').boundingBox(), await a.locator('.caja').boundingBox()]; expect(x!.y + x!.height).toBeLessThanOrEqual(y!.y + 1);
  }
});

test('Desconexión de a dos: pausa y vuelve', async ({ browser }) => {
  const { ps: [a, b] } = await gente(browser, 2); await crear(a, 'Pareja'); await a.getByRole('button', { name: 'Crear sala' }).click(); await unirse(b, await codigoDe(a), 'Sofía'); await empezar([a, b]);
  await expect(a.locator('.pregunta')).toBeVisible({ timeout: 9000 }); await a.waitForTimeout(1800); await foto(a, '40-pregunta');
  const u = b.url(); await b.goto('about:blank'); await expect(a.locator('.velo')).toBeVisible({ timeout: 20_000 }); await foto(a, '41-pausa'); await b.goto(u); await expect(a.locator('.velo')).toHaveCount(0, { timeout: 15_000 }); await expect(b.locator('.pregunta')).toBeVisible();
  await responder(a, 'milanesa con papas'); await responder(b, 'milanesa y papas fritas'); await expect(a.getByText('¿Quisieron decir lo mismo?')).toBeVisible({ timeout: 9000 }); await foto(a, '42-equivale');
  await a.getByRole('button', { name: 'Sí, vale' }).click(); await b.getByRole('button', { name: 'Sí, acepto' }).click(); await expect(a.locator('.titular')).toContainText('Vale como coincidencia');
});

test('Conjunto propio, avatar, estadísticas y pantallas secundarias', async ({ page: p }) => {
  const errores: string[] = []; p.on('pageerror', (e) => errores.push(e.message));
  await p.goto('/'); await p.getByRole('button', { name: 'Avatar', exact: true }).click(); await p.getByLabel('Tu nombre').fill('Lucía'); await p.getByRole('tab', { name: 'Cabeza' }).click(); await p.getByRole('button', { name: 'Gorra' }).click(); await foto(p, '50-editor'); await expect(p.getByRole('button', { name: /Corona/ })).toBeDisabled(); await p.getByRole('button', { name: 'Guardar' }).click(); await expect(p.getByText('Lucía')).toBeVisible();
  await p.getByRole('button', { name: 'Estadísticas' }).click(); await expect(p.getByText('Partidas jugadas')).toBeVisible(); await foto(p, '51-estadisticas'); await p.getByRole('button', { name: 'Volver' }).click();
  await p.getByRole('button', { name: 'Logros' }).click(); await foto(p, '52-logros'); await p.getByRole('button', { name: 'Volver' }).click();
  await p.getByRole('button', { name: 'Diario' }).click(); await foto(p, '53-diario'); await p.getByRole('button', { name: 'Volver' }).click();
  await p.getByRole('button', { name: 'Cómo jugar' }).click(); for (let i = 0; i < 3; i++) await p.getByRole('button', { name: 'Siguiente' }).click(); await p.waitForTimeout(500); await foto(p, '54-ayuda'); await p.getByRole('button', { name: 'Volver' }).click();
  await crear(p, 'Personalizado', 'Lucía'); await p.getByRole('button', { name: 'Crear un conjunto' }).click(); await p.getByRole('button', { name: 'Crear conjunto' }).click();
  await p.getByLabel('Palabra', { exact: true }).fill('Tía Marta'); await p.getByLabel('Segunda palabra').fill('Asado'); await p.getByRole('button', { name: 'Agregar' }).click(); await expect(p.getByText('Tía Marta + Asado')).toBeVisible();
  await p.locator('input[type=file]').setInputFiles({ name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('tipo;texto_a;texto_b;categoria\npar;Rambla;Mate;Verano\npar;x;x;\npalabra;Piriápolis;;\n') }); await expect(p.getByText('Rambla + Mate')).toBeVisible(); await foto(p, '55-conjunto');
  const d = p.waitForEvent('download'); await p.getByRole('button', { name: 'Exportar CSV' }).click(); expect((await d).suggestedFilename()).toBe('Nuestro conjunto.csv');
  expect(errores).toEqual([]);
});

test('Doce jugadores, pantalla chica y escritorio: sin desbordes', async ({ browser }) => {
  test.setTimeout(240_000);
  const { ps, errores } = await gente(browser, 12);
  const entra = async (p: Page, q: string) => expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), q).toBeLessThanOrEqual(0);
  await ps[1].setViewportSize({ width: 320, height: 568 }); await ps[2].setViewportSize({ width: 1280, height: 800 });
  await crear(ps[0], 'Parejas'); await ps[0].getByRole('radio', { name: 'Las elige el anfitrión' }).click(); await ps[0].getByRole('radio', { name: '1', exact: true }).click(); await ps[0].getByRole('button', { name: 'Crear sala' }).click(); const cod = await codigoDe(ps[0]);
  for (let i = 1; i < 12; i++) await unirse(ps[i], cod, `Jugadora ${i + 1}`);
  await expect(ps[0].locator('.universo li')).toHaveCount(12); await ps[0].waitForTimeout(900); for (const i of [0, 1, 2]) { await foto(ps[i], `60-sala12-${i}`); await entra(ps[i], 'sala'); }
  await empezar(ps); await responder(ps[0], 'xmar'); await responder(ps[1], 'xmar'); await expect(ps[1].locator('.estado-parejas')).toBeVisible({ timeout: 20_000 }); await foto(ps[1], '61-espera');
  await responder(ps[2], 'unapalabra'); await responder(ps[3], 'otrapalabra'); await ps[2].waitForTimeout(4000); await foto(ps[2], '62-escritorio');
  for (let i = 4; i < 12; i++) await responder(ps[i], 'xsol'); await responder(ps[2], 'xpan'); await responder(ps[3], 'xpan');
  await expect(ps[0].locator('.cierre-parejas')).toBeVisible({ timeout: 25_000 }); await ps[0].waitForTimeout(500); await foto(ps[0], '63-cierre'); await expect(ps[2].locator('.cierre-parejas .mio')).toContainText('+400');
  await expect(ps[1].locator('.podio')).toBeVisible({ timeout: 15_000 }); await ps[1].waitForTimeout(1500); for (const i of [1, 2]) { await foto(ps[i], `64-podio-${i}`); await entra(ps[i], 'podio'); }
  await ps[0].getByRole('button', { name: 'Más opciones' }).click(); await ps[0].getByRole('button', { name: 'Cambiar modalidad' }).click(); await ps[0].locator('.modos button', { hasText: 'Presión' }).click(); await ps[0].getByRole('radio', { name: 'Por puntos' }).click(); await ps[0].getByRole('button', { name: 'Cerrar' }).click();
  for (const p of ps.slice(1)) await p.getByRole('button', { name: 'Volver a la sala' }).click(); await empezar(ps); await expect(ps[1].getByLabel('Tu respuesta')).toBeEditable({ timeout: 20_000 }); for (const i of [1, 2]) { await foto(ps[i], `65-presion-${i}`); await entra(ps[i], 'presion'); const c = (await ps[i].locator('.caja').boundingBox())!, w = (await ps[i].locator('.mesa').boundingBox())!; expect(w.y + w.height).toBeLessThanOrEqual(c.y + 1); }
  for (const p of ps.slice(0, 11)) await responder(p, 'xmar'); await expect(ps[11].getByText('Perdiste una vida')).toBeVisible({ timeout: 30_000 }); await ps[0].waitForTimeout(300); await foto(ps[1], '66-presion-res');
  expect(errores).toEqual([]);
});
