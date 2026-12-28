// Web beta (…/beta/): guarda sus datos aparte de la principal. Desde USU-019, la beta se retira: ahí está la app normal con un aviso
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
test("la beta no ve ni toca los datos de la principal", async ({ context }) => {
  await context.route("**/beta/**", async route => { const u = new URL(route.request().url()); let p = u.pathname.replace(/^\/beta\//, "") || "index.html";
    try { await route.fulfill({ body: readFileSync(p), contentType: p.endsWith(".html") || p === "index.html" ? "text/html" : undefined }); } catch { await route.fulfill({ status: 404 }); } });
  const seed = (name) => `localStorage.setItem('wk.welcomed','true');localStorage.setItem('wk.catalog','false');localStorage.setItem('wk.routines',JSON.stringify([{id:'x',name:'${name}',exercises:[]}]))`;
  const main = await context.newPage(); await main.goto("./"); await main.evaluate(seed("PRINCIPAL"));
  const beta = await context.newPage(); await beta.goto("./beta/"); await beta.evaluate(seed("BETA"));
  await expect(beta.locator("#betaTag")).toBeVisible();
  const keys = await main.evaluate(() => Object.keys(localStorage));
  expect(keys).toContain("beta:wk.routines"); expect(JSON.parse(await main.evaluate(() => localStorage.getItem("wk.routines")))[0].name).toBe("PRINCIPAL");
  expect(JSON.parse(await beta.evaluate(() => localStorage.getItem("wk.routines")))[0].name).toBe("BETA");
  // USU-019: la beta se retira. En …/beta/ está la app normal con sus datos y un aviso para pasarlos a Usus
  await beta.reload(); await beta.waitForTimeout(400);
  const n = beta.locator(".betaret");
  await expect(n.locator("#brT")).toHaveText("La beta de Usus se retira");
  await expect(n.locator("li")).toHaveText(["Exporta tus datos.", "Abre Usus.", "Ajustes › Datos y copias › Importar."]);
  await expect(n.locator('a[href="../app/"]')).toHaveText("Abrir Usus");
  const [dl] = await Promise.all([beta.waitForEvent("download"), n.locator('[data-act="exp-all"]').click()]);
  const j = JSON.parse(readFileSync(await dl.path(), "utf8")); expect(j.routines.map(r => r.name)).toEqual(["BETA"]);   // exporta los datos de la beta
  expect(JSON.parse(await main.evaluate(() => localStorage.getItem("beta:wk.routines")))[0].name).toBe("BETA");          // no se borra nada
  await main.reload(); await main.waitForTimeout(300); await expect(main.locator(".betaret")).toHaveCount(0);           // en la app normal, sin aviso
});
