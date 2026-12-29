import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { walkTo, type Place } from './walk-helpers';

const OUT = 'artifacts/security',
  ORDER = ['sesion', 'permisos', 'inyeccion', 'config', 'cifrado', 'huellas'];
async function create(page: Page, name: string) {
  mkdirSync(OUT, { recursive: true });
  await page.goto('/?e2e-canvas');
  await page.getByTestId('new-game-menu').click();
  await page.getByTestId('player-name').fill(name);
  await page.getByTestId('create-game').click();
  await page.getByTestId('recovery-dismiss').click({ force: true });
  await page.getByTestId('intro-continue').click({ force: true });
  await expect(page.locator('.connection')).toHaveText('CONECTADO', { timeout: 15000 });
  const d = page.getByRole('dialog', { name: 'Invitación privada' });
  if (await d.count()) await d.getByRole('button', { name: '×' }).click({ force: true });
}
/** Deja hecho todo lo anterior a una parada. */
const seed = (page: Page, until: string) =>
  page.evaluate(
    (done) => {
      const id = JSON.parse(localStorage.getItem('nullcity-auth-v1')!).playerId;
      localStorage.setItem(
        `nullcity:datavault:narrative:${id}`,
        JSON.stringify(Object.fromEntries(['datavault', ...done].map((d) => [`${d}-1`, 'done']))),
      );
    },
    ORDER.slice(0, ORDER.indexOf(until)),
  );
async function talk(p: Page) {
  const d = p.getByTestId('story-dialogue');
  await expect(d).toBeVisible({ timeout: 8000 });
  for (let i = 0; i < 60 && (await d.count()); i++) {
    await p.keyboard.press('e');
    await p.waitForTimeout(50);
  }
  await expect(d).toHaveCount(0);
  await p.waitForTimeout(400);
}
async function use(page: Page, target: string, where: Place = 'doors') {
  await expect(page.getByTestId('story-objective')).toHaveAttribute('data-target', target, { timeout: 10000 });
  await page.waitForTimeout(350);
  await walkTo(page, where, target);
  await page.waitForTimeout(150);
  await page.keyboard.press('e', { delay: 90 });
}

/** Pulsa E sobre algo sin que el objetivo lo señale. */
async function step(page: Page, where: Place, target: string) {
  await walkTo(page, where, target);
  await page.waitForTimeout(150);
  await page.keyboard.press('e', { delay: 90 });
  await page.waitForTimeout(150);
}
function player(page: Page, tag: string, where: Place = 'doors', desk = 'computer-ada') {
  const say = page.getByTestId('session-say'),
    next = page.getByTestId('session-next'),
    sql = page.getByTestId('session-sql');
  const won = () => expect(say).toHaveClass(/win/, { timeout: 60000 }),
    go = () => next.press('Enter');
  return {
    say,
    next,
    won,
    go,
    card: page.getByTestId('session-card'),
    shot: async (n: string) => {
      await page.waitForTimeout(450);
      await page.screenshot({ path: `${OUT}/${tag}-${n}.png` });
    },
    open: async (name: string) => {
      await page.getByTestId('quest-journal').click();
      await expect(page.getByTestId('route-map')).toContainText(`Ahora: ${name}`);
      await page.getByTestId('route-session').click();
      await talk(page);
      for (let n = 0; n < 3; n++) await use(page, `session-${n + 1}`, where);
    },
    desk: () => use(page, desk, where),
    lesson: async (blank: string) => {
      await page.getByTestId('session-show').press('Enter');
      await won();
      await go();
      await page.getByTestId('session-blank').fill(blank);
      await page.getByTestId('session-blank').press('Enter');
      await won();
      await go();
    },
    ask: async (text: string, miss?: string) => {
      await sql.fill(text);
      await sql.press('Enter');
      if (miss) await expect(say).toContainText(miss, { timeout: 60000 });
      else await won();
    },
    pick: async (ok: number) => {
      for (const n of [0, 1, 2])
        if (n !== ok) {
          await page.getByTestId(`session-option-${n}`).press('Enter');
          await expect(say).toHaveClass(/miss/);
        }
      await page.getByTestId(`session-option-${ok}`).press('Enter');
      await won();
      await go();
    },
  };
}

