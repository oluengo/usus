// USU-015: Ajustes por bloques (el mismo orden en Usus, Wavestr, Tansu y Mimamori) y aviso de versiones nuevas (solo APK)
import { test, expect } from "@playwright/test";
import { openApp, nav, ls, VERSION } from "./helpers.mjs";

const ORDER = ["entreno", "avisos", "menu", "ia", "perfil", "datos", "general", "nostr", "updates", "privacidad", "acerca"];
const noHScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
/* APK simulado: UsusTimer con el permiso (ask) y la notificación de versión nueva (update) */
const APK = shown => { window.__up = []; window.__ask = 0; window.Capacitor = { isNativePlatform: () => true, Plugins: { UsusTimer: {
  show: async () => {}, hide: async () => {}, addListener: () => {},
  ask: async () => { window.__ask++; return { granted: shown }; },
  update: async o => { window.__up.push(o); return { shown }; } } } }; };
/* api.github.com simulado: «new» (hay una nueva), «ok» (al día) u «off» (sin conexión) */
async function gh(page, st) {
  st.n = 0; st.urls = [];
  await page.route("https://api.github.com/**", r => {
    st.n++; st.urls.push(r.request().url());
    if (st.mode === "off") return r.abort();
    const v = st.mode === "new" ? (st.v || "3.99.0") : VERSION;
    return r.fulfill({ contentType: "application/json", body: JSON.stringify(st.beta ? { name: `Usus Beta ${v}`, tag_name: "usus-beta", html_url: "https://github.com/oluengo/usus/releases/tag/usus-beta" } : { name: `Usus ${v}`, tag_name: `v${v}`, html_url: `https://github.com/oluengo/usus/releases/tag/v${v}` }) });
  });
}

test("Ajustes: índice por bloques en el orden común, a 320 px; la web sin aviso de versiones (USU-015)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const st = { mode: "new" }; await gh(page, st);
  const errors = await openApp(page, {});
  await nav(page, "data");
  expect(await page.locator("[data-stab]").evaluateAll(b => b.map(x => x.dataset.stab))).toEqual(ORDER);
  const blocks = page.locator(".slist .sblk");
  await expect(blocks).toHaveCount(6);
  await expect(blocks.first()).toHaveClass(/hl/);                                           // lo propio de Usus, destacado
  expect(await blocks.nth(0).locator("[data-stab]").evaluateAll(b => b.map(x => x.dataset.stab))).toEqual(["entreno", "avisos", "menu", "ia", "perfil", "datos"]);
  for (const k of ORDER) await expect(page.locator(`[data-stab="${k}"] small`)).not.toBeEmpty();   // título y resumen
  await expect(page.locator('[data-stab="updates"] small')).toContainText("se actualiza sola");
  expect(await noHScroll(page)).toBe(true);
  // Cada pantalla, sin scroll horizontal; lo de cada bloque en su sitio
  for (const k of ORDER) { await nav(page, "data"); await page.locator(`[data-stab="${k}"]`).click(); await expect(page.locator(".sdet")).toBeVisible(); expect(await noHScroll(page), k).toBe(true); }
  await nav(page, "data"); await page.locator('[data-stab="menu"]').click(); await expect(page.locator('[data-ffold="al"]')).toBeVisible();
  await nav(page, "data"); await page.locator('[data-stab="ia"]').click(); await expect(page.locator("#ap_injuries, .aiform").first()).toBeVisible();
  await nav(page, "data"); await page.locator('[data-stab="datos"]').click();
  await expect(page.locator('[data-act="exp-all"]')).toBeVisible(); await expect(page.locator('[data-act^="ns-bk"], [data-act="ns-go-set"]')).toHaveCount(0);
  await nav(page, "data"); await page.locator('[data-stab="nostr"]').click();
  await expect(page.locator("#nsBunker")).toBeVisible(); await expect(page.locator(".sdet")).toContainText("Relés"); await expect(page.locator(".nsrel li")).toHaveCount(0);   // sin cuenta, ningún relé
  await expect(page.locator(".sdet")).toContainText("Con tu cuenta conectada, Usus usa tus relés");
  await expect(page.locator('.sdet [data-act="ns-go-set"]')).toBeVisible();                // la copia en Nostr, en la misma pantalla
  // General: idioma (del dispositivo · es / ca / en) y tema
  await nav(page, "data"); await page.locator('[data-stab="general"]').click();
  expect(await page.locator("#langSel option").evaluateAll(o => o.map(x => x.value))).toEqual(["auto", "es", "ca", "en"]);
  await expect(page.locator("[data-theme-set]")).toHaveCount(4);
  await page.locator("#langSel").selectOption("en"); await expect(page.locator(".sdh")).toHaveText("General");
  expect(await ls(page, "wk.lang")).toBe("en");
  await page.locator("#langSel").selectOption("auto");
  expect(await ls(page, "wk.lang")).toBe(null); await expect(page.locator("#langSel")).toHaveValue("auto");
  // Actualizaciones en la web: sin selector, la versión y «La web se actualiza sola»
  await nav(page, "data"); await page.locator('[data-stab="updates"]').click();
  await expect(page.locator('[data-act="upd-on"], [data-act="upd-check"]')).toHaveCount(0);
  await expect(page.locator(".sdet")).toContainText(`Usus ${VERSION}`); await expect(page.locator(".sdet")).toContainText("La web se actualiza sola.");
  // Privacidad: la promesa y a qué se conecta
  await nav(page, "data"); await page.locator('[data-stab="privacidad"]').click();
  await expect(page.locator(".ppromise")).toHaveText("Sin Nostr ni avisos de actualización, Usus no se conecta a nada.");
  await expect(page.locator(".sdet")).toContainText("A qué se conecta"); await expect(page.locator(".sdet")).toContainText("Usus no se conecta a ninguna IA");
  // Acerca de: versión y novedades, código y licencia, apoyar al creador
  await nav(page, "data"); await page.locator('[data-stab="acerca"]').click();
  await expect(page.locator(".sdet")).toContainText("Apoyar al creador ⚡"); await expect(page.locator('.sdet [data-act="about-repo"]')).toBeVisible();
  await page.waitForTimeout(2500);
  expect(st.n).toBe(0);                                                                     // la web nunca mira GitHub
  expect(errors).toEqual([]);
});

