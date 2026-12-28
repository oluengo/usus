// USU-018: la caché sin conexión no guarda una página de error como si fuera la app, ni imágenes de otros dominios
import { test, expect } from "@playwright/test";
import { openApp } from "./helpers.mjs";

test("sin conexión: navegar a una página que no existe no estropea la app guardada (USU-018)", async ({ page, context }) => {
  await openApp(page, {});
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); await page.waitForTimeout(500);                      // ya controlada por el service worker
  const r = await page.goto("./no-existe.html"); expect(r.status()).toBe(404);
  await page.waitForTimeout(300);
  const cached = await page.evaluate(async () => { const k = (await caches.keys()).find(k => k.startsWith("usus-")); const h = await (await caches.open(k)).match("index.html"); return h ? (await h.text()).includes("<title>Usus") : null; });
  expect(cached).toBe(true);
  await context.setOffline(true);
  await page.goto("./"); await expect(page.locator("nav [data-tab]").first()).toBeVisible();
  await context.setOffline(false);
});

test("la caché no guarda imágenes de otros dominios (USU-018)", async ({ page }) => {
  await openApp(page, {});
  await page.evaluate(() => navigator.serviceWorker.ready); await page.reload(); await page.waitForTimeout(500);
  await page.evaluate(async () => { const i = new Image(); i.src = "http://127.0.0.1:4321/icon-192.png?" + Date.now(); /* otro origen (mismo servidor de pruebas) */ document.body.append(i); await new Promise(r => setTimeout(r, 800)); });
  const n = await page.evaluate(async () => { let n = 0; for (const k of await caches.keys()) for (const q of await (await caches.open(k)).keys()) if (new URL(q.url).origin !== location.origin) n++; return n; });
  expect(n).toBe(0);
});