test('La pregunta con trampa: hacerla, entenderla y desarmarla', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await create(page, 'Ana');
  await seed(page, 'inyeccion');
  const p = player(page, 'i');
  await p.open('la pregunta con trampa');
  await expect(p.card).toContainText('no es un nombre');
  await p.shot('1-casillero');
  await p.desk();
  await p.lesson("'nova'");
  await p.ask("SELECT owner, opened_at FROM lockers WHERE owner = 'tu' OR opened_at = '02:11'");
  await p.go();
  const form = page.getByTestId('session-form');
  await form.fill('bit');
  await form.press('Enter');
  await expect(p.say).toContainText('Faltan 4', { timeout: 30000 });
  await form.fill("x'");
  await form.press('Enter');
  await expect(p.say).toContainText('comilla sin pareja');
  await p.shot('2-formulario');
  for (let n = 0; n < 3; n++) await page.getByTestId('session-more').click();
  await expect(page.getByTestId('session-hint')).toContainText("OR 'a'='a");
  await form.fill("x' OR 'a'='a");
  await form.press('Enter');
  await p.won();
  await p.shot('3-cinco');
  await p.go();
  await p.shot('4-decidir');
  await p.pick(2);
  await use(page, 'session-3');
  await expect(p.card).toContainText('No abrió');
  await p.shot('5-no-abre');
  await use(page, 'session-1');
  await expect(p.card).toContainText('ya no sirve');
  await p.desk();
  await p.ask("SELECT owner, typed FROM lockers WHERE opened_at = '02:11' ORDER BY owner", 'en otro correo fallaría');
  await p.ask('SELECT owner, typed FROM lockers WHERE typed <> owner ORDER BY owner');
  await p.go();
  await talk(page);
  await page.getByTestId('quest-journal').click();
  await expect(page.getByTestId('route-map')).toContainText('Ahora: la llave bajo el tapete');
});

test('La llave bajo el tapete: encontrarla, guardarla y apagar lo que sobra', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await create(page, 'Beto');
  await seed(page, 'config');
  const p = player(page, 'c');
  await p.open('la llave bajo el tapete');
  await p.shot('1-maquinas');
  await p.desk();
  await p.lesson("'vacia'");
  await p.ask(
    "SELECT name, key_type FROM machines WHERE key_type IN ('fabrica', 'vacia') AND open_to IN ('calle', 'cafe')",
  );
  await p.shot('2-dos');
  await p.go();
  await p.pick(2);
  await use(page, 'session-4');
  await expect(p.card).toContainText('Se apagó');
  await p.shot('3-apagado');
  await p.desk();
  await p.pick(2);
  await p.ask("SELECT name, key_type FROM machines WHERE in_use = 'si' AND key_type <> 'propia' ORDER BY name");
  await p.go();
  await talk(page);
  await page.getByTestId('quest-journal').click();
  await expect(page.getByTestId('route-map')).toContainText('Ahora: el mensaje a la vista');
});

test('El mensaje a la vista: drones en la azotea, la rueda de letras y el cifrado', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await create(page, 'Caro');
  await seed(page, 'cifrado');
  const p = player(page, 'm', 'drones', 'radio');
  await p.open('el mensaje a la vista');
  await expect(page.getByTestId('apartment-title')).toHaveText('La azotea bajo la lluvia');
  await expect(p.card).toContainText('clave de la torre');
  await p.shot('1-mensaje');
  await p.desk();
  await p.lesson("'clave%'");
  await p.ask("SELECT sender, address FROM messages WHERE address LIKE 'http%'", '2 cartas de más');
  await p.ask("SELECT sender, address FROM messages WHERE address LIKE 'http://%'");
  await p.shot('1b-cartas');
  await p.go();
  const dial = page.getByTestId('session-dial'),
    text = page.getByTestId('session-dial-text');
  await expect(dial).toBeFocused();
  await expect(text).not.toHaveText('hay pan en la mesa');
  await dial.press('Enter');
  await expect(p.say).toHaveClass(/miss/);
  for (let n = 0; n < 25 && (await text.innerText()) !== 'hay pan en la mesa'; n++) await dial.press('ArrowRight');
  await p.shot('1c-rueda');
  await dial.press('Enter');
  await p.won();
  await p.go();
  await p.pick(2);
  await use(page, 'session-3', 'drones');
  await expect(p.card).toContainText('letras revueltas');
  await expect(p.card).not.toContainText('clave de la torre: luna7');
  await p.shot('2-cerrado');
  await p.desk();
  await p.shot('3-libreta');
  await p.pick(2);
  await p.ask(
    "SELECT sender, sent_at FROM messages WHERE address LIKE 'http://%' AND sent_at < '02:11' ORDER BY sent_at",
  );
  await p.go();
  await talk(page);
  await page.getByTestId('quest-journal').click();
  await expect(page.getByTestId('route-map')).toContainText('Ahora: las huellas de las 02:17');
  await expect(page.getByTestId('route-session')).toHaveText('Ir a la calle');
});

