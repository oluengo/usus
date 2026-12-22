// Varios planes: duplicar, crear, activar y borrar
import { test, expect } from "@playwright/test";
import { openApp, ls, nav } from "./helpers.mjs";
const R = [{ id: "ra", name: "A · Fuerza", block: "empuje", variant: "A", days: [1, 3], exercises: [{ name: "Flexión", sets: 3, reps: 10, type: "reps" }] },
  { id: "rb", name: "B · Fuerza", block: "empuje", variant: "B", days: [1, 3], exercises: [{ name: "Fondos", sets: 3, reps: 8, type: "reps" }] }];
const PLAN = { enabled: true, name: "Bloque 1", start: "2026-10-05", review: "", phases: [{ id: "x1", variant: "A", weeks: 2 }, { id: "x2", variant: "B", weeks: 2 }], deload: { weeks: 1, every: 8 }, up: true };
test("duplicar, nuevo, activar y borrar", async ({ page }) => {
  const errors = await openApp(page, { clock: new Date("2026-10-16T09:00:00"), data: { "wk.routines": R, "wk.plan": PLAN } });
  await nav(page, "routines"); await page.locator('[data-rview="plan"]').click();
  await page.locator("details[data-plans] summary").click();
  await page.locator('[data-act="plan-dup"]').click();
  expect((await ls(page, "wk.plans")).map(p => p.name)).toEqual(["Copia de Bloque 1"]);
  await page.locator('[data-act="plan-new"]').click(); await page.fill("#pName", "Bloque 2"); await page.locator('[data-act="plan-save"]').click();
  expect((await ls(page, "wk.plan")).name).toBe("Bloque 2");
  expect((await ls(page, "wk.plans")).map(p => p.name)).toEqual(["Bloque 1", "Copia de Bloque 1"]);
  if (!(await page.locator("details[data-plans][open]").count())) await page.locator("details[data-plans] summary").click();
  const last = (await ls(page, "wk.plans")).at(-1).id; await page.locator(`[data-pact="${last}"]`).click();
  expect((await ls(page, "wk.plan")).name).toBe("Copia de Bloque 1");
  const first = (await ls(page, "wk.plans"))[0].id; await page.locator(`[data-pdel="${first}"]`).click();
  expect((await ls(page, "wk.plans")).map(p => p.name)).toEqual(["Bloque 1"]);
  expect(errors).toEqual([]);
});
test("plan recibido: conserva su regla de subida y el activo pasa a Mis planes", async ({ page }) => {
  const errors = await openApp(page, { clock: new Date("2026-10-16T09:00:00"), data: { "wk.routines": R, "wk.plan": PLAN } });
  await nav(page, "data"); await page.locator('[data-stab="datos"]').click();
  const shared = { app: "usus", shared: 1, routines: [{ name: "C · Fuerza", variant: "C", days: [2], exercises: [{ name: "Remo", sets: 3, reps: 10, type: "reps" }] }],
    plan: { phases: [{ variant: "A", weeks: 2 }, { variant: "C", weeks: 2 }], deload: { weeks: 1, every: 6 }, up: true, upRule: "reps1" } };
  await page.setInputFiles("#impFile", { name: "plan.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(shared)) });
  await expect(page.locator('[data-act="in-yes"]')).toBeVisible();
  await page.locator('[data-act="in-yes"]').click();
  expect((await ls(page, "wk.plan")).upRule).toBe("reps1");
  expect((await ls(page, "wk.plans")).map(p => p.name)).toEqual(["Bloque 1"]);
  expect(errors).toEqual([]);
});
test("rutinas y días desde el plan", async ({ page }) => {
  const errors = await openApp(page, { clock: new Date("2026-10-16T09:00:00"), data: { "wk.routines": [...R, { id: "rd", name: "Diaria", block: "core", variant: "", days: [], exercises: [{ name: "Plancha", sets: 1, reps: 30, type: "time" }] }] } });
  await nav(page, "routines"); await page.locator('[data-rview="plan"]').click(); await page.locator('[data-act="plan-create"]').click();
  await page.locator('select[data-padd=""]').selectOption("rd");
  for (const d of [1, 2, 3, 4, 5]) await page.locator(`[data-prd="rd:${d}"]`).click();
  await page.locator('[data-prd="ra:3"]').click(); await page.locator('[data-prd="ra:5"]').click();   // A: lunes y viernes (quita miércoles, añade viernes)
  await page.locator('[data-prx="rb"]').click();                                                     // B fuera del plan
  await page.locator('[data-act="plan-save"]').click();
  const rs = Object.fromEntries((await ls(page, "wk.routines")).map(r => [r.id, r]));
  expect([rs.rd.variant, rs.rd.days]).toEqual(["", [1, 2, 3, 4, 5]]);
  expect([rs.ra.variant, rs.ra.days]).toEqual(["A", [1, 5]]);
  expect([rs.rb.variant, rs.rb.days]).toEqual(["", []]);
  expect((await ls(page, "wk.plan")).rmap).toBeUndefined();
  expect(errors).toEqual([]);
});
test("plan antiguo pasa a «en orden»; descarga esta semana y pausa", async ({ page }) => {
  const D = { id: "rd", name: "Diaria", block: "core", variant: "", days: [0, 1, 2, 3, 4, 5, 6], exercises: [{ name: "Plancha", sets: 1, reps: 30, type: "time" }] };
  const errors = await openApp(page, { clock: new Date("2026-10-19T09:00:00"), data: { "wk.routines": [...R, D], "wk.plan": PLAN } });   // lunes, semana 3 = B
  const p0 = await ls(page, "wk.plan"); expect([p0.order, p0.orderAt]).toEqual([true, 2]);                 // migrado desde la semana en la que iba
  const today = () => page.locator(".today > .sugr").allInnerTexts().then(l => l.join(" | "));
  expect(await today()).toContain("B · Fuerza"); expect(await today()).toContain("Diaria");
  await expect(page.locator(".weekline")).toContainText("0/1");
  await page.locator('[data-act="pl-menu"]').click(); await page.locator('.modal [data-act="pl-deload"]').click();   // confirm aceptado
  expect(await today()).not.toContain("B · Fuerza"); expect(await today()).toContain("Diaria");
  expect((await ls(page, "wk.plan")).pauses).toEqual([{ from: "2026-10-19", weeks: 1, kind: "deload" }]);
  await page.locator('[data-act="pl-menu"]').click(); await page.locator('.modal [data-act="pl-pausego"]').click();
  await page.selectOption("#pzW", "2"); await page.selectOption("#pzF", "1"); await page.locator('[data-act="pl-pause"]').click();
  expect((await ls(page, "wk.plan")).pauses.at(-1)).toEqual({ from: "2026-10-26", weeks: 2, kind: "pause" });
  expect(errors).toEqual([]);
});
test("en orden: empezar un domingo y recuperar", async ({ page }) => {
  const R4 = ["Lunes", "Martes", "Miércoles", "Jueves"].map((n, i) => ({ id: "r" + i, name: "A · " + n, block: "empuje", variant: "A", days: [i + 1], exercises: [{ name: "Flexión", sets: 3, reps: 10, type: "reps" }] }));
  const P = { enabled: true, order: true, name: "Orden", start: "2026-10-18", review: "", phases: [{ id: "x1", variant: "A", weeks: 1 }, { id: "x2", variant: "B", weeks: 1 }], deload: { weeks: 0, every: 0 }, up: false };
  const ses = n => ({ id: "s" + n, start: Date.parse(`2026-10-${18 + n}T08:00:00`), end: Date.parse(`2026-10-${18 + n}T08:30:00`), routine: "A · " + ["Lunes", "Martes", "Miércoles", "Jueves"][n], exercises: [] });
  const errors = await openApp(page, { clock: new Date("2026-10-18T09:00:00"), data: { "wk.routines": R4, "wk.plan": P } });   // domingo
  // USU-001: el domingo no toca nada; la siguiente del plan (la del lunes) no sale en Hoy
  await expect(page.locator(".today .sugr")).toHaveCount(0);
  await expect(page.locator(".today")).toContainText("Hoy no hay ninguna rutina prevista.");
  expect(errors).toEqual([]);
  // hechas Lunes (dom) y Martes (lun); el martes no entrena; el miércoles toca «Miércoles»
  const p2 = await page.context().newPage(); const e2 = await openApp(p2, { clock: new Date("2026-10-21T09:00:00"), data: { "wk.routines": R4, "wk.plan": P, "wk.sessions": [ses(0), ses(1)] } });
  expect(await p2.locator(".today .sugr.pri .sn").innerText()).toContain("A · Miércoles");
  await expect(p2.locator(".weekline")).toContainText("2/4");
  expect(e2).toEqual([]);
});
test("recuperar la semana pasada: elegir en qué semana vas", async ({ page }) => {
  const errors = await openApp(page, { clock: new Date("2026-10-20T09:00:00"), data: { "wk.routines": R, "wk.plan": PLAN } });   // martes, semana 3 (B); la 2 (A) sin hacer
  await nav(page, "routines"); await page.locator('[data-rview="plan"]').click(); await page.locator('[data-act="plan-edit"]').click();
  await expect(page.locator("#pOrderAt")).toHaveValue("2");
  await page.selectOption("#pOrderAt", "1");
  await page.locator('[data-act="plan-save"]').click();
  expect((await ls(page, "wk.plan")).orderAt).toBe(1);
  await nav(page, "train");
  await expect(page.locator(".today .sugr.pri")).toHaveCount(0);                        // martes: A · Fuerza es de lunes y miércoles
  await expect(page.locator(".today .pendr .sn")).toContainText("A · Fuerza");           // USU-008: el lunes ya pasó → pendiente de la semana
  await expect(page.locator(".today")).toContainText("Semana 2 de");
  expect(errors).toEqual([]);
});
test("semana del plan: sus rutinas y a Hoy; grupos de rutinas plegables", async ({ page }) => {
  const errors = await openApp(page, { clock: new Date("2026-10-20T09:00:00"), data: { "wk.routines": R, "wk.plan": PLAN } });   // semana 3 (B)
  await nav(page, "routines");
  await expect(page.locator('details[data-rg="B"]')).toHaveAttribute("open", "");      // la de esta semana, abierta
  await expect(page.locator('details[data-rg="A"]')).not.toHaveAttribute("open", "");
  await page.locator('details[data-rg="A"] summary').click();
  await expect.poll(() => ls(page, "wk.rgOpen").then(o => o?.A)).toBe(true);
  await page.locator('[data-rview="plan"]').click(); await page.locator('[data-pweek="2"]').click();
  await expect(page.locator("#pwT")).toContainText("Semana 3");
  await expect(page.locator(".modal")).toContainText("B · Fuerza");
  await page.locator('.modal [data-tab="train"]').click();
  await expect(page.locator('#tabs [aria-current="page"]')).toHaveAttribute("data-tab", "train");
  await expect(page.locator(".modal")).toHaveCount(0);
  expect(errors).toEqual([]);
});
test("reiniciar el plan: semana 1 desde hoy, sin contar lo de antes", async ({ page }) => {
  const R2 = ["Lunes", "Martes"].map((n, i) => ({ id: "r" + i, name: "A · " + n, block: "empuje", variant: "A", days: [i + 1], exercises: [{ name: "Flexión", sets: 3, reps: 10, type: "reps" }] }));
  const P = { enabled: true, order: true, name: "Orden", start: "2026-09-07", orderAt: 2, review: "2026-12-07", phases: [{ id: "x1", variant: "A", weeks: 1 }], deload: { weeks: 0, every: 0 }, up: false,
    pauses: [{ from: "2026-09-21", weeks: 1, kind: "pause" }] };
  const ses = (d, r) => ({ id: "s" + d, start: Date.parse(`2026-10-${d}T08:00:00`), end: Date.parse(`2026-10-${d}T08:30:00`), routine: "A · " + r, exercises: [] });
  const errors = await openApp(page, { clock: new Date("2026-10-16T09:00:00"), data: { "wk.routines": R2, "wk.plan": P, "wk.sessions": [ses(15, "Lunes"), ses(16, "Lunes")] } });
  await page.locator('[data-act="pl-menu"]').click(); await page.locator('.modal [data-act="plan-restart"]').click();
  await expect(page.locator(".today")).toContainText("Semana 1 de");
  await expect(page.locator(".weekline")).toContainText("0/2");   // la sesión de esta mañana es de antes de reiniciar
  const p = await ls(page, "wk.plan");
  expect([p.start, p.orderAt, p.pauses, p.review]).toEqual(["2026-10-16", undefined, [], "2027-01-15"]);
  await nav(page, "routines"); await page.locator('[data-rview="plan"]').click();
  await expect(page.locator('#planSec [data-act="plan-restart"]')).toBeVisible();
  expect(errors).toEqual([]);
});
test("Hoy por días: la del día, pendientes de la semana y Diario con lo previsto (USU-008, USU-009)", async ({ page }) => {
  const ex = [{ name: "Flexión", sets: 3, reps: 10, type: "reps" }];
  const RF = [["f1", "Força 1", [1]], ["f2", "Força 2", [3]], ["f3", "Força 3", [5]]].map(([id, name, days]) => ({ id, name, block: "full", variant: "A", days, exercises: ex }))
    .concat([{ id: "dd", name: "Diària", block: "core", variant: "", days: [0, 1, 2, 3, 4, 5, 6], exercises: ex }]);
  const P = { enabled: true, order: true, name: "Força", start: "2026-11-30", review: "", phases: [{ id: "x1", variant: "A", weeks: 1 }, { id: "x2", variant: "B", weeks: 1 }], deload: { weeks: 0, every: 0 }, up: false };
  const ses = (id, r, d, h = 8) => ({ id, start: Date.parse(`${d}T0${h}:00:00`), end: Date.parse(`${d}T0${h}:30:00`), routine: r, exercises: [] });
  const data = { "wk.routines": RF, "wk.plan": P, "wk.sessions": [ses("s1", "Diària", "2026-11-30")] };
  const errors = await openApp(page, { clock: new Date("2026-12-02T09:00:00"), data });     // miércoles; Força 1 sin hacer
  const pri = page.locator(".today .sugr.pri .sn"), pend = page.locator(".today .pendr .sn");
  await expect(pri).toHaveCount(2); await expect(pri.nth(0)).toContainText("Força 2"); await expect(pri.nth(1)).toContainText("Diària");
  await expect(pend).toHaveCount(1); await expect(pend).toContainText("Força 1");            // la del lunes; Força 3 (viernes) aún no
  await expect(page.locator(".today")).toContainText("Pendientes de la semana:");
  await expect(page.locator(".today")).not.toContainText("Força 3");
  // Diario: título fijo; el lunes, Diària hecha; el martes sin nada → Previsto (Diària) · no hecho
  await nav(page, "diary");
  await expect(page.locator(".dnav")).toContainText("Diario"); await expect(page.locator(".dnav")).not.toContainText("Hoy");
  await page.locator('[data-dsel="2026-12-01"]').click();
  await expect(page.locator('.dlist [data-dsh="ses"]')).toContainText("Previsto: Diària · no hecho");
  await page.locator('[data-dsel="2026-11-30"]').click();
  await expect(page.locator('.dlist [data-dsh="ses"]')).toContainText("Diària");
  await expect(page.locator('.dlist [data-dsh="ses"]')).not.toContainText("Previsto");
  expect(errors).toEqual([]);
  // Força 2 hecha hoy: ✓ y Repetir; sin Diària en el plan, el martes sería «Descanso»
  const p2 = await page.context().newPage();
  const e2 = await openApp(p2, { clock: new Date("2026-12-02T09:00:00"), data: { ...data, "wk.routines": RF.slice(0, 3), "wk.sessions": [ses("s2", "Força 2", "2026-12-02", 7)] } });
  await expect(p2.locator(".today .sugr.pri")).toContainText("Repetir"); await expect(p2.locator(".today .pendr .sn")).toContainText("Força 1");
  await nav(p2, "diary"); await p2.locator('[data-dsel="2026-12-01"]').click();
  await expect(p2.locator('.dlist [data-dsh="ses"]')).toContainText("Descanso");
  // Semana en curso: «Ver en el Diario» abre hoy
  await nav(p2, "routines"); await p2.locator('[data-rview="plan"]').click(); await p2.locator('[data-pweek="0"]').click();
  await expect(p2.locator('.modal [data-day]')).toHaveAttribute("data-day", "2026-12-02");
  expect(e2).toEqual([]);
});
test("antes de empezar o con el plan terminado, Hoy solo enseña las rutinas sin variante (USU-014)", async ({ page }) => {
  const ex = [{ name: "Flexión", sets: 3, reps: 10, type: "reps" }];
  const R = [["a1", "A · Martes", "A", [2]], ["a2", "A · Miércoles", "A", [3]], ["b1", "Empuje", "B", [2, 3]], ["c1", "Pierna", "C", [2, 3]], ["dd", "Diària", "", [0, 1, 2, 3, 4, 5, 6]]]
    .map(([id, name, variant, days]) => ({ id, name, block: "full", variant, days, exercises: ex }));
  const plan = start => ({ enabled: true, order: true, name: "Fase A", start, review: "", phases: [{ id: "x1", variant: "A", weeks: 1 }], deload: { weeks: 0, every: 0 }, up: false });
  const pri = p => p.locator(".today .sugr.pri .sn");
  // Plan con inicio mañana (miércoles 23): hoy, solo la de sin variante y el aviso
  const errors = await openApp(page, { clock: new Date("2026-12-22T09:00:00"), data: { "wk.routines": R, "wk.plan": plan("2026-12-23") } });
  await expect(page.locator(".today")).toContainText("El plan empieza el");
  await expect(pri(page)).toHaveCount(1); await expect(pri(page)).toContainText("Diària");
  for (const n of ["A · Martes", "Empuje", "Pierna"]) await expect(page.locator(".today")).not.toContainText(n);
  await expect(page.locator(".today")).not.toContainText("Marca los días");
  // Diario de hoy: «Previsto: Diària · no hecho» (ni las B/C ni las A)
  await nav(page, "diary"); await expect(page.locator('.dlist [data-dsh="ses"]')).toContainText("Previsto: Diària · no hecho");
  await expect(page.locator('.dlist [data-dsh="ses"]')).not.toContainText("Empuje");
  // Comidas: «hoy entreno» por la Diària; sin ella, nada (antes salían B y C)
  const p0 = await page.context().newPage();
  const e0 = await openApp(p0, { clock: new Date("2026-12-22T09:00:00"), data: { "wk.routines": R.slice(0, 4), "wk.plan": plan("2026-12-23") } });
  await expect(pri(p0)).toHaveCount(0); await expect(p0.locator(".today")).toContainText("Hoy no hay ninguna rutina prevista.");
  await nav(p0, "diary"); await expect(p0.locator('.dlist [data-dsh="ses"]')).toContainText("Descanso");
  // Menú (días de entreno para la IA): antes del inicio, nada; desde el inicio, la semana 1 del plan; nunca B ni C
  await p0.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await p0.locator('[data-dsh="menu"]').click(); await p0.locator('[data-act="menu-copy"]').click();
  const q = await p0.evaluate(() => navigator.clipboard.readText());
  expect(q).toContain("A · Miércoles"); expect(q).not.toContain("Empuje"); expect(q).not.toContain("Pierna");
  expect(e0).toEqual([]);
  // El día de inicio: las A del día + las de sin variante
  const p1 = await page.context().newPage();
  const e1 = await openApp(p1, { clock: new Date("2026-12-23T09:00:00"), data: { "wk.routines": R, "wk.plan": plan("2026-12-23") } });
  await expect(pri(p1)).toHaveCount(2); await expect(pri(p1).nth(0)).toContainText("A · Miércoles"); await expect(pri(p1).nth(1)).toContainText("Diària");
  for (const n of ["Empuje", "Pierna"]) await expect(p1.locator(".today")).not.toContainText(n);
  expect(e1).toEqual([]);
  // Plan terminado (una semana desde el 2 de noviembre, sus dos rutinas hechas): solo las de sin variante, hoy y en el Diario
  const ses = (id, r, d) => ({ id, start: Date.parse(`${d}T08:00:00`), end: Date.parse(`${d}T08:30:00`), routine: r, exercises: [] });
  const p3 = await page.context().newPage();
  const e3 = await openApp(p3, { clock: new Date("2026-12-22T09:00:00"), data: { "wk.routines": R, "wk.plan": { ...plan("2026-11-02"), review: "2026-11-08" },
    "wk.sessions": [ses("s1", "A · Martes", "2026-11-03"), ses("s2", "A · Miércoles", "2026-11-04")] } });
  await expect(p3.locator(".today")).toContainText("Plan terminado");
  await expect(pri(p3)).toHaveCount(1); await expect(pri(p3)).toContainText("Diària");
  await nav(p3, "diary");                                                                   // hoy, martes: no «A · Martes»
  await expect(p3.locator('.dlist [data-dsh="ses"]')).toContainText("Previsto: Diària · no hecho");
  await expect(p3.locator('.dlist [data-dsh="ses"]')).not.toContainText("A · Martes");
  expect(e3).toEqual([]);
  // Sin plan: como antes, todas las del día
  const p2 = await page.context().newPage();
  const e2 = await openApp(p2, { clock: new Date("2026-12-22T09:00:00"), data: { "wk.routines": R, "wk.plan": null } });
  await expect(pri(p2)).toHaveCount(4);
  expect(e2).toEqual([]);
  expect(errors).toEqual([]);
});
