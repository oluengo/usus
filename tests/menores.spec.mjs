// USU-018: fallos menores que se ven (material de la sesión y landing)
import { test, expect } from "@playwright/test";
import { openApp } from "./helpers.mjs";

test("sesión: si la rutina no necesita material, «Material: ninguno, solo suelo» (USU-018)", async ({ page }) => {
  const errors = await openApp(page, { data: { "wk.routines": [{ id: "r1", name: "Core en casa", block: "core", variant: "", days: [0, 1, 2, 3, 4, 5, 6], exercises: [{ name: "Plancha", sets: 2, reps: 30, type: "time" }] }] } });
  await page.getByRole("button", { name: "Empezar" }).first().click();
  await expect(page.locator(".premat").first()).toHaveText("Material: ninguno, solo suelo");
  expect(errors).toEqual([]);
});

test("landing: la fecha de la versión es texto y la galería se recorre con el teclado (USU-018)", async ({ page }) => {
  await page.route("https://api.github.com/**", r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ tag_name: "v9.9.9", name: "Usus 9.9.9", published_at: "2026-12-28T06:30:00Z", html_url: "https://github.com/oluengo/usus/releases/tag/v9.9.9", assets: [] }) }));
  await page.goto("./landing/");
  await expect(page.locator("#relDate")).toHaveText("· 28 Dec 2026");
  expect(await page.locator("#relDate").evaluate(e => e.tagName)).toBe("SPAN");
  expect(await page.locator("a:not([href]), a[href='']").count() + await page.locator("a").evaluateAll(l => l.filter(a => !a.textContent.trim() && !a.getAttribute("aria-label") && !a.querySelector("img[alt]:not([alt=''])")).length)).toBe(0);
  const g = page.locator("#gallery");
  await expect(g).toHaveAttribute("tabindex", "0"); await expect(g).toHaveAttribute("aria-label", "Take a look");
  await g.focus(); const x0 = await g.evaluate(e => e.scrollLeft); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(400);
  expect(await g.evaluate(e => e.scrollLeft)).toBeGreaterThan(x0);
});