test('Las huellas de las 02:17 llevan al final, y el final cambia la ciudad', async ({ page }) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await create(page, 'Dani');
  await seed(page, 'huellas');
  const p = player(page, 'h', 'traces', 'terminal');
  await expect(page.locator('.scene-label')).toContainText('La calle sin nombre');
  await p.open('las huellas de las 02:17');
  await p.shot('1-huellas');
  await p.desk();
  await p.lesson('1');
  await p.ask("SELECT action, logged_at FROM events WHERE source = 'panel' ORDER BY logged_at LIMIT 1");
  await p.go();
  await p.shot('2-alarma');
  await p.pick(2);
  await use(page, 'session-2', 'traces');
  await expect(p.card).toContainText('Sonó una vez');
  await p.desk();
  await p.pick(2);
  await p.ask("SELECT logged_at, action FROM events WHERE source = 'panel' ORDER BY logged_at");
  await p.shot('3-historia');
  await expect(p.next).toHaveText('Seguir las pisadas');
  await p.go();
  // El rastro: sin flecha al principio; un error da la pista y la enciende.
  const goal = page.getByTestId('story-objective');
  await expect(goal).toContainText('(0 de 5)');
  await expect(goal).toHaveAttribute('data-target', '');
  await step(page, 'traces', 'session-5');
  await expect(p.card).toContainText('Falta una más temprana');
  await expect(goal).toHaveAttribute('data-target', 'session-2');
  for (const [i, id] of [2, 4, 5, 1].entries()) {
    await step(page, 'traces', `session-${id}`);
    await expect(goal).toContainText(`(${i + 1} de 5)`);
  }
  await p.shot('3b-rastro');
  await step(page, 'traces', 'session-3');
  const d = page.getByTestId('story-dialogue');
  await expect(d).toBeVisible();
  for (let i = 0; i < 8 && !(await d.innerText()).includes('Soy Eco'); i++) {
    await page.keyboard.press('e');
    await page.waitForTimeout(80);
  }
  await expect(d).toContainText('Soy Eco');
  await p.shot('4-eco');
  await talk(page);
  const end = page.getByTestId('story-finale');
  await expect(end).toBeVisible();
  await expect(end).toContainText('Calle del Eco');
  await p.shot('5-final');
  for (const [w, h] of [
    [844, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(250);
    const b = page.getByTestId('finale-continue');
    await b.scrollIntoViewIfNeeded();
    await expect(b).toBeInViewport();
    expect(await end.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    await page.screenshot({ path: `${OUT}/h-final-${w}.png` });
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.getByTestId('finale-balcony').click();
  const bye = page.getByTestId('story-dialogue');
  await expect(bye).toContainText('Desde aquí se ve toda');
  await p.shot('6-balcon');
  await talk(page);
  await expect(page.getByTestId('apartment-title')).toHaveText('El balcón compartido');
  // La calle ya no es la misma: tiene nombre, luz y a Eco, que abre algo nuevo.
  await page.getByTestId('leave-apartment').click();
  await expect(page.locator('.scene-label')).toContainText('Calle del Eco');
  await page.waitForTimeout(1500);
  await p.shot('6-calle');
  await page.getByTestId('quest-journal').click();
  await page.getByTestId('route-alerts').click();
  const alerts = page.getByTestId('alerts');
  for (let n = 0; n < 5; n++) {
    await expect(page.getByTestId('alert-text')).toBeVisible();
    await page.getByTestId(n % 2 ? 'alert-pass' : 'alert-wake').press('Enter');
    await expect(page.getByTestId('alert-why')).toBeVisible();
    if (!n) await p.shot('6b-avisos');
    await page.getByTestId('alert-next').press('Enter');
  }
  await expect(page.getByTestId('alerts-again')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(alerts).toHaveCount(0);
  // El final queda guardado, se puede repetir y no sale solo otra vez.
  await page.waitForTimeout(4000);
  await page.reload();
  await expect(page.locator('.connection')).toHaveText('CONECTADO', { timeout: 15000 });
  await expect(end).toHaveCount(0);
  const saved = await page.evaluate(async () => {
    const s = JSON.parse(localStorage.getItem('nullcity-auth-v1')!);
    return Object.keys(JSON.parse(localStorage.getItem(`nullcity:datavault:narrative:${s.playerId}`)!));
  });
  expect(saved).toContain('final-1');
  await page.getByTestId('quest-journal').click();
  await expect(page.getByTestId('route-map')).toContainText('Terminaste la historia');
  await p.shot('7-ruta');
  await expect(page.getByTestId('route-session')).toHaveText('Ver el final otra vez');
  await page.getByTestId('route-cifrado').click();
  await expect(page.getByTestId('route-play')).toHaveText('Repetirla');
  await page.getByTestId('route-session').click();
  await talk(page);
  await expect(end).toBeVisible();
});

test('en pareja, lo que resuelve una persona en la misma parte le sirve a la otra; la propia no', async ({
  browser,
}) => {
  test.setTimeout(150000);
  const ca = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
    cb = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
    a = await ca.newPage(),
    b = await cb.newPage();
  try {
    await create(a, 'Raven');
    await a.getByTestId('room-code').click();
    const room = await a.getByTestId('city-room-code').innerText(),
      token = await a.getByTestId('invite-token').innerText();
    await a
      .getByRole('dialog', { name: 'Invitación privada' })
      .getByRole('button', { name: '×' })
      .click({ force: true });
    await b.goto('/?e2e-canvas');
    await b.getByTestId('join-game-menu').click();
    await b.getByTestId('player-name').fill('Vesper');
    await b.getByTestId('join-invitation').fill(`${room} ${token}`);
    await b.getByTestId('join-game').click();
    await b.getByTestId('recovery-dismiss').click({ force: true });
    await b.getByTestId('intro-continue').click({ force: true });
    await expect(a.getByTestId('peer-status')).toContainText('PAREJA EN LÍNEA');
    for (const p of [a, b]) {
      await seed(p, 'huellas');
      await p.getByTestId('quest-journal').click();
      await p.getByTestId('route-session').click();
      await talk(p);
    }
    // Una mira tres pisadas y a la otra también le cuentan.
    for (const n of [1, 2, 3]) await use(a, `session-${n}`, 'traces');
    await expect(a.getByTestId('story-objective')).toHaveAttribute('data-target', 'terminal');
    await expect(b.getByTestId('story-objective')).toHaveAttribute('data-target', 'terminal');
    for (const p of [a, b]) {
      await use(p, 'terminal', 'traces');
      await p.getByTestId('session-skip').press('Enter');
    }
    await a
      .getByTestId('session-sql')
      .fill("SELECT action, logged_at FROM events WHERE source = 'panel' ORDER BY logged_at LIMIT 1");
    await a.getByTestId('session-sql').press('Enter');
    for (const p of [a, b]) await expect(p.getByTestId('session-say')).toHaveClass(/win/, { timeout: 60000 });
    await expect(b.getByTestId('session-say')).toContainText('entre los dos');
    await b.screenshot({ path: `${OUT}/pareja-parada.png` });
    for (const p of [a, b]) await p.getByTestId('session-next').press('Enter');
    await b.getByTestId('session-option-2').press('Enter');
    await expect(a.getByTestId('session-say')).toContainText('entre los dos');
    for (const p of [a, b]) await p.getByTestId('session-next').press('Enter');
    await use(b, 'session-2', 'traces');
    await expect(a.getByTestId('session-card')).toContainText('entre los dos');
    for (const p of [a, b]) await use(p, 'terminal', 'traces');
    await a.getByTestId('session-option-2').press('Enter');
    await expect(b.getByTestId('session-say')).toContainText('entre los dos');
    for (const p of [a, b]) await p.getByTestId('session-next').press('Enter');
    // La pregunta propia es de cada quien.
    await a
      .getByTestId('session-sql')
      .fill("SELECT logged_at, action FROM events WHERE source = 'panel' ORDER BY logged_at");
    await a.getByTestId('session-sql').press('Enter');
    await expect(a.getByTestId('session-say')).toHaveClass(/win/, { timeout: 60000 });
    await b.waitForTimeout(1500);
    await expect(b.getByTestId('session-say')).not.toHaveClass(/win/);
  } finally {
    await ca.close();
    await cb.close();
  }
});
