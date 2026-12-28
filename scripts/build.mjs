// Monta index.html a partir de src/:
//   src/index.html  esqueleto de la página, con las marcas /*@css*/ y /*@js*/
//   src/css/*.css   estilos, en orden de nombre (01-…, 02-…)
//   src/js/*.js     código, en orden de nombre; va todo dentro del mismo bloque (() => { … })()
//                   90-i18n.js es el diccionario de traducciones: lo genera scripts/i18n.mjs, no se edita a mano
// index.html se genera y se sube al repositorio (la web, el APK y las pruebas lo usan tal cual): no lo edites, edita src/.
// Uso: node scripts/build.mjs           escribe index.html
//      node scripts/build.mjs --check   falla si index.html no está al día con src/
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

export function assemble(root = ".") {
  const shell = readFileSync(`${root}/src/index.html`, "utf8");
  const cat = ext => readdirSync(`${root}/src/${ext}`).filter(f => f.endsWith("." + ext)).sort()
    .map(f => readFileSync(`${root}/src/${ext}/${f}`, "utf8")).join("");
  for (const m of ["/*@css*/\n", "/*@js*/\n"]) if (!shell.includes(m)) throw new Error(`src/index.html sin la marca ${m.trim()}`);
  return withCsp(shell.replace("/*@css*/\n", () => cat("css")).replace("/*@js*/\n", () => cat("js")));
}
/* USU-021: política de seguridad (CSP) en un <meta>, sin código en línea salvo el de la propia página, permitido por su
   hash (se recalcula en cada montaje). Lo demás que necesita Usus: relés (wss:), Blossom y GitHub (https:), fotos de
   perfil (https:), imágenes generadas (data:, blob:) y estilos en línea. www.mjs la vuelve a calcular para el APK. */
export function withCsp(html) {
  html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, "");
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
  const csp = ["default-src 'self'", `script-src 'self' ${hashes.join(" ")}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https:",
    "connect-src 'self' https: wss:", "font-src 'self'", "media-src 'self' data: blob:", "worker-src 'self'", "manifest-src 'self'",
    "object-src 'none'", "base-uri 'self'", "form-action 'none'"].join("; ");
  return html.replace('<meta charset="utf-8">\n', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n`);
}
export function build(root = ".") { writeFileSync(`${root}/index.html`, assemble(root)); }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) {
    if (assemble() !== readFileSync("index.html", "utf8")) { console.error("index.html no está al día con src/. Ejecuta: npm run build"); process.exit(1); }
    console.log("index.html al día con src/");
  } else { build(); console.log("index.html montado desde src/"); }
}