test("Ajustes: el bloque de Usus sale plegado con lo que hay dentro, se abre al tocarlo y se recuerda (3.17.1)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const errors = await openApp(page, { data: { "wk.setFold": null } });
  await nav(page, "data");
  const f = page.locator(".sblk.hl .sfold");
  await expect(f).toHaveAttribute("aria-expanded", "false");
  await expect(f).toHaveText("▸Usus · Entreno · Avisos del entreno · Menú y comidas · Análisis con IA · Perfil · Datos y copias");
  expect(await page.locator("[data-stab]").evaluateAll(b => b.map(x => x.dataset.stab))).toEqual(["general", "nostr", "updates", "privacidad", "acerca"]);
  expect(await noHScroll(page)).toBe(true);
  await f.click();
  await expect(f).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".sblk.hl [data-stab]")).toHaveCount(6);
  expect(await ls(page, "wk.setFold")).toBe(true);
  await page.reload(); await nav(page, "data");
  await expect(page.locator(".sblk.hl .sfold")).toHaveAttribute("aria-expanded", "true");   // la app recuerda que lo dejaste abierto
  await page.locator(".sblk.hl .sfold").click(); await expect(page.locator(".sblk.hl [data-stab]")).toHaveCount(0);
  await page.reload(); await nav(page, "data"); await expect(page.locator(".sblk.hl .sfold")).toHaveAttribute("aria-expanded", "false");
  expect(errors).toEqual([]);
});

