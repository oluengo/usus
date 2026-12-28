// USU-021: política de seguridad (CSP). Segunda barrera después de USU-017: el código metido en la página no se ejecuta.
import { test, expect } from "@playwright/test";
import { openApp, nav } from "./helpers.mjs";

const watch = page => page.addInitScript(() => { window.__csp = []; document.addEventListener("securitypolicyviolation", e => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`)); });

test("CSP: un manejador metido en la página no se ejecuta, y la app no choca con la política (USU-021)", async ({ page }) => {
  await watch(page);
  const errors = await openApp(page, { csp: false });   // aquí se provocan a propósito
  expect(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content")).toContain("script-src 'self' 'sha256-");
  await page.evaluate(() => { window.__pwn = 0; document.body.insertAdjacentHTML("beforeend", `<img src="data:," onerror="window.__pwn=1"><a id="jsx" href="javascript:window.__pwn=2">x</a>`); });
  await page.waitForTimeout(300); await page.locator("#jsx").click().catch(() => {}); await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__pwn)).toBe(0);
  const v = await page.evaluate(() => window.__csp); expect(v.length).toBeGreaterThan(0);     // lo ha bloqueado la CSP
  await page.evaluate(() => { window.__csp = []; });
  // Recorre la app: Hoy, Rutinas, Diario, Progreso y cada pantalla de Ajustes; Nostr (relés wss:) y una imagen https:
  for (const t of ["train", "routines", "diary", "progress"]) { const b = page.locator(`nav [data-tab="${t}"]`); if (await b.count()) { await b.click(); await page.waitForTimeout(150); } }
  await nav(page, "data");
  for (const k of await page.locator("[data-stab]").evaluateAll(b => b.map(x => x.dataset.stab))) { await nav(page, "data"); await page.locator(`[data-stab="${k}"]`).click(); await page.waitForTimeout(100); }
  await page.evaluate(async () => { try { new WebSocket("wss://relay.test"); } catch {} const i = new Image(); i.src = "https://img.example/x.png"; document.body.append(i);
    try { await fetch("https://api.github.com/repos/oluengo/usus/releases/latest"); } catch {} await new Promise(r => setTimeout(r, 300)); });
  expect(await page.evaluate(() => window.__csp)).toEqual([]);
  expect(errors).toEqual([]);
});
