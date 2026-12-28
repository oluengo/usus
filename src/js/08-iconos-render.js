/* ---------- Iconos ---------- */
const ICON = {
  train: '<svg viewBox="0 0 24 24"><path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/></svg>',
  routines: '<svg viewBox="0 0 24 24"><path d="M4 4h4v16H4zM10 4h4v16h-4zM15.5 5.2l3.9-1 3.6 14.5-3.9 1z"/></svg>',
  diary: '<svg viewBox="0 0 24 24"><path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6zM6 3v18M10 8h5M10 12h5"/></svg>',
  history: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  stats: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  data: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>'
};
const QICO = {
  list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
  free: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  act: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="13" cy="4.5" r="1.8"/><path d="M7 21l3-6 3 2v5M10 15l1-5-3 1-2 3M11 10l3 2 3-1"/></svg>'
};
const MORE_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>';
const PRINT_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><path d="M6 14h12v7H6z"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>';
const PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5.5l10 6.5-10 6.5z"/></svg>';

function renderTabs() {
  const items = [["train",T("Hoy")],["diary",T("Diario")],["stats",T("Progreso")],["routines",T("Biblioteca")],["data",T("Ajustes")]]  // 3.10.0: por uso diario;
  $("#tabs").innerHTML = items.map(([k, l]) =>
    `<button data-tab="${esc(k)}" ${state.tab === k ? 'aria-current="page"' : ""}>${ICON[k]}<span>${l}</span></button>`).join("");
}

function render() {
  renderTabs(); syncAwake(); tmrSync();
  if (state.tab === "history") state.tab = "diary";
  const v = state.actForm ? viewActForm : state.tab === "data" && state.link ? viewLink : { train: viewTrain, routines: viewRoutines, diary: viewDiary, stats: viewStats, data: viewData }[state.tab];
  const mb = document.querySelector(".mbox.dsh"), mbTop = mb ? mb.scrollTop : 0;
  $("#app").innerHTML = betaRetire() + v() + focusView() + welcomeModal() + noticeModal() + planWeekModal() + planMenuModal() + newsModal() + nsBkModal() + pesoModal() + cycAckModal() + savedModal() + shareSessModal() + shareRoutModal() + incomingModal() + profPickModal() + profFormModal() + profEditModal() + profCopyModal() + issueModal() + gpModal() + xpickModal() + ownMatModal() + catAskModal() + updAskModal() + updSheetModal() + progChangeModal() + aiModal() + aipModal() + csvModal() + swapModal() + dayNoteModal() + nsPostModal() + exInfoModal();
  if (mb) { const nb = document.querySelector(".mbox.dsh"); if (nb) nb.scrollTop = mbTop; }
  if (state.tab === "train" && state.active && !state.actForm) tick();
  if (state.shareSess && SHOPT().img) sessPreview();
  document.body.classList.toggle("edw", state.tab === "routines" && !!state.editing && !state.print);
  document.body.classList.toggle("rtw", state.tab === "routines" && !state.editing && !state.print);
  document.body.classList.toggle("stw", state.tab === "data" && !state.link);
  if (state.print) fitPrint();
  fitAreas();
}
/* Textos que se editan (recetas del menú, notas…): alto fijo según el texto, sin redimensionar a mano. Con
   field-sizing lo hace el navegador; si no, se mide. Dentro de un desplegable cerrado se mide al abrirlo. */
const FIT_CSS = typeof CSS !== "undefined" && CSS.supports?.("field-sizing", "content");
function fitArea(t) { if (FIT_CSS || !t.offsetParent) return; t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; }
function fitAreas(root = document) { if (!FIT_CSS) root.querySelectorAll("textarea.autofit").forEach(fitArea); }
document.addEventListener("input", ev => { if (ev.target.matches?.("textarea.autofit")) fitArea(ev.target); });
document.addEventListener("toggle", ev => { if (ev.target.open) fitAreas(ev.target); }, true);

/* Cabecera estándar de las ventanas: [‹ atrás (pasos)] título [✕ cerrar]. Fija arriba al desplazar. */
const II = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>';   // ficha (información)
const XI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>', LI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
function mHead(id, title, close, o = {}) {
  return `<div class="mhead">${o.back ? `<button class="mic" data-act="${esc(o.back)}" aria-label="${T("Atrás")}">${LI}</button>` : ""}<h2 id="${id}">${title}</h2>${close ? `<button class="mic" data-act="${esc(close)}" aria-label="${T("Cerrar")}">${XI}</button>` : ""}</div>${o.sub ? `<p class="msub">${o.sub}</p>` : ""}`;
}
/* Pasos de un proceso: barra por segmentos y «Paso n de m · nombre» */
const mSteps = (names, cur) => `<div class="msteps" aria-label="${T("Paso {n} de {m}", { n: cur + 1, m: names.length })}"><div class="msegs">${names.map((_, i) => `<i class="${i < cur ? "done" : i === cur ? "on" : ""}"></i>`).join("")}</div><small>${T("Paso {n} de {m}", { n: cur + 1, m: names.length })} · ${names[cur]}</small></div>`;