test("APK: pregunta de la primera vez, selector y «Buscar ahora» con sus tres resultados (USU-015)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.addInitScript(APK, true);
  const st = { mode: "ok" }; await gh(page, st);
  const errors = await openApp(page, { data: { "wk.updAsked": false } });
  const m = page.locator(".modal:has(#uaT)");
  await expect(m).toBeVisible(); await expect(m.locator("#uaT")).toHaveText("¿Te aviso de versiones nuevas?");
  await expect(m).toContainText("Usus miraría GitHub una vez al día, al abrirla. Se puede cambiar en Ajustes › Actualizaciones.");
  await m.locator('.row [data-act="upd-ask-no"]').click();
  await expect(m).toHaveCount(0);
  expect([await ls(page, "wk.updAsked"), await ls(page, "wk.updOn")]).toEqual([true, false]);
  await page.waitForTimeout(2500); expect(st.n).toBe(0);                                     // con No, no mira nada
  await page.reload(); await page.waitForTimeout(500); await expect(page.locator(".modal:has(#uaT)")).toHaveCount(0);   // una sola vez
  // Ajustes › Actualizaciones: selector en No, el aviso de privacidad y la versión instalada
  await nav(page, "data"); await expect(page.locator('[data-stab="updates"] small')).toContainText("Sin avisos");
  await page.locator('[data-stab="updates"]').click();
  await expect(page.locator('[data-act="upd-off"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".sdet")).toContainText("Con el aviso activado, Usus se conecta a GitHub (api.github.com) para ver si hay versión nueva. No envía ningún dato tuyo.");
  await expect(page.locator(".sdet")).toContainText(`Versión instalada: ${VERSION} · canal estable`);
  await expect(page.locator(".sdet")).toContainText("Actualizar con Zapstore");          // lo que ya había, en su bloque
  // «Buscar ahora» funciona con el selector en No
  await page.locator('[data-act="upd-check"]').click();
  await expect(page.locator(".updres")).toHaveText(`Estás al día (${VERSION}).`);
  st.mode = "off"; await page.locator('[data-act="upd-check"]').click();
  await expect(page.locator(".updres")).toHaveText("Sin conexión. Prueba más tarde.");
  st.mode = "new"; await page.locator('[data-act="upd-check"]').click();
  await expect(page.locator(".updres")).toContainText("Hay una versión nueva: 3.99.0");
  await expect(page.locator(".updres a")).toHaveText("Ver y descargar ↗");
  await expect(page.locator(".updres a")).toHaveAttribute("href", "https://github.com/oluengo/usus/releases/tag/v3.99.0");
  expect(st.n).toBe(3); expect(st.urls[0]).toBe("https://api.github.com/repos/oluengo/usus/releases/latest");
  expect(await page.evaluate(() => window.__up.length)).toBe(0);                            // «Buscar ahora» no notifica
  expect(await noHScroll(page)).toBe(true);
  // Sí: pide el permiso, mira una vez y avisa con una notificación (una vez por versión)
  await page.locator('[data-act="upd-on"]').click();
  await expect(page.locator('[data-act="upd-on"]')).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => window.__ask)).toBe(1);
  await expect.poll(() => page.evaluate(() => window.__up.length)).toBe(1);
  expect(await page.evaluate(() => window.__up[0])).toMatchObject({ title: "Usus 3.99.0 disponible", text: `Tienes la ${VERSION}. Toca para ver las novedades y descargarla.`, url: "https://github.com/oluengo/usus/releases/tag/v3.99.0" });
  expect(st.n).toBe(4);
  await nav(page, "train"); await expect(page.getByText("Usus 3.99.0 disponible")).toHaveCount(0);   // con la notificación, nada en Hoy
  await page.reload(); await page.waitForTimeout(2500);
  expect(st.n).toBe(4);                                                                     // como mucho una vez al día
  expect(errors).toEqual([]);
});

test("APK: sin permiso de notificaciones, el aviso sale en Hoy y en Ajustes; «Sí, avísame» desde la pregunta (USU-015)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.addInitScript(APK, false);
  const st = { mode: "new" }; await gh(page, st);
  const errors = await openApp(page, { data: { "wk.updAsked": false } });
  await page.locator('[data-act="upd-ask-yes"]').click();
  expect([await ls(page, "wk.updAsked"), await ls(page, "wk.updOn")]).toEqual([true, true]);
  await expect.poll(() => page.evaluate(() => window.__up.length)).toBe(1);
  const b = page.locator(".prow", { hasText: "Usus 3.99.0 disponible" });
  await expect(b).toBeVisible(); await expect(b).toContainText(`Tienes la ${VERSION}.`);
  await expect(b.locator("a")).toHaveAttribute("href", "https://github.com/oluengo/usus/releases/tag/v3.99.0");
  expect(await noHScroll(page)).toBe(true);
  await nav(page, "data"); await expect(page.locator('[data-stab="updates"] small')).toHaveText("Hay una versión nueva: 3.99.0");
  await page.locator('[data-stab="updates"]').click(); await expect(page.locator(".updres")).toContainText("Hay una versión nueva: 3.99.0");
  await nav(page, "train"); await b.locator('[data-act="upd-x"]').click(); await expect(b).toHaveCount(0);   // «Ahora no»
  expect(errors).toEqual([]);
});

