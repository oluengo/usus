/* ---------- Actualizaciones (USU-015): aviso de versiones nuevas, solo en el APK ----------
   Opcional y de serie en No. Con Sí: como mucho una vez al día, al abrir la app; nunca en segundo plano, con un tiempo
   de espera corto y sin reintentos. Solo pregunta a api.github.com por la última release de su canal (el APK estable,
   por la estable; el beta, por «usus-beta») y no envía ningún dato. No descarga ni instala nada: el aviso abre la
   página de la release en el navegador. «Buscar ahora» funciona aunque el aviso esté en No. La PWA se actualiza sola. */
const UPD_API = BETA ? "https://api.github.com/repos/oluengo/usus/releases/tags/usus-beta" : "https://api.github.com/repos/oluengo/usus/releases/latest";
const UPD_MS = 6000;
const updOn = () => LS.get("wk.updOn", false) === true;
/* Versión instalada: en el APK beta, con su número de compilación (3.17.0-beta.150) */
const updMine = () => BETA && window.USUS_BETA_N ? `${APP_VERSION}-beta.${window.USUS_BETA_N}` : APP_VERSION;
const updParts = v => { const m = /(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?/.exec(String(v || "")); return m ? [+m[1], +m[2], +m[3], +(m[4] || 0)] : null; };
const updNewer = (a, b) => { const x = updParts(a), y = updParts(b); if (!x || !y) return false; for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const updChannel = () => BETA ? T("canal beta") : T("canal estable");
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
    return { v, url: updSafeUrl(j.html_url) };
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
const updLink = f => `<a class="btn small primary" href="${esc(f.url)}" target="_blank" rel="noopener">${T("Ver y descargar")} ↗</a>`;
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
  if (!isNative() || !LS.get("wk.welcomed", false) || LS.get("wk.updAsked", false) || state.newsOpen || state.incoming || run || state.pform || state.catAsk) return "";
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
      ${isNative() ? row("GitHub", T("api.github.com, solo con los avisos de actualización activados (una vez al día) o al tocar «Buscar ahora». No envía ningún dato tuyo."), updOn())
        : `<div class="srow"><span class="t">GitHub<small>${T("La web se descarga y se actualiza desde oluengo.github.io (GitHub Pages). Después funciona sin conexión.")}</small></span></div>`}
    </div>
    <p class="note">${T("Tus datos se guardan solo en este dispositivo. Solo sale lo que exportas o compartes tú. Los enlaces (GitHub, Zapstore…) los abres tú en el navegador.")}</p>
    <div class="row" style="margin-top:10px"><a class="btn small" href="${REPO}/blob/main/PRIVACY.md" target="_blank" rel="noopener">${T("Política de privacidad")} ↗</a></div>`;
}
