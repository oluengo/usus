// USU-017: una copia completa con ids maliciosos no ejecuta nada y los ids se limpian (con sus referencias)
import { test, expect } from "@playwright/test";
import { openApp, nav, ls } from "./helpers.mjs";

const BAD = `x" onfocus="window.__pwn=1" autofocus="x`, IMG = `<img src=x onerror="window.__pwn=2">`;
const T0 = Date.UTC(2026, 11, 20, 9);
const COPY = { app: "usus", version: 6, exported: "2026-12-26T10:00:00Z",
  routines: [{ id: BAD, name: "Mala", block: "empuje", variant: "", days: [0, 1, 2, 3, 4, 5, 6],
    secs: [{ id: IMG, name: "Sección" }], groups: { [IMG + "g"]: { kind: "sup", rounds: 2, rest: 5 } },
    exercises: [{ name: "Flexiones", sec: IMG, grp: IMG + "g", sets: 2, reps: 8, type: "reps" }, { name: "Plancha", sec: IMG, grp: IMG + "g", sets: 1, reps: 20, type: "time" }] }],
  sessions: [{ id: IMG, rid: BAD, start: T0, end: T0 + 600000, routine: "Mala", block: "empuje", exercises: [{ name: "Flexiones", sets: [{ reps: 8, done: true }] }] }],
  plans: [{ id: BAD, start: "2026-12-21", phases: [{ variant: "A", weeks: 1 }] }],
  supplements: [{ id: IMG, name: "Creatina" }],
  diary: { "2026-12-20": { supp: { [IMG]: true }, note: "ok" } },
  activities: [{ id: BAD, k: "2026-12-20", type: "Andar", km: 3 }],
  progress: { "wk.progLog": [{ t: T0, rid: BAD, to: 9 }] } };

test("importar una copia con comillas e <img onerror> en los ids no ejecuta nada y los limpia (USU-017)", async ({ page }) => {
  const errors = await openApp(page, { clock: T0 + 3 * 3600e3 });
  await page.evaluate(() => { window.__pwn = 0; });
  await nav(page, "data"); await page.locator('[data-stab="datos"]').click();
  await page.locator("#impFile").setInputFiles({ name: "copia.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(COPY)) });
  await page.clock.runFor(800);
  // Recorre las pantallas donde salen esos ids
  for (const t of ["train", "routines", "progress", "diary", "data"]) { const b = page.locator(`nav [data-tab="${t}"]`); if (await b.count()) { await b.click(); await page.clock.runFor(300); } }
  await page.evaluate(() => document.querySelector("[autofocus]")?.focus());
  expect(await page.evaluate(() => window.__pwn)).toBe(0);
  expect(await page.locator("img[src=x]").count()).toBe(0);
  const OK = /^[A-Za-z0-9_-]{1,64}$/;
  const rs = await ls(page, "wk.routines"), ss = await ls(page, "wk.sessions");
  const r = rs.find(x => x.name === "Mala"); expect(r.id).toMatch(OK);
  expect(r.secs[0].id).toMatch(OK); expect(r.exercises[0].sec).toBe(r.secs[0].id);         // referencias al día
  const gk = Object.keys(r.groups)[0]; expect(gk).toMatch(OK); expect(r.exercises[1].grp).toBe(gk);
  const s = ss.find(x => x.routine === "Mala"); expect(s.id).toMatch(OK); expect(s.rid).toBe(r.id);
  expect(errors).toEqual([]);
});