test("APK beta: compara con la release «usus-beta» y su número de compilación (USU-015)", async ({ page }) => {
  await page.addInitScript(() => { window.USUS_BETA = true; window.USUS_BETA_N = 150; });
  await page.addInitScript(APK, true);
  const st = { mode: "new", beta: true, v: `${VERSION}-beta.150` }; await gh(page, st);
  const errors = await openApp(page, {});
  await nav(page, "data"); await page.locator('[data-stab="updates"]').click();
  await expect(page.locator(".sdet")).toContainText(`Versión instalada: ${VERSION}-beta.150 · canal beta`);
  await page.locator('[data-act="upd-check"]').click();
  await expect(page.locator(".updres")).toHaveText(`Estás al día (${VERSION}-beta.150).`);
  expect(st.urls[0]).toBe("https://api.github.com/repos/oluengo/usus/releases/tags/usus-beta");
  st.v = `${VERSION}-beta.152`; await page.locator('[data-act="upd-check"]').click();
  await expect(page.locator(".updres")).toContainText(`Hay una versión nueva: ${VERSION}-beta.152`);
  await expect(page.locator(".updres a")).toHaveAttribute("href", "https://github.com/oluengo/usus/releases/tag/usus-beta");
  expect(errors).toEqual([]);
});

/* «Actualizar a X» dentro de la app (como Mimamori): UsusUpdate simulado */
const UPD = () => { window.__can = true; window.__set = 0; window.__inst = []; window.__res = { ok: true }; window.__lis = {}; window.__open = false;
  window.Capacitor = { isNativePlatform: () => true, Plugins: {
    UsusTimer: { show: async () => {}, hide: async () => {}, addListener: () => {}, ask: async () => ({ granted: true }), update: async () => ({ shown: true }) },
    UsusUpdate: { addListener: (n, f) => { window.__lis[n] = f; }, pending: async () => ({ open: window.__open }), canInstall: async () => ({ ok: window.__can }),
      settings: async () => { window.__set++; }, install: async o => { window.__inst.push(o); window.__lis.progress?.({ p: 42 }); await new Promise(r => setTimeout(r, 300)); return window.__res; } } } }; };
const REL = { name: "Usus 3.99.0", tag_name: "v3.99.0", html_url: "https://github.com/oluengo/usus/releases/tag/v3.99.0",
  assets: [{ name: "usus-3.99.0.apk", size: 3828744, digest: "sha256:" + "ab".repeat(32), browser_download_url: "https://github.com/oluengo/usus/releases/download/v3.99.0/usus-3.99.0.apk" }] };
async function ghRel(page) { await page.route("https://api.github.com/**", r => r.fulfill({ contentType: "application/json", body: JSON.stringify(REL) })); }
async function toSheet(page) {
  await nav(page, "data"); await page.locator('[data-stab="updates"]').click(); await page.locator('[data-act="upd-check"]').click();
  await page.locator('.updres [data-act="upd-open"]').click();
  return page.locator(".modal:has(#usT)");
}

test("Actualizar dentro de la app: antes de empezar, novedades, tamaño y los 4 pasos; firma igual, sigue (USU-015)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.addInitScript(UPD); await ghRel(page);
  const errors = await openApp(page, {});
  const m = await toSheet(page);
  await expect(m.locator("#usT")).toHaveText("Actualizar a 3.99.0");
  await expect(m.locator('a[href="https://github.com/oluengo/usus/releases/tag/v3.99.0"]')).toHaveText("Novedades de la 3.99.0 ↗");
  await expect(m).toContainText("Tamaño: 3,7 MB");
  await expect(m.locator(".updsteps li")).toHaveText([/descarga desde GitHub \(mejor con wifi\)/, /comprueba la firma/, /Instalar apps desconocidas/, /Confirmas en Android. Tus datos se conservan./]);
  await expect(m).toContainText("Vale aunque la instalaras desde Zapstore u Obtainium: es el mismo APK y la misma firma.");
  await expect(m.locator(".row button")).toHaveText(["Ahora no", "Actualizar"]);
  expect(await noHScroll(page)).toBe(true);
  await m.locator('[data-act="upd-go"]').click();
  await expect(m.locator(".updprog")).toBeVisible(); await expect(m.locator("#updPct")).toHaveText("Descargando… 42 %");
  expect(await page.evaluate(() => window.__inst)).toEqual([{ url: REL.assets[0].browser_download_url, sha256: "ab".repeat(32) }]);
  await expect(m).toContainText("Firma comprobada. Confirma la instalación en Android.");
  expect(await page.evaluate(() => window.__set)).toBe(0);                                 // con el permiso ya dado, no abre ajustes
  expect(errors).toEqual([]);
});

