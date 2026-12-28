/* ---------- Actualizaciones (USU-015): aviso de versiones nuevas, solo en el APK ----------
   Opcional y de serie en No. Con Sí: como mucho una vez al día, al abrir la app; nunca en segundo plano, con un tiempo
   de espera corto y sin reintentos. Solo pregunta a api.github.com por la última release estable (el canal beta se
   retiró en USU-019) y no envía ningún dato. «Buscar ahora» funciona aunque el aviso esté en No.
   El aviso y «Buscar ahora» llevan a «Actualizar a X»: se actualiza dentro de la app, como Mimamori (UsusUpdate, nativo):
   descarga el APK de la release, comprueba la firma y Android pide confirmación. Nunca se instala sola. La PWA, sola. */
const UPD_API = "https://api.github.com/repos/oluengo/usus/releases/latest";
const UPD_MS = 6000;
const updOn = () => LS.get("wk.updOn", false) === true;
const updMine = () => APP_VERSION;
const updParts = v => { const m = /(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?/.exec(String(v || "")); return m ? [+m[1], +m[2], +m[3], +(m[4] || 0)] : null; };
const updNewer = (a, b) => { const x = updParts(a), y = updParts(b); if (!x || !y) return false; for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const updChannel = () => T("canal estable");
/* Versión nueva encontrada (y aún no instalada) */
const updFound = () => { const f = LS.get("wk.updFound", null); return f && updNewer(f.v, updMine()) ? f : null; };
const updSafeUrl = u => /^https:\/\/github\.com\/oluengo\/usus\/releases\//.test(String(u || "")) ? u : REL_URL;

async function updFetch() {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), UPD_MS);
  try {
    const r = await fetch(UPD_API, { signal: ac.signal, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json(), v = (/(\d+\.\d+\.\d+(?:-beta\.\d+)?)/.exec(`${j.name || ""} ${j.tag_name || ""}`) || [])[1];
    if (!v) throw new Error("sin versión");
    /* El APK de su canal: usus-X.apk o usus-beta-X-beta.N.apk, solo de las releases de Usus; su tamaño y su SHA-256 (si GitHub lo publica) */
    const a = (j.assets || []).find(x => x.name === `usus-${v}.apk` && /^https:\/\/github\.com\/oluengo\/usus\/releases\/download\//.test(x.browser_download_url || ""));
    const sha = /^sha256:([0-9a-f]{64})$/i.exec(a?.digest || "")?.[1] || "";
    return { v, url: updSafeUrl(j.html_url), ...(a ? { apk: a.browser_download_url, size: +a.size || 0, sha } : {}) };
  } finally { clearTimeout(to); }
}
const updPlug = () => (isNative() && window.Capacitor?.Plugins?.UsusTimer) || null;
/* Notificación del sistema, una vez por versión. Si no se puede (permiso negado), el aviso sale en Hoy y en Ajustes. */
async function updNotify(f) {
  if (LS.get("wk.updNotified", null) === f.v) return;
  LS.set("wk.updNotified", f.v);
  let shown = false;
  try { const r = await updPlug()?.update?.({ title: T("Usus {v} disponible", { v: f.v }), text: T("Tienes la {v}. Toca para ver las novedades y descargarla.", { v: updMine() }), url: f.url, channel: T("Versiones nuevas") }); shown = !!r?.shown; } catch {}
  if (!shown) { LS.set("wk.updFound", { ...f, inApp: true }); render(); }
}
/* Al abrir la app, con el aviso activado: como mucho una vez al día */
async function updAuto() {
  if (!isNative() || !updOn()) return;
  const today = dayKey(Date.now()); if (LS.get("wk.updDay", null) === today) return;
  LS.set("wk.updDay", today);   // antes de mirar: sin reintentos ese día, aunque falle
  try {
    const x = await updFetch();
    if (updNewer(x.v, updMine())) { const old = LS.get("wk.updFound", null); LS.set("wk.updFound", old?.v === x.v ? { ...old, ...x } : x); await updNotify(x); }
    else LS.set("wk.updFound", null);
  } catch {}
}
/* «Buscar ahora»: tres resultados (hay nueva · al día · sin conexión) */
async function updCheckNow() {
  if (state.updBusy) return;
  state.updBusy = true; state.updRes = null; render();
  let res;
  try {
    const x = await updFetch();
    if (updNewer(x.v, updMine())) { const old = LS.get("wk.updFound", null); LS.set("wk.updFound", old?.v === x.v ? { ...old, ...x } : x); res = { k: "new", ...x }; }
    else { LS.set("wk.updFound", null); res = { k: "ok" }; }
  } catch { res = { k: "off" }; }
  state.updBusy = false; state.updRes = res; render();
}
async function updSet(on) {
  LS.set("wk.updOn", on); LS.set("wk.updAsked", true);
  if (on) { try { await updPlug()?.ask?.(); } catch {} LS.set("wk.updDay", null); updAuto(); }   // Android 13+: el permiso se pide solo al activarlo
  render();
}
/* En el APK, «Actualizar a X» (dentro de la app); si la release no trae el APK, su página */
const updLink = f => f.apk && updNat() ? `<button class="btn small primary" data-act="upd-open">${T("Actualizar a {v}", { v: esc(f.v) })}</button>`
  : `<a class="btn small primary" href="${esc(f.url)}" target="_blank" rel="noopener">${T("Ver y descargar")} ↗</a>`;
const updNat = () => (isNative() && window.Capacitor?.Plugins?.UsusUpdate) || null;
/* «Actualizar a X»: antes de empezar, novedades, tamaño, los 4 pasos; después, la barra de progreso */
function updOpen() { const f = updFound() || (state.updRes?.k === "new" ? state.updRes : null); if (!f) return; state.updSheet = { f, st: "info" }; render(); }
async function updGo() {
  const u = state.updSheet, P = updNat(); if (!u || !P || ["dl", "inst"].includes(u.st)) return;
  let ok = true; try { ok = !!(await P.canInstall())?.ok; } catch {}
  if (!ok) { u.st = "perm"; render(); try { await P.settings(); } catch {} return; }   // solo la primera vez: Android abre sus ajustes
  u.st = "dl"; u.p = 0; u.err = null; render();
  let r; try { r = await P.install({ url: u.f.apk, sha256: u.f.sha || "" }); } catch { r = { ok: false, err: "fail" }; }
  if (state.updSheet !== u) return;
  if (r?.ok) { if (u.st === "dl") u.st = "inst"; } else { u.st = "err"; u.err = r?.err || "fail"; }
  render();
}
/* Al volver de los ajustes de Android con el permiso ya activado, sigue sola */
document.addEventListener("visibilitychange", async () => {
  const u = state.updSheet; if (document.visibilityState !== "visible" || !u || u.st !== "perm") return;
  try { if ((await updNat()?.canInstall())?.ok) updGo(); } catch {}
});
function updListen() {
  const P = updNat(); if (!P?.addListener) return;
  P.addListener("progress", d => { const u = state.updSheet; if (!u || u.st !== "dl") return; u.p = d.p; const b = $("#updBar"); if (b) { b.style.width = d.p + "%"; $("#updPct").textContent = T("Descargando… {p} %", { p: d.p }); } });
  P.addListener("status", d => { const u = state.updSheet; if (!u) return;
    if (d.s === "confirm") u.st = "inst"; else if (d.s === "ok") { u.st = "done"; } else { u.st = "err"; u.err = d.s === "cancel" ? "cancel" : "fail"; } render(); });
  P.addListener("open", () => updFromNotif());
  P.pending?.().then(r => { if (r?.open) updFromNotif(); }).catch(() => {});
}
/* Al tocar la notificación: «Actualizar a X» */
function updFromNotif() { const f = updFound(); if (f) { state.tab = "data"; state.setTab = "updates"; state.updSheet = { f, st: "info" }; render(); } }
const UPD_ERR = { sign: N_("La firma no coincide. No se instala."), sha: N_("El archivo descargado no coincide con el de la release. No se instala."), net: N_("Sin conexión. Prueba más tarde."),
  old: N_("Ya tienes esta versión o una más nueva."), pkg: N_("El archivo no es Usus. No se instala."), cancel: N_("Instalación cancelada."), fail: N_("No se pudo instalar. Prueba más tarde.") };
function updSheetModal() {
  const u = state.updSheet; if (!u) return "";
  const f = u.f, mb = f.size ? (f.size / 1048576).toLocaleString(LOC(), { maximumFractionDigits: 1 }) : "";
  const busy = u.st === "dl" || u.st === "inst";
  const body = u.st === "info" ? `
      <p style="margin:0"><a href="${esc(f.url)}" target="_blank" rel="noopener">${T("Novedades de la {v}", { v: esc(f.v) })} ↗</a>${mb ? ` · ${T("Tamaño: {n} MB", { n: mb })}` : ""}</p>
      <ol class="updsteps">
        <li>${T("Se descarga desde GitHub (mejor con wifi).")}</li>
        <li>${T("Usus comprueba la firma: solo se instala si es la misma que la de la app que tienes.")}</li>
        <li>${T("Solo la primera vez: Android pide el permiso «Instalar apps desconocidas». Se abren sus ajustes, lo activas y vuelves.")}</li>
        <li>${T("Confirmas en Android. Tus datos se conservan.")}</li>
      </ol>
      <p class="note" style="margin:0">${T("Vale aunque la instalaras desde Zapstore u Obtainium: es el mismo APK y la misma firma.")}</p>`
    : u.st === "perm" ? `<p style="margin:0">${T("Para instalar, Android necesita que actives «Instalar apps desconocidas» para Usus. Actívalo en los ajustes que se abren y vuelve: seguirá sola.")}</p>`
    : u.st === "dl" ? `<div class="updprog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${u.p || 0}"><span id="updBar" style="width:${u.p || 0}%"></span></div><p class="muted" id="updPct" role="status" style="margin:6px 0 0">${T("Descargando… {p} %", { p: u.p || 0 })}</p>`
    : u.st === "inst" ? `<div class="updprog"><span style="width:100%"></span></div><p role="status" style="margin:6px 0 0">${T("Firma comprobada. Confirma la instalación en Android.")}</p>`
    : u.st === "done" ? `<p role="status" style="margin:0">${T("Actualizada. Si no se ha reiniciado sola, vuelve a abrir Usus.")}</p>`
    : `<p class="upderr" role="alert" style="margin:0">${T(UPD_ERR[u.err] || UPD_ERR.fail)}</p>`;
  const btns = u.st === "info" ? `<button class="btn" style="flex:1" data-act="upd-close">${T("Ahora no")}</button><button class="btn primary" style="flex:1" data-act="upd-go">${T("Actualizar")}</button>`
    : u.st === "perm" ? `<button class="btn" style="flex:1" data-act="upd-close">${T("Ahora no")}</button><button class="btn primary" style="flex:1" data-act="upd-perm">${T("Abrir ajustes")}</button>`
    : busy ? "" : `<button class="btn" style="flex:1" data-act="upd-close">${T("Cerrar")}</button>${u.st === "err" && !["sign", "sha", "pkg", "old"].includes(u.err) ? `<button class="btn primary" style="flex:1" data-act="upd-go">${T("Reintentar")}</button>` : ""}`;
  return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="usT"><div class="mbox">
    ${mHead("usT", T("Actualizar a {v}", { v: esc(f.v) }), busy ? "" : "upd-close")}
    ${body}
    ${btns ? `<div class="row" style="margin-top:14px">${btns}</div>` : ""}
  </div></div>`;
}
/* Ajustes → Actualizaciones */
function updatesView() {
  if (!isNative()) return `<div class="panel"><div class="row" style="justify-content:space-between;align-items:baseline"><b style="font-size:1.05rem">Usus ${APP_VERSION}${BETA ? " beta" : ""}</b></div>
      <p class="muted" style="font-size:.88rem;margin:6px 0 0">${T("La web se actualiza sola.")}</p>
      <div class="row" style="margin-top:12px;flex-wrap:wrap"><button class="btn small" data-act="news-open">${T("Novedades de la {v}", { v: APP_VERSION })}</button></div></div>`;
  const r = state.updRes, f = updFound();
  const res = state.updBusy ? `<p class="updres" role="status">${T("Buscando…")}</p>`
    : r?.k === "new" ? `<div class="updres new" role="status"><span>${T("Hay una versión nueva: {v}", { v: esc(r.v) })}</span>${updLink(r)}</div>`
    : r?.k === "ok" ? `<p class="updres ok" role="status">${T("Estás al día ({v}).", { v: esc(updMine()) })}</p>`
    : r?.k === "off" ? `<p class="updres off" role="status">${T("Sin conexión. Prueba más tarde.")}</p>`
    : f ? `<div class="updres new" role="status"><span>${T("Hay una versión nueva: {v}", { v: esc(f.v) })}</span>${updLink(f)}</div>` : "";
  return `<div class="lgroup">
      <div class="srow"><span class="t" id="updOnL">${T("Avisar de versiones nuevas")}</span><div class="seg mini" role="group" aria-labelledby="updOnL"><button data-act="upd-on" class="${updOn() ? "on" : ""}" aria-pressed="${updOn()}">${T("Sí")}</button><button data-act="upd-off" class="${updOn() ? "" : "on"}" aria-pressed="${!updOn()}">${T("No")}</button></div></div>
    </div>
    <p class="note">${T("Con el aviso activado, Usus se conecta a GitHub (api.github.com) para ver si hay versión nueva. No envía ningún dato tuyo.")}</p>
    <div class="panel" style="margin-top:12px"><p style="margin:0">${T("Versión instalada: {v} · {c}", { v: esc(updMine()), c: updChannel() })}</p>
      <div class="row" style="margin-top:10px;flex-wrap:wrap"><button class="btn small" data-act="upd-check" ${state.updBusy ? "disabled" : ""}>${T("Buscar ahora")}</button><button class="btn small" data-act="news-open">${T("Novedades de la {v}", { v: APP_VERSION })}</button></div>
      ${res}</div>
    ${updatesMore()}`;
}
/* Lo que ya había en el APK: Zapstore, Obtainium y la huella de la firma */
function updatesMore() {
  return `<div class="panel" style="margin-top:10px"><b>${T("Actualizar con Zapstore")}</b>
      <p class="muted" style="font-size:.85rem;margin:4px 0 0">${T("La tienda de apps de Nostr: instala Usus desde ella y te avisa de cada versión nueva.")}</p>
      <div class="row" style="margin-top:10px;flex-wrap:wrap"><a class="btn small" href="https://zapstore.dev/apps/io.github.oluengo.usus" target="_blank" rel="noopener">${T("Usus en Zapstore")} ↗</a><a class="btn small" href="${REL_URL}" target="_blank" rel="noopener">${T("Ver versiones")} ↗</a></div></div>
    <div class="panel" style="margin-top:10px"><b>${T("Avisos automáticos con Obtainium")}</b>
      <p class="muted" style="font-size:.85rem;margin:4px 0 0">${T("App gratuita que vigila GitHub y te avisa o instala cada versión nueva. Es opcional.")}</p>
      <ol class="muted" style="font-size:.85rem;margin:8px 0 0;padding-left:20px"><li>${T("Instala Obtainium.")}</li><li>${T("«Añadir app» y pega el enlace:")} <code>github.com/oluengo/usus</code></li></ol>
      <div class="row" style="margin-top:10px;flex-wrap:wrap"><button class="btn small" data-copy="https://github.com/oluengo/usus">${T("Copiar enlace")}</button><a class="btn small" href="https://github.com/ImranR98/Obtainium" target="_blank" rel="noopener">Obtainium ↗</a></div>
      <details style="margin-top:10px"><summary class="muted" style="font-size:.85rem;cursor:pointer">${T("Comprobar que el APK es original")}</summary><p class="muted" style="font-size:.8rem;margin:6px 0 0">${T("Huella SHA-256 del certificado de firma:")}<br><code style="word-break:break-all">${SIGN_FP}</code></p></details></div>
    <p class="note">${T("Al instalar una versión nueva encima, tus datos se mantienen.")}</p>`;
}
/* Hoy: si la notificación no se pudo mostrar (permiso negado) */
function updBanner() {
  const f = updFound(); if (!isNative() || !f || !f.inApp || f.x) return "";
  return prow("var(--accent)", T("Usus {v} disponible", { v: esc(f.v) }), T("Tienes la {v}. Toca para ver las novedades y descargarla.", { v: esc(updMine()) }),
    `${updLink(f)}<button class="btn ghost small" data-act="upd-x">${T("Ahora no")}</button>`);
}
/* Una sola vez, después de instalar o actualizar: ¿te aviso? */
function updAskModal() {
  if (!isNative() || !LS.get("wk.welcomed", false) || LS.get("wk.updAsked", false) || state.newsOpen || state.incoming || run || state.pform || state.catAsk || state.updSheet) return "";
  return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="uaT"><div class="mbox">
    ${mHead("uaT", T("¿Te aviso de versiones nuevas?"), "upd-ask-no")}
    <p class="muted" style="margin:0">${T("Usus miraría GitHub una vez al día, al abrirla. Se puede cambiar en Ajustes › Actualizaciones.")}</p>
    <div class="row" style="margin-top:14px"><button class="btn" style="flex:1" data-act="upd-ask-no">${T("No")}</button><button class="btn primary" style="flex:1" data-act="upd-ask-yes">${T("Sí, avísame")}</button></div>
  </div></div>`;
}

/* Ajustes → Privacidad: a qué se conecta Usus */
function privacyView() {
  const c = NS.cfg(), row = (t, d, on) => `<div class="srow"><span class="t">${t}<small>${d}</small></span><span class="pstat${on ? " on" : ""}">${on ? T("Activo") : T("No")}</span></div>`;
  return `<p class="ppromise">${T("Sin Nostr ni avisos de actualización, Usus no se conecta a nada.")}</p>
    <h2>${T("A qué se conecta")}</h2>
    <div class="lgroup">
      ${row("Nostr", c ? T("Relés de Nostr ({r}) para las copias cifradas y lo que publicas; Blossom, si publicas una imagen.", { r: nsRelays().map(u => u.replace(/^wss:\/\//, "")).join(", ") }) : T("Solo si conectas tu cuenta en Ajustes › Nostr."), !!c)}
      ${row(T("IA"), T("Usus no se conecta a ninguna IA: el texto para la IA lo copias o compartes tú."), false)}
      ${isNative() ? row("GitHub", T("api.github.com, solo con los avisos de actualización activados (una vez al día) o al tocar «Buscar ahora»; y github.com, al pulsar «Actualizar», para descargar el APK. No envía ningún dato tuyo."), updOn())
        : `<div class="srow"><span class="t">GitHub<small>${T("La web se descarga y se actualiza desde oluengo.github.io (GitHub Pages). Después funciona sin conexión.")}</small></span></div>`}
    </div>
    ${isNative() ? `<h2>${T("Permisos")}</h2>
    <div class="lgroup">
      <div class="srow"><span class="t">${T("Notificaciones")}<small>${T("Para la cuenta atrás del entreno y, si activas el aviso, para avisar de versiones nuevas. Para el aviso, se piden solo al activarlo.")}</small></span></div>
      <div class="srow"><span class="t">${T("Instalar apps desconocidas")}<small>${T("Solo se pide al pulsar «Actualizar», para que Usus pueda pasar a Android la versión nueva. Android pide siempre que confirmes: Usus nunca se instala sola.")}</small></span></div>
    </div>` : ""}
    <p class="note">${T("Tus datos se guardan solo en este dispositivo. Solo sale lo que exportas o compartes tú. Los enlaces (GitHub, Zapstore…) los abres tú en el navegador.")}</p>
    <div class="row" style="margin-top:10px"><a class="btn small" href="${REPO}/blob/main/PRIVACY.md" target="_blank" rel="noopener">${T("Política de privacidad")} ↗</a></div>`;
}

/* USU-019: en …/usus/beta/, aviso fijo arriba para pasar los datos de la beta a Usus. No se borra nada. */
function betaRetire() {
  if (!window.USUS_WEB_BETA) return "";
  return `<div class="betaret" role="region" aria-labelledby="brT"><b id="brT">${T("La beta de Usus se retira")}</b>
    <p>${T("Tus datos de la beta siguen aquí. Para pasarlos a Usus:")}</p>
    <ol><li>${T("Exporta tus datos.")}</li><li>${T("Abre Usus.")}</li><li>${T("Ajustes › Datos y copias › Importar.")}</li></ol>
    <div class="row"><button class="btn primary" style="flex:1" data-act="exp-all">${T("Exportar mis datos")}</button><a class="btn" style="flex:1" href="../app/">${T("Abrir Usus")}</a></div></div>`;
}
