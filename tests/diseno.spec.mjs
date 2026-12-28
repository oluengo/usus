// USU-020: diseño (sesión, cuenta atrás, Progreso, Ajustes, Menú, Diario, zonas de toque, escritorio y contraste)
import { test, expect } from "@playwright/test";
import { openApp, nav, ls, ROUTINES } from "./helpers.mjs";
const T0 = Date.UTC(2026, 11, 28, 9);
const RD = [{ id: "rd", name: "Empuje en casa", block: "empuje", variant: "", days: [0, 1, 2, 3, 4, 5, 6], exercises: [{ name: "Flexiones", sets: 3, reps: 10, type: "reps", rest: 60 }, { name: "Plancha", sets: 2, reps: 30, type: "time" }] }];
const box = (page, sel) => page.locator(sel).first().boundingBox();
/* Zona de toque: el punto a 20 px del centro, en vertical, sigue siendo el mismo botón */
const hit = (page, sel) => page.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return [document.elementFromPoint(x, y - 20), document.elementFromPoint(x, y + 20)].every(t => t === e || e.contains(t)); });

test("sesión: quitar una serie con zona de 44 px y «Deshacer»; tipo de serie y × con zona de toque (USU-020)", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  const errors = await openApp(page, { clock: T0, data: { "wk.routines": RD } });
  await page.locator('[data-start="rd"]:visible').first().click(); await page.locator('[data-act="sess-begin"]').click(); await page.clock.runFor(300);
  const x = await box(page, "[data-rmset]"), ok = await box(page, "[data-done]");
  expect(x.width).toBeGreaterThanOrEqual(44); expect(x.height).toBeGreaterThanOrEqual(44);
  expect(x.x - (ok.x + ok.width)).toBeGreaterThanOrEqual(8);                     // separada del ✓
  expect(await hit(page, ".ex-head .type-t")).toBe(true); expect(await hit(page, ".ex-head .x")).toBe(true);
  expect((await box(page, ".sets input")).height).toBeGreaterThanOrEqual(44);
  await page.locator("[data-rmset]").nth(1).click();
  expect((await ls(page, "wk.active")).exercises[0].sets).toHaveLength(2);
  await expect(page.locator("#toast")).toContainText("Serie 2 quitada");
  await page.locator("#toast button").click();
  expect((await ls(page, "wk.active")).exercises[0].sets).toHaveLength(3);      // vuelve a su sitio
  await page.locator("[data-rmset]").nth(2).click(); await page.clock.runFor(7000);
  await expect(page.locator("#toast")).not.toHaveClass(/show/);                  // pasados unos segundos, ya no se puede deshacer
  expect((await ls(page, "wk.active")).exercises[0].sets).toHaveLength(2);
  expect(errors).toEqual([]);
});

test("cuenta atrás: «Volver a la lista» sin terminar la sesión (USU-020)", async ({ page }) => {
  const errors = await openApp(page, { clock: T0, data: { "wk.routines": RD } });
  await page.locator('[data-start="rd"]:visible').first().click(); await page.locator('[data-act="sess-begin"]').click(); await page.clock.runFor(300);
  await page.locator("[data-done]").first().click(); await page.clock.runFor(1000);
  await expect(page.locator(".focus")).toBeVisible();
  await expect(page.locator(".focus .fends button")).toHaveText(["Volver a la lista", "Terminar sesión"]);
  await page.locator('.focus [data-act="run-stop"]').click(); await page.clock.runFor(300);
  await expect(page.locator(".focus")).toHaveCount(0);
  expect((await ls(page, "wk.active")).exercises[0].sets[0].done).toBe(true);   // la sesión sigue, con lo hecho
  await expect(page.locator(".ex .sets")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Progreso, Ajustes, Menú y Diario: «Analizar con IA», cabecera en una línea, chips en fila y días futuros (USU-020)", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  const SS = [1, 3].map(d => ({ id: "s" + d, rid: "rd", start: T0 - d * 864e5, end: T0 - d * 864e5 + 1800e3, routine: "Empuje en casa", block: "empuje", exercises: [{ name: "Flexiones", type: "reps", sets: [{ r: 10, done: true }] }] }));
  const errors = await openApp(page, { clock: T0, data: { "wk.routines": RD, "wk.sessions": SS, "wk.setFold": null } });
  await nav(page, "stats"); await page.clock.runFor(200);
  await expect(page.locator(".aimini > span").first()).toHaveText("✦ Analizar con IA Externa");
  const a = await box(page, ".aimini"), n = await page.locator(".aimini + *").first().boundingBox();
  expect(n.y - (a.y + a.height)).toBeGreaterThanOrEqual(12);
  await nav(page, "data"); await expect(page.locator(".sfold")).toContainText("Usus · Entreno");
  await page.locator(".sfold").click(); await expect(page.locator(".sfold")).toHaveText("▸Usus");   // abierto, en una línea
  expect((await box(page, ".sfold")).height).toBeLessThan(60);
  await nav(page, "diary"); await page.clock.runFor(200);
  expect((await box(page, ".dpick")).height).toBeGreaterThanOrEqual(44);
  const fut = page.locator("[data-dsel]:disabled").first(); await expect(fut).toHaveCSS("opacity", "0.4");
  await page.locator('[data-dsh="menu"]').click(); await page.clock.runFor(200);
  const [c1, c2] = await page.locator('[data-mweeks]').evaluateAll(l => l.slice(0, 2).map(e => e.getBoundingClientRect().top));
  expect(Math.abs(c1 - c2)).toBeLessThan(4);                                       // en fila
  expect(errors).toEqual([]);
});

test("escritorio: Hoy en dos columnas y contraste de la fila activa de Ajustes (USU-020)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const errors = await openApp(page, { clock: T0, data: { "wk.routines": ROUTINES } });
  const cols = await page.locator(".hoycols > .hcol").evaluateAll(l => l.map(e => Math.round(e.getBoundingClientRect().left)));
  expect(cols).toHaveLength(2); expect(cols[1]).toBeGreaterThan(cols[0] + 300);
  await nav(page, "data"); await page.locator('[data-stab="general"]').click(); await expect(page.locator('[data-stab="general"]')).toHaveClass(/cur/);
  await page.mouse.move(0, 0);
  for (const th of ["light", "dark", "protector"]) {
    await page.evaluate(t => { document.documentElement.dataset.theme = t; }, th);
    await page.waitForTimeout(100);
    const r = await page.locator('[data-stab="general"] small').evaluate(e => {
      const rgb = s => { const v = s.match(/[\d.]+/g).slice(0, 3).map(Number); return s.startsWith("color(") ? v.map(x => x * 255) : v; }, L = c => { c = c.map(v => v / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
      const fg = L(rgb(getComputedStyle(e).color)), bg = L(rgb(getComputedStyle(e.closest(".lrow")).backgroundColor)); return (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05); });
    expect(r, th).toBeGreaterThanOrEqual(4.5);
  }
  expect(errors).toEqual([]);
});