test("Actualizar: firma distinta, se para; sin conexión, se puede reintentar (USU-015)", async ({ page }) => {
  await page.addInitScript(UPD); await ghRel(page);
  const errors = await openApp(page, {});
  await page.evaluate(() => { window.__res = { ok: false, err: "sign" }; });
  let m = await toSheet(page);
  await m.locator('[data-act="upd-go"]').click();
  await expect(m.locator(".upderr")).toHaveText("La firma no coincide. No se instala.");
  await expect(m.locator('[data-act="upd-go"]')).toHaveCount(0);                            // no se reintenta
  await m.locator('.row [data-act="upd-close"]').click(); await expect(m).toHaveCount(0);
  await page.evaluate(() => { window.__res = { ok: false, err: "net" }; });
  await page.locator('.updres [data-act="upd-open"]').click(); m = page.locator(".modal:has(#usT)");
  await m.locator('[data-act="upd-go"]').click();
  await expect(m.locator(".upderr")).toHaveText("Sin conexión. Prueba más tarde.");
  await page.evaluate(() => { window.__res = { ok: true }; });
  await m.locator('[data-act="upd-go"]').click();                                           // Reintentar
  await expect(m).toContainText("Confirma la instalación en Android.");
  expect(await page.evaluate(() => window.__inst.length)).toBe(3);
  expect(errors).toEqual([]);
});

test("Actualizar: sin permiso, lo explica y abre los ajustes de Android; al volver con él, sigue (USU-015)", async ({ page }) => {
  await page.addInitScript(UPD); await ghRel(page);
  const errors = await openApp(page, {});
  await page.evaluate(() => { window.__can = false; });
  const m = await toSheet(page);
  await m.locator('[data-act="upd-go"]').click();
  await expect(m).toContainText("Android necesita que actives «Instalar apps desconocidas» para Usus");
  expect(await page.evaluate(() => window.__set)).toBe(1);
  expect(await page.evaluate(() => window.__inst.length)).toBe(0);
  await m.locator('[data-act="upd-perm"]').click(); expect(await page.evaluate(() => window.__set)).toBe(2);
  await page.evaluate(() => { window.__can = true; document.dispatchEvent(new Event("visibilitychange")); });
  await expect(m).toContainText("Confirma la instalación en Android.");
  expect(await page.evaluate(() => window.__inst.length)).toBe(1);
  expect(errors).toEqual([]);
});

test("Actualizar: al tocar la notificación, Usus abre «Actualizar a X» (USU-015)", async ({ page }) => {
  await page.addInitScript(UPD); await page.addInitScript(() => { window.__open = true; });
  const errors = await openApp(page, { data: { "wk.updFound": { v: "3.99.0", url: REL.html_url, apk: REL.assets[0].browser_download_url, size: 3828744, sha: "" } } });
  await expect(page.locator("#usT")).toHaveText("Actualizar a 3.99.0");
  await page.locator('.modal [data-act="upd-close"]').first().click();
  // Y el aviso en Hoy (sin permiso de notificaciones) también lleva a «Actualizar a X»
  await page.evaluate(() => { const k = Object.keys(localStorage).find(k => k.endsWith("wk.updFound")); const f = JSON.parse(localStorage[k]); f.inApp = true; localStorage[k] = JSON.stringify(f); });
  await nav(page, "data"); await nav(page, "train");
  await page.locator('.prow [data-act="upd-open"]').click(); await expect(page.locator("#usT")).toHaveText("Actualizar a 3.99.0");
  expect(errors).toEqual([]);
});
