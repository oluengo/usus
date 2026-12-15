// Diario → Menú de la semana: pregunta para la IA, pegar el JSON, seguimiento (✓ ✗ ⇄ y motivo), lista de la compra y análisis
import { createRequire } from "node:module"; const require = createRequire(import.meta.url);
import { test, expect } from "@playwright/test";
import { openApp, nav, ls } from "./helpers.mjs";
import { writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const pad = n => String(n).padStart(2, "0"), key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
/* USU-011: el plato se edita en su ficha («✎ Editar» → Guardar) */
async function setDish(page, id, name, ing) {
  await page.locator(`[data-med="${id}"]`).click(); await page.fill("#medName", name);
  if (ing !== undefined) await page.fill("#medIng", ing);
  await page.locator('[data-act="med-save"]').click();
}
/* USU-013: lo que se comió en su lugar va plegado en «Añadir qué» */
async function swText(page, id, t) {
  await page.locator(`.mmeal:has([data-msw="${id}"]) details.mwhat > summary`).click(); await page.fill(`[data-msw="${id}"]`, t);
}
function aiMenu() {
  const m = monday(), days = Array.from({ length: 7 }, (_, i) => { const d = new Date(m); d.setDate(m.getDate() + i);
    return { date: key(d), train: i % 2 === 0, meals: { b: { name: "Avena con fruta " + i, time: 5, ingredients: ["40 g avena", "1 plátano"], steps: ["Mezcla", "Sirve"] },
      l: { name: "Lentejas " + i, time: 30, ingredients: ["80 g lentejas"], steps: ["Cuece"] }, s: { name: "Yogur", time: 2, ingredients: ["1 yogur"], steps: ["Abre"] },
      d: { name: "Tortilla " + i, time: 15, ingredients: ["2 huevos"], steps: ["Bate", "Cuaja"] } } }; });
  return "Aquí tienes tu menú:\n```json\n" + JSON.stringify({ app: "usus", kind: "menu", version: 1, start: key(m), people: 2, days,
    shopping: [{ group: "Fruta y verdura", items: ["7 plátanos", "1 kg tomates"] }, { group: "Despensa", items: ["500 g lentejas"] }], tips: ["Cuece lentejas para dos días."] }) + "\n```";
}
test("menú: crear con la IA, seguir la semana, compra y análisis", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = await openApp(page, { data: { "wk.food": { al: ["lactosa"], diet: "todo", goals: ["prot"], no: "setas" } } });
  await nav(page, "diary"); await page.locator('[data-dsh="menu"]').click();
  await page.locator('[data-act="menu-ppl+"]').click(); await page.locator('[data-mtime="30"]').click();
  await page.locator('[data-act="menu-copy"]').click();
  const q = await page.evaluate(() => navigator.clipboard.readText());
  for (const x of ["Comensales: 2", "30 min", "lactosa", "No me gusta: setas", "más proteína", "\"kind\":\"menu\"", "exactamente 7"]) expect(q).toContain(x);
  await page.evaluate(t => navigator.clipboard.writeText(t), aiMenu());
  await page.locator('[data-act="menu-clip"]').click();
  await expect(page.locator("#toast")).toContainText("Menú guardado");
  const today = (new Date().getDay() + 6) % 7;
  await expect(page.locator(`[data-mday="${today}"]`)).toHaveAttribute("aria-selected", "true");   // abre en hoy
  // ✓ comido → pasa a Comidas del día; ⇄ cambiado con motivo
  await page.locator(`[data-mst="${today}:l:ok"]`).click();
  await page.locator(`[data-mst="${today}:d:sw"]`).click(); await swText(page, `${today}:d`, "Pizza");
  await page.locator(`[data-mwhy="${today}:d:tiempo"]`).click();
  const k = key(new Date()), dy = (await ls(page, "wk.diary"))[k];
  expect(dy.meals).toEqual({ l: `Lentejas ${today}`, d: "Pizza" });
  // Cambiar un plato a mano y su receta
  await setDish(page, `${today}:b`, "Tostadas con tomate");
  expect((await ls(page, "wk.menu")).days[today].meals.b.name).toBe("Tostadas con tomate");
  // Compra: marcar, añadir, quitar lo marcado
  await page.locator('[data-mtab="shop"]').click();
  await page.locator('[data-mshop="0:0"]').check(); await expect(page.locator(".mshop").first()).toContainText("7 plátanos");
  await page.fill("#mshopNew", "Pan integral"); await page.locator('[data-act="menu-shop-add"]').click();
  await page.locator('[data-act="menu-shop-clear"]').click();
  const shop = (await ls(page, "wk.menu")).shop;
  expect(shop.flatMap(g => g.items.map(x => x.t))).toEqual(["1 kg tomates", "500 g lentejas", "Pan integral"]);
  // Exportar: Markdown y PDF
  await page.locator('[data-mshop="0:0"]').check();
  let dl = page.waitForEvent("download"); await page.locator('[data-act="menu-shop-md"]').click();
  const md = await (await dl).createReadStream().then(s => new Promise(r => { let t = ""; s.on("data", c => t += c); s.on("end", () => r(t)); }));
  expect(md).toContain("# Lista de la compra"); expect(md).toContain("## Fruta y verdura\n\n- [x] 1 kg tomates"); expect(md).toContain("- [ ] Pan integral");
  dl = page.waitForEvent("download"); await page.locator('[data-act="menu-shop-pdf"]').click();
  const d2 = await dl; expect(d2.suggestedFilename()).toMatch(/\.pdf$/);
  const pdf = await d2.createReadStream().then(s => new Promise(r => { const b = []; s.on("data", c => b.push(c)); s.on("end", () => r(Buffer.concat(b).toString("latin1"))); }));
  expect(pdf.startsWith("%PDF-1.4")).toBe(true); expect(pdf).toContain("(Despensa) Tj"); expect(pdf).toContain("(Pan integral) Tj"); expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
  // Análisis: lleva el seguimiento; «PARA EL PRÓXIMO MENÚ» se guarda y entra en la siguiente pregunta
  await page.locator('[data-mtab="week"]').click();
  await page.locator('[data-act="menu-an-copy"]').click();
  const a = await page.evaluate(() => navigator.clipboard.readText());
  expect(a).toContain(`Lentejas ${today} → ✓`); expect(a).toContain(`Tortilla ${today} → ⇄ Pizza · sin tiempo`);
  await page.evaluate(() => navigator.clipboard.writeText("Bien.\n\n**PARA EL PRÓXIMO MENÚ:** cenas de menos de 15 minutos entre semana."));
  await page.locator('[data-act="menu-an-clip"]').click();
  await expect.poll(() => ls(page, "wk.menuNext")).toBe("cenas de menos de 15 minutos entre semana.");
  await page.locator('[data-act="menu-new"]').click();
  await page.locator('[data-act="menu-copy"]').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("Cambios pedidos tras la semana anterior: cenas de menos de 15 minutos");
  expect(errors).toEqual([]);
});
test("menú a mano y «Apuntar lo del menú» en Comidas", async ({ page }) => {
  const errors = await openApp(page, {});
  await nav(page, "diary"); await page.locator('[data-dsh="menu"]').click();
  await page.locator('[data-act="menu-hand"]').click();
  const today = (new Date().getDay() + 6) % 7;
  await setDish(page, `${today}:b`, "Avena"); await setDish(page, `${today}:l`, "Garbanzos");
  await page.locator('[data-act="dsheet-close"]').first().click();
  await expect(page.locator('[data-dsh="menu"]')).toContainText("Avena · Garbanzos");
  await page.locator('[data-dsh="food"]').click(); await page.locator('[data-act="menu-fill"]').click();
  await expect(page.locator("#fm_b")).toHaveValue("Avena"); await expect(page.locator("#fm_l")).toHaveValue("Garbanzos");
  expect(errors).toEqual([]);
});
test("menú: compartir por enlace y archivo, importar (archivo, Ajustes, Compartir con Usus) y publicar en Nostr", async ({ page, context, browser }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = await openApp(page, {});
  await nav(page, "diary"); await page.locator('[data-dsh="menu"]').click();
  await page.evaluate(t => navigator.clipboard.writeText(t), aiMenu()); await page.locator('[data-act="menu-clip"]').click();
  const today = (new Date().getDay() + 6) % 7;
  await page.locator(`[data-mst="${today}:l:ok"]`).click();                                   // el seguimiento no viaja
  // Archivo .json
  let dl = page.waitForEvent("download"); await page.locator('[data-act="menu-sh-file"]').click();
  const file = await (await dl).path(); const j = JSON.parse(require("node:fs").readFileSync(file, "utf8"));
  expect(j.kind).toBe("menu"); expect(j.days).toHaveLength(7); expect(JSON.stringify(j)).not.toContain('"st"');
  // Enlace (#m=): en otro móvil, abrirlo añade el menú
  await page.evaluate(() => { navigator.share = async d => { window.__sh = d; }; });
  await page.locator('[data-act="menu-sh-link"]').click();
  await expect.poll(() => page.evaluate(() => window.__sh?.url || "")).toContain("#m=");
  const link = await page.evaluate(() => window.__sh.url);
  const p2 = await context.newPage(); const e2 = await openApp(p2, {});
  await p2.goto(link.slice(link.indexOf("http"))); await p2.waitForTimeout(800);
  await expect.poll(async () => ((await ls(p2, "wk.menu")) || {}).days?.length).toBe(7);
  await expect(p2.locator(".mmeal .mname", { hasText: "Lentejas" })).toHaveCount(1);
  expect(e2).toEqual([]);
  // Archivo en Ajustes → Importar (otro perfil vacío) y Compartir con Usus (la respuesta de la IA tal cual)
  const p3 = await context.newPage(); await openApp(p3, {});
  await p3.evaluate(t => window.ususReceive(t), aiMenu());
  await expect.poll(async () => ((await ls(p3, "wk.menu")) || {}).days?.length).toBe(7);
  const p4 = await context.newPage(); await openApp(p4, {});
  await nav(p4, "data"); await p4.locator('[data-stab="datos"]').click();
  await p4.locator("#impFile").setInputFiles(file);
  await expect.poll(async () => ((await ls(p4, "wk.menu")) || {}).days?.length).toBe(7);
  // Markdown y PDF de la semana
  dl = page.waitForEvent("download"); await page.locator('[data-act="menu-sh-md"]').click();
  const md = require("node:fs").readFileSync(await (await dl).path(), "utf8"); expect(md).toContain("# Menú de la semana"); expect(md).toContain("### Comida: Lentejas"); expect(md).toContain("## Lista de la compra");
  dl = page.waitForEvent("download"); await page.locator('[data-act="menu-sh-pdf"]').click();
  expect(require("node:fs").readFileSync(await (await dl).path(), "latin1").startsWith("%PDF")).toBe(true);
  // Nostr sin cuenta: lleva a conectarla
  await page.locator('[data-act="menu-sh-nostr"]').click();
  await expect(page.locator('[data-act="ns-connect"]')).toBeVisible();
  expect(errors).toEqual([]);
});
test("ayuno intermitente: en el perfil, en el menú (ventana, seguimiento y análisis) y en Comidas", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = await openApp(page, {});
  await nav(page, "data"); await page.locator('[data-stab="perfil"]').click();
  await page.locator('[data-ffold="fast"] summary').click(); await page.locator('[data-fastt="16:8"]').click();
  await expect(page.locator('[data-ffold="fast"]')).toHaveAttribute("open", "");               // sigue abierto
  await page.fill("#fastFrom", "13:00"); await page.locator("#fastFrom").dispatchEvent("change");
  await expect(page.locator('[data-fsum="fast"]')).toContainText("16:8 · 13:00–21:00");
  expect((await ls(page, "wk.food")).fast).toEqual({ type: "16:8", from: "13:00", days: "all" });
  // La pregunta del menú lleva la ventana y sus reglas
  await nav(page, "diary"); await page.locator('[data-dsh="menu"]').click();
  await page.locator('[data-act="menu-copy"]').click();
  const q = await page.evaluate(() => navigator.clipboard.readText());
  for (const x of ["Ayuno intermitente: 16:8. Ventana para comer: de 13:00 a 21:00. Días con ayuno: todos.", "TODAS las comidas dentro de la ventana", "\"fasting\":{\"type\":\"16:8\"", "\"fast\":true"]) expect(q).toContain(x);
  // Menú de la IA con ayuno: sin desayuno, hora de cada comida
  const j = JSON.parse(aiMenu().replace(/^[^{]*/, "").replace(/```\s*$/, ""));
  j.days.forEach(d => { d.fast = true; d.window = { from: "13:00", to: "21:00" }; d.meals.b.name = ""; d.meals.l.at = "13:15"; });
  await page.evaluate(t => navigator.clipboard.writeText(t), JSON.stringify(j)); await page.locator('[data-act="menu-clip"]').click();
  const today = (new Date().getDay() + 6) % 7;
  await expect(page.locator(`[data-mfwin="${today}:from"]`)).toHaveValue("13:00"); await expect(page.locator(`[data-mfwin="${today}:to"]`)).toHaveValue("21:00");
  await expect(page.locator(`.mempty [data-med="${today}:b"]`)).toHaveCount(1);              // el hueco vacío, en una línea
  await expect(page.locator(`.mmeal:has([data-med="${today}:l"])`)).toContainText("13:15");
  await page.locator(`[data-fst="${today}:ok"]`).click();
  await expect(page.locator(".mfast")).toHaveClass(/st-ok/);                        // USU-003: en verde, como los platos
  expect(await page.locator(`[data-fst="${today}:ok"]`).evaluate(e => getComputedStyle(e).borderColor)).not.toBe(await page.locator(`[data-fst="${today}:no"]`).evaluate(e => getComputedStyle(e).borderColor));
  await page.locator(`[data-fst="${today}:no"]`).click();
  await expect(page.locator(".mfast")).toHaveClass(/st-no/); await page.fill(`[data-fbat="${today}"]`, "11:30"); await page.locator(`[data-fbat="${today}"]`).dispatchEvent("change");
  await page.locator(`[data-fbr="${today}:hambre"]`).click();
  await page.locator('[data-act="menu-an-copy"]').click();
  const a = await page.evaluate(() => navigator.clipboard.readText());
  expect(a).toContain("AYUNO"); expect(a).toMatch(/\(13:00–21:00\): ✗ roto a las 11:30 · hambre/);
  // Comidas: la ventana como referencia y en «¿Qué como?»
  await page.locator('[data-act="dsheet-close"]').first().click(); await page.locator('[data-dsh="food"]').click();
  await expect(page.locator(".fwin")).toContainText("Ayuno 16:8 · comes de 13:00 a 21:00");
  await page.locator(".aiq > summary").click(); await page.locator('[data-act="food-copy"]').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("como solo de 13:00 a 21:00");
  expect(errors).toEqual([]);
});
test("menú de 4 semanas: la IA escribe 2 que se repiten, compra por semanas con despensa, análisis por semana", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = await openApp(page);
  await nav(page, "diary"); await page.locator('[data-dsh="menu"]').click();
  await page.locator('[data-mweeks="4"]').click();
  await expect(page.locator('[data-mweeks="4"]')).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-act="menu-copy"]').click();
  const q = await page.evaluate(() => navigator.clipboard.readText());
  for (const x of ["menú de 4 semanas", "(4 semanas, de lunes a domingo)", "\"weeks\":4", "\"repeat\":true", "exactamente 14", "\"week\":0", "POR SEMANAS"]) expect(q).toContain(x);
  const m = monday(), days = Array.from({ length: 14 }, (_, i) => { const d = new Date(m); d.setDate(m.getDate() + i);
    return { date: key(d), train: false, meals: { b: { name: "Desayuno " + i }, l: { name: "Comida " + i }, s: { name: "" }, d: { name: "Cena " + i } } }; });
  const json = JSON.stringify({ app: "usus", kind: "menu", version: 1, start: key(m), weeks: 4, repeat: true, people: 1, days,
    shopping: [{ week: 0, group: "Despensa", items: ["1 kg arroz"] }, { week: 1, group: "Fruta", items: ["Manzanas"] }, { week: 2, group: "Fruta", items: ["Peras"] }] });
  await page.evaluate(t => navigator.clipboard.writeText(t), json);
  await page.locator('[data-act="menu-clip"]').click();
  await expect(page.locator("#toast")).toContainText("Menú guardado");
  const st = await ls(page, "wk.menu");
  expect(st.days.length).toBe(28);
  expect(st.days[16].meals.l.name).toBe("Comida 2"); expect(st.days[27].meals.d.name).toBe("Cena 13");
  expect(st.shop.map(g => `${g.w}:${g.items[0].t}`)).toEqual(["0:1 kg arroz", "1:Manzanas", "2:Peras", "3:Manzanas", "4:Peras"]);
  // Selector de semana: la 3 enseña sus 7 días
  await page.locator('[data-mw="2"]').click();
  await expect(page.locator("[data-mday]")).toHaveCount(7);
  await expect(page.locator('[data-mday="14"]')).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('.mmeal:has([data-med="14:l"]) .mname')).toHaveText("Comida 0");
  await page.locator('[data-mst="14:l:ok"]').click();
  await expect(page.locator(".wh", { hasText: "Analizar la semana 3" })).toBeVisible();
  await page.locator('[data-act="menu-an-copy"]').click();
  const a = await page.evaluate(() => navigator.clipboard.readText());
  expect(a).toContain("Semana 3 de 4 del menú"); expect(a).toContain("Comida 0 → ✓"); expect(a).not.toContain("Comida 7");
  // Compra por semanas
  await page.locator('[data-mtab="shop"]').click();
  await page.locator('[data-mshw="0"]').click(); await expect(page.locator(".mshop")).toHaveCount(1); await expect(page.locator(".mshop")).toContainText("1 kg arroz");
  await page.locator('[data-mshw="4"]').click(); await expect(page.locator(".mshop")).toContainText("Peras");
  await page.fill("#mshopNew", "Pan"); await page.locator('[data-act="menu-shop-add"]').click();
  expect((await ls(page, "wk.menu")).shop.find(g => g.g === "Otros").w).toBe(4);
  let dl = page.waitForEvent("download"); await page.locator('[data-act="menu-shop-md"]').click();
  const md = await (await dl).createReadStream().then(s => new Promise(r => { let t = ""; s.on("data", c => t += c); s.on("end", () => r(t)); }));
  expect(md).toContain("Semana 4 ·"); expect(md).toContain("- [ ] Peras"); expect(md).not.toContain("arroz");
  // Menú entero en Markdown: un apartado por semana y todas las listas
  await page.locator('[data-mtab="week"]').click();
  dl = page.waitForEvent("download"); await page.locator('[data-act="menu-sh-md"]').click();
  const all = await (await dl).createReadStream().then(s => new Promise(r => { let t = ""; s.on("data", c => t += c); s.on("end", () => r(t)); }));
  for (const x of ["# Menú de 4 semanas", "## Semana 1 ·", "## Semana 4 ·", "### Despensa", "### Semana 2", "- [ ] 1 kg arroz"]) expect(all).toContain(x);
  // El JSON que se comparte lleva las 4 semanas y vuelve a entrar igual
  dl = page.waitForEvent("download"); await page.locator('[data-act="menu-sh-file"]').click();
  const j = JSON.parse(await (await dl).createReadStream().then(s => new Promise(r => { let t = ""; s.on("data", c => t += c); s.on("end", () => r(t)); })));
  expect(j.weeks).toBe(4); expect(j.days.length).toBe(28); expect(j.shopping.filter(g => g.week === 0).length).toBe(1);
  expect(errors).toEqual([]);
});
test("el menú se abre en el día que miras en el Diario (USU-004)", async ({ page }) => {
  const errors = await openApp(page, { clock: new Date("2026-11-26T10:00:00") });      // jueves
  await nav(page, "diary"); await page.locator('[data-dsh="menu"]').click();
  await page.locator('[data-act="menu-hand"]').click();
  await expect(page.locator('[data-mday="3"]')).toHaveAttribute("aria-selected", "true");   // hoy (jueves)
  await page.locator('[data-mday="5"]').click();                                            // miro el sábado en el menú
  await page.locator('[data-act="dsheet-close"]').click(); await page.locator('[data-dsel="2026-11-24"]').click();   // Diario: martes
  await page.locator('[data-dsh="menu"]').click();
  await expect(page.locator('[data-mday="1"]')).toHaveAttribute("aria-selected", "true");   // abre en el martes
  expect(errors).toEqual([]);
});
test("historial de menús: al hacer uno nuevo se guarda el anterior con su seguimiento; copia y resumen para la IA (USU-006)", async ({ page, context, browser }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = await openApp(page, { clock: new Date("2026-11-26T10:00:00") });      // jueves
  await nav(page, "diary"); await page.locator('[data-dsh="menu"]').click();
  await page.locator('[data-act="menu-hand"]').click();
  await setDish(page, "3:l", "Lentejas");
  await page.locator('[data-mst="3:l:sw"]').click(); await swText(page, "3:l", "Pizza"); await page.locator('[data-msw="3:l"]').dispatchEvent("change");
  await page.locator('[data-mwhy="3:l:tiempo"]').click();
  await page.locator('[data-act="menu-new"]').click();   // confirm aceptado (helpers)
  expect(await ls(page, "wk.menu")).toBeNull();
  const h = await ls(page, "wk.menuHist");
  expect(h.length).toBe(1); expect(h[0].start).toBe("2026-11-23"); expect(h[0].days[3].meals.l).toMatchObject({ name: "Lentejas", st: "sw", sw: "Pizza", why: "tiempo" });
  // Resumen para la IA (Comidas y agua): lleva lo marcado
  await page.locator('[data-act="dsheet-close"]').click();
  await nav(page, "stats"); await page.locator('[data-act="ai-open"]').first().click(); await page.locator('[data-act="ai-gen"]').click(); await page.locator('[data-act="ai-copy"]').click();
  const ai = await page.evaluate(() => navigator.clipboard.readText());
  expect(ai).toContain("## Menús: seguimiento por plato"); expect(ai).toContain("2026-11-26 · Comida: Lentejas → ⇄ Pizza · sin tiempo");
  // Copia: el historial va en ella y al restaurarla se une con el que ya hay (por fecha de inicio)
  await page.evaluate(() => { window.__s = []; navigator.canShare = () => true; navigator.share = async d => { window.__s.push(await d.files[0].text()); }; });
  await page.locator('[data-act="ai-close"]').first().click();
  await nav(page, "data"); await page.locator('[data-stab="datos"]').click(); await page.locator('[data-act="exp-all"]').click();
  await expect.poll(() => page.evaluate(() => window.__s.length)).toBe(1);
  const j = JSON.parse(await page.evaluate(() => window.__s[0])); expect(j.menuHist.length).toBe(1);
  const other = { ...j.menuHist[0], start: "2026-11-09", days: j.menuHist[0].days.map((d, i) => ({ ...d, date: `2026-11-${String(9 + i).padStart(2, "0")}` })) };
  const b = await browser.newPage(); await openApp(b, { data: { "wk.menuHist": [other] } });
  const p = join(mkdtempSync(join(tmpdir(), "usus-")), "copia.json"); writeFileSync(p, JSON.stringify(j));
  await nav(b, "data"); await b.locator('[data-stab="datos"]').click(); await b.setInputFiles("#impFile", p); await b.waitForTimeout(500);
  expect((await ls(b, "wk.menuHist")).map(m => m.start)).toEqual(["2026-11-09", "2026-11-23"]);
  expect(errors).toEqual([]);
});
test("recetas del menú: el texto se ve entero, sin redimensionar a mano", async ({ page }) => {
  const errors = await openApp(page, { clock: new Date("2026-11-26T10:00:00") });
  await nav(page, "diary"); await page.locator('[data-dsh="menu"]').click(); await page.locator('[data-act="menu-hand"]').click();
  await setDish(page, "3:l", "Lentejas");
  await page.locator('[data-med="3:l"]').click(); const box = page.locator("#medIng");
  await box.fill(Array.from({ length: 9 }, (_, i) => `Ingrediente ${i + 1} con un nombre bastante largo para que no quepa en una sola línea`).join("\n"));
  const m = await box.evaluate(t => ({ sh: t.scrollHeight, ch: t.clientHeight, rs: getComputedStyle(t).resize }));
  expect(m.sh).toBeLessThanOrEqual(m.ch + 1); expect(m.rs).toBe("none");
  expect(errors).toEqual([]);
});
test("editar el menú de forma sencilla: entreno y ayuno, ficha, mover, duplicar, quitar y compra (USU-011)", async ({ page }) => {
  const errors = await openApp(page, { clock: new Date("2026-11-26T10:00:00") });      // jueves (3)
  await nav(page, "diary"); await page.locator('[data-dsh="menu"]').click(); await page.locator('[data-act="menu-hand"]').click();
  const menu = () => ls(page, "wk.menu"), items = async () => (await menu()).shop.flatMap(g => g.items.map(x => x.t));
  // Cabecera del día: Entreno y Ayuno con un toque; la ventana se edita ahí
  await page.locator('[data-mtrain="3"]').click(); await expect(page.locator('[data-mtrain="3"]')).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-mfast="3"]').click(); await expect(page.locator(".mfast")).toBeVisible();
  await page.fill('[data-mfwin="3:from"]', "13:00"); await page.locator('[data-mfwin="3:from"]').dispatchEvent("change");
  await page.fill('[data-mfwin="3:to"]', "21:00"); await page.locator('[data-mfwin="3:to"]').dispatchEvent("change");
  expect((await menu()).days[3]).toMatchObject({ train: true, fast: true, win: { from: "13:00", to: "21:00" } });
  await page.locator('[data-mfast="3"]').click(); await expect(page.locator(".mfast")).toHaveCount(0);
  expect((await menu()).days[3].fast).toBe(false);
  // Ficha: plato, hora, minutos, ingredientes y pasos; en la tarjeta, el nombre como texto
  await page.locator('[data-med="3:l"]').click();
  await page.fill("#medName", "Lentejas con verdura"); await page.fill("#medAt", "14:00"); await page.fill("#medTime", "30");
  await page.fill("#medIng", "200 g lentejas\n1 zanahoria"); await page.fill("#medSteps", "Cuece\nSirve");
  await page.locator('[data-act="med-save"]').click();
  await expect(page.locator(".medbox")).toHaveCount(0);
  await expect(page.locator('.mmeal:has([data-med="3:l"]) .mname')).toHaveText("Lentejas con verdura");
  await expect(page.locator('.mmeal:has([data-med="3:l"])')).toContainText("14:00"); await expect(page.locator('.mmeal:has([data-med="3:l"])')).toContainText("30 min");
  expect((await menu()).days[3].meals.l).toMatchObject({ name: "Lentejas con verdura", at: "14:00", time: 30, ing: ["200 g lentejas", "1 zanahoria"], steps: ["Cuece", "Sirve"] });
  // Compra: lo nuevo entra solo
  expect(await items()).toEqual(["200 g lentejas", "1 zanahoria"]);
  // A mano y comprado: no se quitan nunca
  await page.locator('[data-mtab="shop"]').click(); await page.fill("#mshopNew", "Pan"); await page.locator('[data-act="menu-shop-add"]').click();
  await page.locator('[data-mtab="week"]').click();
  await setDish(page, "3:d", "Tortilla", "2 huevos\n1 zanahoria");                       // la zanahoria ya está: no se repite
  expect(await items()).toEqual(["200 g lentejas", "1 zanahoria", "Pan", "2 huevos"]);
  await page.locator('[data-mtab="shop"]').click(); await page.locator('.mitem:has-text("2 huevos") input').check(); await page.locator('[data-mtab="week"]').click();
  // Mover a un hueco ocupado: se intercambian (la hora es del hueco si cambia de comida)
  await page.locator('[data-med="3:l"]').click(); await page.selectOption('[data-medto="ti"]', "3"); await page.selectOption('[data-medto="tx"]', "d");
  await expect(page.locator(".medbox")).toContainText("se intercambian");
  await page.locator('[data-act="med-move"]').click();
  let d3 = (await menu()).days[3].meals; expect(d3.d.name).toBe("Lentejas con verdura"); expect(d3.l.name).toBe("Tortilla"); expect(d3.l.at).toBe("14:00"); expect(d3.d.at).toBe(null);
  // Mover a un hueco vacío de otro día y duplicar
  await page.locator('[data-med="3:d"]').click(); await page.selectOption('[data-medto="ti"]', "4"); await page.selectOption('[data-medto="tx"]', "l");
  await page.locator('[data-act="med-dup"]').click();
  expect((await menu()).days[4].meals.l).toMatchObject({ name: "Lentejas con verdura", ing: ["200 g lentejas", "1 zanahoria"] });
  expect((await menu()).days[3].meals.d.name).toBe("Lentejas con verdura");
  await page.locator('[data-mday="4"]').click();
  await page.locator('[data-med="4:l"]').click(); await page.selectOption('[data-medto="ti"]', "5"); await page.selectOption('[data-medto="tx"]', "l"); await page.locator('[data-act="med-move"]').click();
  const m = await menu(); expect(m.days[4].meals.l.name).toBe(""); expect(m.days[5].meals.l.name).toBe("Lentejas con verdura");
  // Quitar: la comida queda vacía; lo que ya no usa ningún plato sale de la lista (menos lo comprado y lo de a mano)
  await page.locator('[data-mday="3"]').click();
  await page.locator('[data-med="3:l"]').click(); await page.locator('[data-act="med-del"]').click();         // Tortilla (huevos comprados)
  await page.locator('[data-med="3:d"]').click(); await page.locator('[data-act="med-del"]').click();         // lentejas: aún en el sábado
  expect((await menu()).days[3].meals.l.name).toBe(""); await expect(page.locator('.mempty [data-med="3:l"]')).toHaveCount(1);
  expect(await items()).toEqual(["200 g lentejas", "1 zanahoria", "Pan", "2 huevos"]);
  await page.locator('[data-mday="5"]').click(); await page.locator('[data-med="5:l"]').click(); await page.locator('[data-act="med-del"]').click();
  expect(await items()).toEqual(["Pan", "2 huevos"]);
  expect(errors).toEqual([]);
});
test("valorar lo comido: barra 0–12 con ⇄, índice del plato con ✓, copia y análisis (USU-013)", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 320, height: 800 });
  const errors = await openApp(page, { clock: new Date("2026-11-26T10:00:00") });      // jueves (3)
  const days = Array.from({ length: 7 }, (_, i) => ({ date: `2026-11-${23 + i}`, meals: {
    b: { name: "Huevos con champiñones", ingredients: ["3 huevos", "100 g champiñones"], health: 9 },
    l: { name: "Merluza con ensalada", ingredients: ["180 g merluza", "80 g lechuga"], health: 11 },
    s: { name: "Yogur", ingredients: ["1 yogur"], health: "x" }, d: { name: "Tortilla", ingredients: ["2 huevos"] } } }));
  await nav(page, "diary"); await page.locator('[data-dsh="menu"]').click();
  await page.evaluate(t => navigator.clipboard.writeText(t), JSON.stringify({ app: "usus", kind: "menu", version: 1, start: "2026-11-23", days }));
  await page.locator('[data-act="menu-clip"]').click();
  await page.locator('[data-mday="3"]').click();
  const menu = () => ls(page, "wk.menu"), meal = x => page.locator(`.mmeal:has([data-med="3:${x}"])`);
  // El menú lee health (0–12); lo que no vale se ignora. En la tarjeta, el número sobre su color
  let m = await menu(); expect(m.days[3].meals.l.health).toBe(11); expect(m.days[3].meals.s.health).toBeUndefined(); expect(m.days[3].meals.d.health).toBeUndefined();
  await expect(meal("l").locator(".mname .hb")).toHaveText("11"); await expect(meal("l").locator(".mname .hb")).toHaveClass(/hc4/);
  await expect(meal("b").locator(".mname .hb")).toHaveClass(/hc3/); await expect(meal("d").locator(".mname .hb")).toHaveCount(0);
  // ✓ toma el índice del plato; sin él, sin valoración. ✗, sin valoración
  await page.locator('[data-mst="3:l:ok"]').click(); await expect(meal("l").locator(".mval")).toContainText("la del plato");
  await page.locator('[data-mst="3:d:ok"]').click(); await expect(meal("d").locator(".mval")).toHaveText("Sin valoración: el plato no la trae.");
  await page.locator('[data-mst="3:s:no"]').click(); await expect(meal("s").locator(".mval")).toHaveText("Sin valoración.");
  m = await menu(); expect(m.days[3].meals.l.rate).toBe(11); expect(m.days[3].meals.d.rate).toBeUndefined(); expect(m.days[3].meals.s.rate).toBeUndefined();
  // ⇄: barra sin valor hasta moverla; con teclado (flechas, Espacio) y lector de pantalla; se puede quitar
  await page.locator('[data-mst="3:b:sw"]').click();
  const r = page.locator('[data-mrate="3:b"]');
  await expect(meal("b").locator(".hrate")).toHaveClass(/unset/); await expect(r).toHaveAttribute("aria-valuetext", "Sin valorar");
  expect((await menu()).days[3].meals.b.rate).toBeUndefined();
  await expect(meal("b").locator(".hhelp")).toHaveText("Proteína y verde, arriba; frito, dulce o embutido, abajo.");
  await expect(meal("b").locator("details.mwhat")).not.toHaveAttribute("open", "");               // «Añadir qué», plegado
  await r.focus(); await page.keyboard.press("ArrowRight");
  await expect(r).toHaveAttribute("aria-valuetext", "7 de 12, amarillo"); await expect(meal("b").locator(".hhead .hb")).toHaveText("7");
  expect((await menu()).days[3].meals.b.rate).toBe(7);
  await page.keyboard.press("End"); await expect(meal("b").locator(".hhead .hb")).toHaveClass(/hc4/); expect((await menu()).days[3].meals.b.rate).toBe(12);
  await meal("b").locator('[data-mrateclr="3:b"]').click(); expect((await menu()).days[3].meals.b.rate).toBeUndefined();
  await expect(r).toBeFocused(); await page.keyboard.press(" "); expect((await menu()).days[3].meals.b.rate).toBe(6);
  const box = await r.boundingBox(); await page.mouse.click(box.x + 13 + (box.width - 26) * 2 / 12, box.y + box.height / 2);
  expect((await menu()).days[3].meals.b.rate).toBe(2); await expect(meal("b").locator(".hhead .hb")).toHaveClass(/hc0/);
  await page.locator('[data-mwhy="3:b:fuera"]').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  // Análisis y resumen para la IA: con la valoración y la escala explicada
  await page.locator('[data-act="menu-an-copy"]').click(); const an = await page.evaluate(() => navigator.clipboard.readText());
  expect(an).toContain("Valoración 0–12 (índice saludable)"); expect(an).toContain("Desayuno: Huevos con champiñones → ⇄ · 2/12 · comí fuera"); expect(an).toContain("Comida: Merluza con ensalada → ✓ · 11/12");
  // Exportar conserva health; un menú sin él sigue valiendo
  const dl = page.waitForEvent("download"); await page.locator('[data-act="menu-sh-file"]').click();
  const ex = JSON.parse(require("node:fs").readFileSync(await (await dl).path(), "utf8"));
  expect(ex.days[3].meals.l.health).toBe(11); expect(ex.days[3].meals.d.health).toBeUndefined(); expect(ex.days[3].meals.l.rate).toBeUndefined();
  // Editar los ingredientes quita health; lo ya apuntado no cambia. Solo el nombre, se queda
  await setDish(page, "3:b", "Huevos rotos"); expect((await menu()).days[3].meals.b.health).toBe(9);
  await setDish(page, "3:l", "Merluza", "180 g merluza\n200 g patatas fritas");
  m = await menu(); expect(m.days[3].meals.l.health).toBeUndefined(); expect(m.days[3].meals.l.rate).toBe(11);
  await expect(meal("l").locator(".mname .hb")).toHaveCount(0);
  // Va al historial al hacer un menú nuevo (y con él, a la copia)
  await page.locator('[data-act="menu-new"]').click();
  const h = await ls(page, "wk.menuHist"); expect(h[0].days[3].meals.b).toMatchObject({ st: "sw", rate: 2, health: 9, why: "fuera" });
  expect(errors).toEqual([]);
});
