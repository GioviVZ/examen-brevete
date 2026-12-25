(function(){
"use strict";

// Usos según el art. 9 del DS 007-2016-MTC, modificado por el DS 012-2022-MTC.
const CATEGORIES = {
  "1":  { desc: "Auto y camioneta particular", use: "Autos, camionetas y minibuses de uso particular, y vehículos de carga de hasta 3,5 toneladas. No sirve para hacer taxi ni para manejar moto.", label: "Categoría I",     sub: "Clase A · Categoría I",     questions: QUESTIONS },
  "2a": { desc: "Taxi, turismo y emergencia", use: "Taxi, transporte turístico y vehículos de emergencia, como ambulancias, en autos de hasta 8 asientos de pasajeros. Incluye la categoría I.", label: "Categoría II-A",  sub: "Clase A · Categoría II-A",  questions: QUESTIONS.concat(typeof ESPECIFICAS_2A !== "undefined" ? ESPECIFICAS_2A : []) },
  "2b": { desc: "Minibús y camión mediano", use: "Transporte de pasajeros en vehículos de más de 8 asientos y hasta 6 toneladas, y camiones de más de 3,5 y hasta 12 toneladas. Incluye I y II-A.", label: "Categoría II-B",  sub: "Clase A · Categoría II-B",  questions: QUESTIONS.concat(typeof ESPECIFICAS_2B !== "undefined" ? ESPECIFICAS_2B : []) },
  "3a": { desc: "Ómnibus de más de 6 toneladas", use: "Ómnibus de pasajeros de más de 6 toneladas, urbanos o interprovinciales. Incluye I, II-A y II-B.", label: "Categoría III-A", sub: "Clase A · Categoría III-A", questions: QUESTIONS.concat(typeof ESPECIFICAS_3A !== "undefined" ? ESPECIFICAS_3A : []) },
  "3b": { desc: "Camión pesado y tráiler", use: "Camiones de más de 12 toneladas, con o sin remolque. Incluye I, II-A y II-B.", label: "Categoría III-B", sub: "Clase A · Categoría III-B", questions: QUESTIONS.concat(typeof ESPECIFICAS_3B !== "undefined" ? ESPECIFICAS_3B : []) },
  "3c": { desc: "Ómnibus y camión pesado", use: "Reúne la III-A y la III-B: ómnibus de pasajeros y camiones pesados. Incluye I, II-A y II-B.", label: "Categoría III-C", sub: "Clase A · Categoría III-C", questions: QUESTIONS.concat(typeof ESPECIFICAS_3C !== "undefined" ? ESPECIFICAS_3C : []) },
  "b2a": { desc: "Bicimoto hasta 50 cc", use: "Bicimotos y trimotos de hasta 50 cc y 50 km/h, y cuatriciclos ligeros (L6), para uso particular o carga.", label: "Categoría II-A (Bicimoto)", sub: "Clase B · Categoría II-A (bicimotos hasta 50cc)", questions: typeof QUESTIONS_B !== "undefined" ? QUESTIONS_B : [] },
  "b2b": { desc: "Moto lineal", use: "Motos de más de 50 cc, con o sin sidecar, y cuatriciclos (L7), para uso particular o carga. Incluye la II-A de Clase B.", label: "Categoría II-B (Moto)",     sub: "Clase B · Categoría II-B (motos lineales)", questions: typeof QUESTIONS_B !== "undefined" ? QUESTIONS_B : [] },
  "b2c": { desc: "Mototaxi y trimoto de carga", use: "Mototaxis para llevar pasajeros y trimotos de carga de hasta 1 tonelada. Incluye la II-A y la II-B de Clase B.", label: "Categoría II-C (Mototaxi)", sub: "Clase B · Categoría II-C (mototaxis)",      questions: typeof QUESTIONS_B2C !== "undefined" ? QUESTIONS_B2C : [] },
};
// Link de pago (Mercado Pago u otro) para el botón de donación. Vacío = todavía
// no configurado; el botón muestra un mensaje amable en vez de un enlace roto.
const SUPPORT_LINK = "https://link.mercadopago.com.pe/paraelchaufa";
const SUPPORT_DISMISS_KEY = "brevete_support_dismissed";

const CAT_KEY = "brevete_category";
function loadCategory(){
  try{ const v = localStorage.getItem(CAT_KEY); return CATEGORIES[v] ? v : "1"; }
  catch(e){ return "1"; }
}
function saveCategory(v){ try{ localStorage.setItem(CAT_KEY, v); }catch(e){} }

// Sin licencia guardada se usa la A I por dentro, pero el inicio pide elegir una.
function hasSavedCategory(){
  try{ return !!CATEGORIES[localStorage.getItem(CAT_KEY)]; }catch(e){ return false; }
}

// Las páginas simulacro-*.html enlazan con ?licencia=2b para abrir ya elegida.
function licenseFromUrl(){
  const k = new URLSearchParams(location.search).get("licencia");
  if (!k || !Object.keys(CATEGORIES).includes(k)) return null;
  saveCategory(k);
  history.replaceState(null, "", location.pathname + location.hash);
  return k;
}
const urlCat = licenseFromUrl();
let currentCat = urlCat || loadCategory();
let licenseChosen = !!urlCat || hasSavedCategory();
let ALL, ALL_IDS, byId;
function rebuildQuestionIndex(){
  ALL = CATEGORIES[currentCat].questions;
  ALL_IDS = ALL.map(q => q.id);
  byId = {};
  ALL.forEach(q => byId[q.id] = q);
}
rebuildQuestionIndex();
const EXAM_SIZE = 40;
const PASS_SCORE = 35;

function setCategory(catKey){
  if (!CATEGORIES[catKey] || (catKey === currentCat && licenseChosen)) return;
  const changed = catKey !== currentCat;
  currentCat = catKey;
  licenseChosen = true;
  saveCategory(catKey);
  if (changed){
    rebuildQuestionIndex();
    session = null;
    pendingResume = null;
    clearSessionState();
  }
  updateBrandSub();
  go("home");
  // El selector se pliega al elegir: volver arriba, al botón que sigue.
  window.scrollTo(0,0);
  const next = app.querySelector('.hero-actions [data-arg="exam-setup"]');
  if (next) next.focus({preventScroll:true});
}
function updateBrandSub(){
  const sub = document.querySelector(".brand-sub");
  if (sub) sub.textContent = licenseChosen ? CATEGORIES[currentCat].sub : "Elige tu licencia";
}

// ---------------- SESIÓN GUARDADA (recuperar tras cerrar/recargar) ----------------
const SESSION_KEY = "brevete_session";
function saveSessionState(){
  if (!session){ clearSessionState(); return; }
  try{
    localStorage.setItem(SESSION_KEY, JSON.stringify({
      cat: currentCat, mode: session.mode, queue: session.queue, index: session.index,
      answers: session.answers, timerSec: session.timerSec, durationSec: session.durationSec,
      examTimeLeft: session.examTimeLeft, revealed: session.revealed, startedAt: session.startedAt,
      savedAt: Date.now(),
    }));
  }catch(e){}
}
function loadSessionState(){
  try{ const raw = localStorage.getItem(SESSION_KEY); return raw ? JSON.parse(raw) : null; }
  catch(e){ return null; }
}
function clearSessionState(){ try{ localStorage.removeItem(SESSION_KEY); }catch(e){} }

let STATE = loadState();
let session = null; // sesión activa de estudio/examen/refuerzo
let pendingResume = null; // sesión guardada pendiente de reanudar, mostrada como banner en el inicio
let view = "home";

(function restorePendingSession(){
  const saved = loadSessionState();
  if (!saved) return;
  if (saved.cat !== currentCat || !saved.queue || !saved.queue.length){ clearSessionState(); return; }
  // Una sesión vieja puede traer preguntas que ya no están en el banco.
  if (!saved.queue.every(id => byId[id])){ clearSessionState(); return; }
  pendingResume = saved;
})();

const app = document.getElementById("app");

function showConfirm(message, onConfirm, confirmLabel){
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true" aria-label="Confirmar acción">
    <p>${message}</p>
    <div class="modal-actions">
      <button class="btn-ghost" data-modal="cancel">Cancelar</button>
      <button class="btn-danger" data-modal="ok">${confirmLabel || "Confirmar"}</button>
    </div>
  </div>`;
  const returnFocus = document.activeElement;
  const background = Array.from(document.body.children).filter(el => !["SCRIPT", "STYLE"].includes(el.tagName));
  const previousInert = background.map(el => el.inert);
  background.forEach(el => { el.inert = true; });
  function close(){
    overlay.remove();
    background.forEach((el, i) => { el.inert = previousInert[i]; });
    if (returnFocus && returnFocus.isConnected) returnFocus.focus({preventScroll:true});
  }
  document.body.appendChild(overlay);
  const cancel = overlay.querySelector('[data-modal="cancel"]');
  const ok = overlay.querySelector('[data-modal="ok"]');
  cancel.focus({preventScroll:true});
  overlay.addEventListener("keydown", e => {
    if (e.key === "Escape"){ e.preventDefault(); close(); }
    if (e.key === "Tab"){
      e.preventDefault();
      (document.activeElement === cancel ? ok : cancel).focus();
    }
  });
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay || e.target.dataset.modal === "cancel"){ close(); }
    else if (e.target.dataset.modal === "ok"){ close(); onConfirm(); }
  });
}

function fmtTime(sec){
  sec = Math.max(0, Math.round(sec));
  const m = Math.floor(sec/60), s = sec%60;
  return `${m}:${String(s).padStart(2,"0")}`;
}
function letter(i){ return ["A","B","C","D"][i]; }
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function catOf(q){ return (q.sign || q.diagram) ? "senales" : "normas"; }
function pct(n,d){ return d>0 ? Math.round((n/d)*100) : 0; }
function ring(percent, colorVar){
  return `background: conic-gradient(var(${colorVar||"--primary"}) ${percent}%, var(--ring-bg) 0)`;
}

// Íconos de línea propios (24x24, heredan color con currentColor) — reemplazan los emoji.
const ICON = {
  arrow: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  sign: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5l8 8-8 8-8-8z"/><path d="M12 18.5V22"/></svg>`,
  back: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>`,
  down: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>`,
  book: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5c2-1 5-1 8 0v13c-3-1-6-1-8 0z"/><path d="M20 5.5c-2-1-5-1-8 0v13c3-1 6-1 8 0z"/></svg>`,
  stopwatch: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9v4.5l3 2"/><path d="M9.5 2.5h5"/><path d="M18.5 5.2l1.3-1.3"/></svg>`,
  repeat: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 0 1 13.7-5.7L20 8.5"/><path d="M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.7 5.7L4 15.5"/><path d="M4 20v-4.5h4.5"/></svg>`,
  chart: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10"/><path d="M12 20V4"/><path d="M20 20v-7"/><path d="M3 20h18"/></svg>`,
  check: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>`,
  cross: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
  hourglass: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12M6 21h12"/><path d="M7 3c0 4 3.5 5 3.5 9s-3.5 5-3.5 9"/><path d="M17 3c0 4-3.5 5-3.5 9s3.5 5 3.5 9"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z"/></svg>`,
  external: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 5h5v5"/><path d="M10 14 19 5"/><path d="M19 13v6H5V5h6"/></svg>`,
};

function go(v, opts){ view = v; session = session; render(opts); }

// ---------------- RENDER DISPATCH ----------------
let renderedLocation = null;
function render(){
  const location = view + (view === "running" && session ? ":" + session.mode + ":" + session.index + ":" + session.queue[session.index] : "");
  const changed = location !== renderedLocation;
  const initial = renderedLocation === null;
  const previousFocus = document.activeElement;
  const focusAction = previousFocus && previousFocus.dataset.action;
  const focusArg = previousFocus && previousFocus.dataset.arg;
  document.body.classList.toggle("is-running", view === "running");
  if (view === "home") app.innerHTML = viewHome();
  else if (view === "study-setup") app.innerHTML = viewStudySetup();
  else if (view === "reinforce-setup") app.innerHTML = viewReinforceSetup();
  else if (view === "exam-setup") app.innerHTML = viewExamSetup();
  else if (view === "running") app.innerHTML = viewRunning();
  else if (view === "session-summary") app.innerHTML = viewSessionSummary();
  else if (view === "exam-results") app.innerHTML = viewExamResults();
  else if (view === "stats") app.innerHTML = viewStats();
  app.querySelectorAll(".chip").forEach(c => c.setAttribute("aria-pressed", c.classList.contains("active")));
  app.querySelectorAll(".field").forEach((field, i) => {
    const label = field.querySelector("label:not([for])");
    if (label){
      const heading = document.createElement("div");
      heading.className = "field-label";
      heading.id = "field-label-" + i;
      heading.textContent = label.textContent;
      label.replaceWith(heading);
      field.setAttribute("role", "group");
      field.setAttribute("aria-labelledby", heading.id);
    }
  });
  if (changed){
    window.scrollTo(0,0);
    if (!initial) app.focus({preventScroll:true});
  } else if (focusAction){
    const target = view === "running" && session.mode !== "exam" && session.revealed
      ? app.querySelector('[data-action="next-question"]')
      : Array.from(app.querySelectorAll("[data-action]")).find(el => el.dataset.action === focusAction && el.dataset.arg === focusArg);
    if (target) target.focus({preventScroll:true});
  }
  renderedLocation = location;
  if (window.mountAds) window.mountAds();
  updateNav();
  if (view === "running" && session) saveSessionState();
}

function updateNav(){
  document.querySelectorAll(".navbtn").forEach(b => {
    const activeView = view === "running" && session ? (session.mode === "exam" ? "exam-setup" : session.mode === "reinforce" ? "reinforce-setup" : "study-setup") : view;
    const active = b.dataset.nav === activeView;
    b.classList.toggle("active", active);
    if (active) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
}

// ---------------- HOME ----------------
function viewHome(){
  const dueCount = ALL_IDS.filter(id => isDue(STATE, id)).length;
  const s = computeStats(STATE, ALL);
  const streak = computeStreak(STATE);
  return `
  ${resumeBanner()}
  <section class="hero">
    <div class="hero-copy">
    <h1>Simulacro del examen de conocimientos para tu brevete</h1>
    <p>${EXAM_SIZE} preguntas al azar, como en el examen del MTC. Apruebas con <strong>${PASS_SCORE}/${EXAM_SIZE}</strong>.</p>
    ${licenseChosen ? `<div class="hero-actions">
      <button class="btn-primary" data-action="nav" data-arg="exam-setup">Empezar simulacro</button>
      <button class="btn-ghost" data-action="nav" data-arg="study-setup">Estudiar a mi ritmo</button>
    </div>` : ""}
    </div>
  ${licenseChosen ? `<details class="license-picker">
    <summary>
      <span class="license-card">
        <span class="license-photo"></span>
        <span class="license-data">
          <span class="license-class">Tu licencia</span>
          <strong class="license-code">${licenseCode(currentCat)}</strong>
          <span class="license-desc">${CATEGORIES[currentCat].desc}</span>
          <span class="license-line"><span style="display:block;width:${pct(s.mastered, s.total)}%"></span></span>
        </span>
      </span>
      <span class="license-foot"><span>${s.mastered} de ${s.total} dominadas</span><span class="license-change">Cambiar licencia ${ICON.down}</span></span>
    </summary>
    ${licenseOptions()}
    <p class="license-use"><strong>${CATEGORIES[currentCat].sub.replace(/ \(.*\)/, "")}:</strong> ${CATEGORIES[currentCat].use}</p>
  </details>` : `<div class="license-picker license-start" role="group" aria-labelledby="license-start-title">
    <h2 id="license-start-title">¿Qué licencia vas a sacar?</h2>
    <p>Elige tu categoría para empezar a estudiar.</p>
    ${licenseOptions()}
  </div>`}
  </section>
  <section class="cards-grid">
    <h2>¿Cómo quieres practicar?</h2>
    ${[
      ["exam-setup", "stopwatch", "Simulacro de examen", "Con tiempo y resultado al final, como el día del examen."],
      ["study-setup", "book", "Estudiar", "Ves la respuesta correcta apenas contestas."],
      ["reinforce-setup", "repeat", "Refuerzo de fallos", "Repasa las preguntas que más te cuestan."],
      ["stats", "chart", "Estadísticas", "Mira tu avance y tus temas débiles."]
    ].map(([target,icon,title,copy]) => `<button type="button" class="action-card" data-action="nav" data-arg="${target}"><span class="ac-icon" aria-hidden="true">${ICON[icon]}</span><span class="action-copy"><span class="action-title">${title}</span><span class="action-description">${copy}</span>${target==="reinforce-setup" && dueCount>0 ? `<span class="badge">${dueCount} ${dueCount===1?"pendiente":"pendientes"}</span>` : ""}</span><span class="row-arrow" aria-hidden="true">${ICON.arrow}</span></button>`).join("")}
    <a class="resource-link" href="senales-transito.html"><span class="ac-icon" aria-hidden="true">${ICON.sign}</span><span class="action-copy"><span class="action-title">Catálogo de señales de tránsito</span><span class="action-description">64 señales con su significado</span></span><span class="resource-signs" aria-hidden="true">${["R-30F","P-3A","P-48"].map(c => `<img src="assets/signs/${c}.png" alt="" width="46" height="46" loading="lazy">`).join("")}</span><span class="row-arrow" aria-hidden="true">${ICON.arrow}</span></a>
  </section>
  <section class="progress-panel">
    <h2>Tu avance</h2>
    <div class="hero-stats">
      <div class="hero-stat"><span class="big">${streak}</span><span>${streak===1?"día seguido":"días seguidos"}</span></div>
      <div class="hero-stat"><span class="big">${s.accuracy}%</span><span>de aciertos</span></div>
      <div class="hero-stat"><span class="big">${s.mastered}/${s.total}</span><span>preguntas dominadas</span></div>
      <div class="hero-stat"><span class="big">${dueCount}</span><span>por repasar</span></div>
    </div>
  </section>
  <aside class="ad-slot" data-ad="inicio" aria-label="Publicidad" hidden><span class="ad-label">Publicidad</span></aside>
  ${homeFaq()}
  <p class="official-reference">¿Buscas el sitio del Ministerio? <a class="official-link" href="https://sierdgtt.mtc.gob.pe/" target="_blank" rel="noopener noreferrer">Simulacro oficial del MTC ${ICON.external}</a></p>`;
}

// "Categoría II-A (Bicimoto)" de Clase B -> "B II-A"
function licenseCode(k){
  return `${k.startsWith("b") ? "B" : "A"} ${CATEGORIES[k].label.replace(/^Categoría | \(.*\)/g, "")}`;
}
function licenseOptions(){
  return [false,true].map(isB => `<h3>${isB ? "Clase B: motos" : "Clase A: autos, transporte y carga"}</h3><div class="license-grid chip-group" data-group="category">${Object.keys(CATEGORIES).filter(k => k.startsWith("b")===isB).map(k => {
    const active = licenseChosen && k === currentCat;
    return `<button type="button" class="chip license-option ${active?"active":""}" data-action="set-category" data-arg="${k}" aria-pressed="${active}"><strong>${licenseCode(k)}</strong><span>${CATEGORIES[k].desc}</span></button>`;
  }).join("")}</div>`).join("");
}
// Recuerda en cada pantalla previa qué preguntas van a salir.
function licenseNote(){
  return `<p class="license-note">${licenseChosen ? "Tu licencia:" : "Aún no eliges tu licencia. Saldrán preguntas de"} <strong>${licenseCode(currentCat)}</strong>, ${CATEGORIES[currentCat].desc.toLowerCase()}. <button type="button" class="linklike" data-action="pick-license">${licenseChosen ? "Cambiar" : "Elegir la mía"}</button></p>`;
}
function pickLicense(){
  go("home");
  const picker = app.querySelector(".license-picker");
  if (picker.tagName === "DETAILS") picker.open = true;
  picker.scrollIntoView({block:"start"});
  const option = picker.querySelector(".license-option.active") || picker.querySelector(".license-option");
  option.focus({preventScroll:true});
}

function homeFaq(){
  const items = [
    ["¿El examen de práctica es gratis?", "Sí, todo el contenido de Brevete Perú es completamente gratuito: modo estudio, simulacros de examen y refuerzo de fallos."],
    ["¿De dónde salen las preguntas del examen de brevete?", `Las preguntas provienen del balotario oficial publicado por el Ministerio de Transportes y Comunicaciones (MTC) del Perú (<a href="https://www.gob.pe/institucion/mtc/informes-publicaciones/1928110-examen-de-conocimientos-para-postulantes-a-licencias-de-conducir" target="_blank" rel="noopener">ver publicación oficial en gob.pe</a>), verificadas pregunta por pregunta contra el documento original. Las de motos y mototaxis (Clase B) siguen el balotario aprobado por la Resolución Directoral 004-2020-MTC/18.`],
    ["¿Cuántas preguntas tiene el examen de reglas y cuántas necesito para aprobar?", `El simulacro tiene ${EXAM_SIZE} preguntas al azar y necesitas ${PASS_SCORE} respuestas correctas para aprobar, de acuerdo con la información publicada por el MTC.`],
    ["¿Para qué categorías de licencia sirve este simulacro?", "Cubre las nueve categorías. Clase A: I (A1), II-A (A2A), II-B (A2B), III-A (A3A), III-B (A3B) y III-C (A3C). Clase B, motos y mototaxis: II-A (B2A), II-B (B2B) y II-C (B2C). Al elegir tu licencia practicas con el banco de preguntas de esa categoría."],
    ["¿Para qué sirve cada licencia de conducir?", `${[false,true].map(isB => `<strong class="license-uses-title">${isB ? "Clase B: motos y mototaxis" : "Clase A: autos, transporte y carga"}</strong><ul class="license-uses">${Object.keys(CATEGORIES).filter(k => k.startsWith("b")===isB).map(k => `<li><strong>${CATEGORIES[k].label.replace(/ \(.*\)/, "")}:</strong> ${CATEGORIES[k].use}</li>`).join("")}</ul>`).join("")}<span class="license-source">Resumen del artículo 9 del Reglamento de Licencias de Conducir (DS 007-2016-MTC), modificado por el <a href="https://busquedas.elperuano.pe/dispositivo/NL/2081292-2" target="_blank" rel="noopener">DS 012-2022-MTC</a>.</span>`],
    ["¿Dónde encuentro el simulacro oficial del MTC?", `Puedes acceder al <a href="https://sierdgtt.mtc.gob.pe/" target="_blank" rel="noopener noreferrer">Simulacro de Examen de Conocimientos del MTC</a>. Brevete Perú es una herramienta de práctica independiente y no reemplaza el portal del Ministerio.`],
  ];
  return `
  <section class="faq-section">
    <h2>Preguntas frecuentes</h2>
    ${items.map(([q,a]) => `
    <details class="faq-item">
      <summary>${q}${ICON.down}</summary>
      <div class="faq-answer">${a}</div>
    </details>`).join("")}
  </section>`;
}

// ---------------- STUDY SETUP ----------------
function viewStudySetup(){
  return sessionSetup({
    title: "Modo estudio",
    desc: "Elige qué repasar. Verás la respuesta correcta apenas contestes.",
    mode: "study",
  });
}
function viewReinforceSetup(){
  const dueCount = ALL_IDS.filter(id => isDue(STATE, id)).length;
  const failedCount = failedQuestionIds(STATE).filter(id => byId[id]).length;
  return `
  <section class="setup-card">
    <button class="backlink" data-action="nav" data-arg="home">${ICON.back}Inicio</button>
    <h2>Refuerzo de fallos</h2>
    <p class="muted">Repasa las preguntas pendientes y las que más te cuestan.</p>
    <div class="hero-stats" style="margin:18px 0">
      <div class="hero-stat"><span class="big">${dueCount}</span><span>listas para repasar hoy</span></div>
      <div class="hero-stat"><span class="big">${failedCount}</span><span>con fallos registrados</span></div>
    </div>
    ${failedCount === 0 ? `<p class="empty-note">Aún no tienes fallos registrados. Estudia o rinde un simulacro primero.</p>` : `
    <div class="field">
      <label>Tamaño de la ronda</label>
      <div class="chip-group" data-group="count">
        <button class="chip active" data-val="10">10</button>
        <button class="chip" data-val="20">20</button>
        <button class="chip" data-val="9999">Todas las pendientes</button>
      </div>
    </div>
    <div class="field">
      <label>Ritmo</label>
      <div class="chip-group" data-group="timer">
        <button class="chip active" data-val="0">Sin tiempo</button>
        <button class="chip" data-val="20">20s / pregunta</button>
        <button class="chip" data-val="15">15s / pregunta</button>
      </div>
    </div>
    <button class="btn-primary btn-lg" data-action="start-reinforce">Comenzar ronda de refuerzo</button>
    `}
  </section>`;
}

function sessionSetup({title, desc, mode}){
  return `
  <section class="setup-card">
    <button class="backlink" data-action="nav" data-arg="home">${ICON.back}Inicio</button>
    <h2>${title}</h2>
    <p class="muted">${desc}</p>
    ${licenseNote()}
    <div class="field">
      <label>Contenido</label>
      <div class="chip-group" data-group="filter">
        <button class="chip active" data-val="todas">Todas</button>
        <button class="chip" data-val="senales">Solo señales</button>
        <button class="chip" data-val="normas">Normas y conceptos</button>
        <button class="chip" data-val="pendientes">Aún no dominadas</button>
      </div>
    </div>
    <div class="field">
      <label>Cantidad de preguntas</label>
      <div class="chip-group" data-group="count">
        <button class="chip" data-val="10">10</button>
        <button class="chip active" data-val="20">20</button>
        <button class="chip" data-val="40">40</button>
        <button class="chip" data-val="9999">Todas</button>
      </div>
    </div>
    <div class="field">
      <label>Ritmo</label>
      <div class="chip-group" data-group="timer">
        <button class="chip active" data-val="0">Sin tiempo</button>
        <button class="chip" data-val="30">30s / pregunta</button>
        <button class="chip" data-val="20">20s / pregunta</button>
      </div>
    </div>
    <button class="btn-primary btn-lg" data-action="start-study">Comenzar</button>
  </section>`;
}

// ---------------- EXAM SETUP ----------------
function viewExamSetup(){
  return `
  <section class="setup-card">
    <button class="backlink" data-action="nav" data-arg="home">${ICON.back}Inicio</button>
    <h2>Simulacro de examen</h2>
    <p class="muted">Igual que el examen real: ${EXAM_SIZE} preguntas al azar de todo el balotario, sin retroalimentación hasta el final. Necesitas <strong>${PASS_SCORE} de ${EXAM_SIZE}</strong> correctas para aprobar.</p>
    ${licenseNote()}
    <div class="field">
      <label>Duración</label>
      <div class="chip-group" data-group="duration">
        <button class="chip" data-val="25">25 min</button>
        <button class="chip active" data-val="35">35 min</button>
        <button class="chip" data-val="40">40 min</button>
        <button class="chip" data-val="9999">Sin límite</button>
      </div>
    </div>
    <button class="btn-primary btn-lg" data-action="start-exam">Iniciar simulacro</button>
  </section>`;
}

// ---------------- START SESSION HANDLERS ----------------
function readChips(root, group){
  const el = root.querySelector(`.chip-group[data-group="${group}"] .chip.active`);
  return el ? el.dataset.val : null;
}

function startStudyFromUI(){
  const root = app;
  const filter = readChips(root, "filter") || "todas";
  const count = parseInt(readChips(root, "count") || "20", 10);
  const timerSec = parseInt(readChips(root, "timer") || "0", 10);
  let pool = ALL_IDS.slice();
  if (filter === "senales") pool = pool.filter(id => catOf(byId[id]) === "senales");
  else if (filter === "normas") pool = pool.filter(id => catOf(byId[id]) === "normas");
  else if (filter === "pendientes") pool = pool.filter(id => !isMastered(STATE, id));
  if (pool.length === 0) pool = ALL_IDS.slice();
  const queue = shuffle(pool).slice(0, Math.min(count, pool.length));
  beginSession({ mode:"study", queue, timerSec });
}

function startReinforceFromUI(){
  const root = app;
  const countVal = readChips(root, "count") || "10";
  const count = parseInt(countVal, 10);
  const timerSec = parseInt(readChips(root, "timer") || "0", 10);
  const dueOrFailed = ALL_IDS.filter(id => isDue(STATE, id) || (STATE.perQuestion[id] && STATE.perQuestion[id].lastResult === "fail"));
  const source = dueOrFailed.length ? dueOrFailed : failedQuestionIds(STATE);
  const queue = buildReinforcementQueue(STATE, source.length ? source : ALL_IDS, Math.min(count, Math.max(source.length,1)));
  beginSession({ mode:"reinforce", queue, timerSec });
}

function startExamFromUI(){
  const root = app;
  const durVal = readChips(root, "duration") || "35";
  const queue = pickRandom(ALL_IDS, EXAM_SIZE);
  beginSession({ mode:"exam", queue, durationSec: durVal === "9999" ? null : parseInt(durVal,10)*60 });
}

function beginSession(opts){
  session = {
    mode: opts.mode,
    queue: opts.queue,
    index: 0,
    answers: {}, // id -> {selected, correct}
    timerSec: opts.timerSec || 0,
    qTimeLeft: opts.timerSec || 0,
    qTimerHandle: null,
    durationSec: opts.durationSec ?? null,
    examTimeLeft: opts.durationSec ?? null,
    examTimerHandle: null,
    startedAt: Date.now(),
    revealed: false,
  };
  view = "running";
  render();
  if (session.mode === "exam") startExamTimer();
  if (session.timerSec) startQuestionTimer();
}

// ---------------- TIMERS ----------------
function startExamTimer(){
  if (session.examTimeLeft == null) return;
  clearInterval(session.examTimerHandle);
  session.examTimerHandle = setInterval(() => {
    session.examTimeLeft--;
    const elSec = document.getElementById("examClock");
    const elRing = document.getElementById("examRing");
    if (elSec) elSec.textContent = fmtTime(session.examTimeLeft);
    if (elRing) elRing.style.cssText = ring(pct(session.examTimeLeft, session.durationSec), session.examTimeLeft < 120 ? "--danger" : "--primary");
    if (session.examTimeLeft <= 0){
      clearInterval(session.examTimerHandle);
      finishSession(true);
    }
  }, 1000);
}
function stopExamTimer(){ clearInterval(session.examTimerHandle); }

function startQuestionTimer(){
  clearInterval(session.qTimerHandle);
  session.qTimeLeft = session.timerSec;
  updateQTimerUI();
  session.qTimerHandle = setInterval(() => {
    session.qTimeLeft--;
    updateQTimerUI();
    if (session.qTimeLeft <= 0){
      clearInterval(session.qTimerHandle);
      if (!session.revealed) answerCurrent(null); // se acabó el tiempo sin responder
    }
  }, 1000);
}
function stopQuestionTimer(){ clearInterval(session.qTimerHandle); }
function updateQTimerUI(){
  const el = document.getElementById("qRing");
  const num = document.getElementById("qRingNum");
  if (!el) return;
  el.style.cssText = ring(pct(session.qTimeLeft, session.timerSec), session.qTimeLeft <= 5 ? "--danger" : "--primary");
  if (num) num.textContent = session.qTimeLeft;
}

// ---------------- RUNNING VIEW ----------------
function currentQ(){ return byId[session.queue[session.index]]; }

function viewRunning(){
  if (session.mode === "exam") return viewExamRunning();
  return viewStudyRunning();
}

function questionMedia(q){
  if (q.sign) return `<div class="sign-box">${renderSign(q.sign, true)}<span class="sign-code">${q.signLabel || q.sign}</span></div>`;
  if (q.diagram) return `<div class="sign-box">${renderDiagram(q.diagram, true)}</div>`;
  return "";
}

function viewStudyRunning(){
  const q = currentQ();
  const total = session.queue.length;
  const ans = session.answers[q.id];
  const revealed = !!ans;
  const modeLabel = session.mode === "reinforce" ? "Refuerzo" : "Estudio";
  return `
  <h2 class="sr-only">${modeLabel}</h2>
  <section class="run-header">
    <button class="backlink" data-action="exit-session">${ICON.back}Salir</button>
    <div class="progress-wrap"><div class="progress-label">${modeLabel} · ${session.index+1}/${total}</div>
      <div class="progress-bar"><div class="progress-fill" style="width:${pct(session.index, total)}%"></div></div>
    </div>
    ${session.timerSec ? `<div class="qtimer" id="qRing" style="${ring(pct(session.qTimeLeft,session.timerSec))}"><span id="qRingNum">${session.qTimeLeft}</span></div>` : ""}
  </section>
  ${questionCard(q, ans, revealed, session.mode)}
  <div class="run-footer study-footer">
    ${revealed ? `<button class="btn-primary btn-lg" data-action="next-question">${session.index+1 < total ? "Siguiente" : "Ver resumen"}</button>` : `<span class="muted">Elige una alternativa</span>`}
  </div>`;
}

function viewExamRunning(){
  const q = currentQ();
  const total = session.queue.length;
  const answeredCount = Object.keys(session.answers).length;
  const nav = session.queue.map((id, i) => {
    const st = session.answers[id] ? "answered" : (i === session.index ? "current" : "");
    return `<button class="navdot ${st} ${i===session.index?"current":""}" aria-label="Pregunta ${i+1}, ${session.answers[id] ? "respondida" : "sin responder"}" ${i===session.index?'aria-current="step"':""} data-action="goto-question" data-arg="${i}">${i+1}</button>`;
  }).join("");
  const ans = session.answers[q.id];
  return `
  <h2 class="sr-only">Simulacro de examen</h2>
  <section class="run-header exam">
    <button class="backlink" data-action="exit-session">${ICON.back}Salir</button>
    <div class="progress-wrap"><div class="progress-label">Examen · ${answeredCount}/${total} respondidas</div>
      <div class="progress-bar"><div class="progress-fill" style="width:${pct(answeredCount, total)}%"></div></div>
    </div>
    ${session.durationSec ? `<div class="qtimer" id="examRing" style="${ring(pct(session.examTimeLeft,session.durationSec))}"><span id="examClock">${fmtTime(session.examTimeLeft)}</span></div>` : ""}
  </section>
  ${questionCard(q, ans, false, "exam")}
  <div class="run-footer exam-footer">
    <button class="btn-ghost" data-action="prev-question" ${session.index===0?"disabled":""}>Anterior</button>
    <button class="btn-primary" data-action="next-question-exam" ${session.index===total-1?"disabled":""}>Siguiente</button>
  </div>
  <section class="exam-navigation">
    <h3>Ir a una pregunta</h3>
    <div class="nav-grid">${nav}</div>
    <button class="${session.index===total-1?"btn-primary":"btn-ghost"}" data-action="finish-exam-confirm">Finalizar examen</button>
  </section>`;
}

function optionThumb(q, i){
  return (q.oImg && q.oImg[i]) ? `<img class="opt-thumb" src="${q.oImg[i]}" alt="Opción ${letter(i)}" loading="lazy">` : "";
}
function optionLabel(q, i){
  return `${letter(i)}) ${q.o[i]}`;
}

function questionCard(q, ans, revealed, mode){
  const options = q.o.map((optText, i) => {
    let cls = "opt-btn";
    if (revealed){
      if (i === q.a) cls += " correct";
      else if (ans && ans.selected === i) cls += " wrong";
      else cls += " dim";
    } else if (ans && ans.selected === i){
      cls += " selected";
    }
    const disabled = (mode !== "exam" && revealed) ? "disabled" : "";
    return `<button class="${cls}" data-action="select-option" data-arg="${i}" ${disabled}>
      <span class="opt-letter">${letter(i)}</span>${optionThumb(q,i)}<span class="opt-text">${optText}</span>${revealed && (i===q.a || (ans && ans.selected===i)) ? `<span class="option-status" aria-label="${i===q.a?"Correcta":"Incorrecta"}">${i===q.a?ICON.check:ICON.cross}</span>` : ""}
    </button>`;
  }).join("");
  let feedback = "";
  if (revealed && mode !== "exam"){
    const wasCorrect = ans.selected === q.a;
    const fbIcon = wasCorrect ? ICON.check : (ans.selected===null ? ICON.hourglass : ICON.cross);
    const fbText = wasCorrect ? "¡Correcto!" : (ans.selected===null ? "Sin respuesta — se acabó el tiempo." : "Incorrecto.");
    feedback = `<div role="status" class="feedback ${wasCorrect ? "ok":"bad"}">
      <span class="feedback-icon">${fbIcon}</span>${fbText}
      ${!wasCorrect ? `<div class="correct-note">Respuesta correcta: <strong>${optionLabel(q,q.a)}</strong>${optionThumb(q,q.a)}</div>` : ""}
    </div>`;
  }
  return `<section class="q-card">
    ${questionMedia(q)}
    <h3 class="q-text">${q.q}</h3>
    <div class="options${q.oImg ? " img-options" : ""}">${options}</div>
    ${feedback}
  </section>`;
}

// ---------------- ANSWER HANDLING ----------------
function selectOption(idx){
  const q = currentQ();
  if (session.mode === "exam"){
    session.answers[q.id] = { selected: idx, correct: idx === q.a };
    render();
    return;
  }
  if (session.answers[q.id]) return; // ya respondida
  answerCurrent(idx);
}

function answerCurrent(idx){
  const q = currentQ();
  stopQuestionTimer();
  const correct = idx === q.a;
  session.answers[q.id] = { selected: idx, correct };
  session.revealed = true;
  recordAnswer(STATE, q.id, correct);
  render();
}

function nextQuestion(){
  if (session.index + 1 >= session.queue.length){
    finishSession(false);
    return;
  }
  session.index++;
  session.revealed = false;
  render();
  if (session.timerSec) startQuestionTimer();
}

function nextQuestionExam(){
  if (session.index + 1 < session.queue.length){ session.index++; render(); }
}
function prevQuestion(){
  if (session.index > 0){ session.index--; render(); }
}
function gotoQuestion(i){ session.index = i; render(); }

function exitSession(){
  showConfirm("¿Salir de esta sesión? Se perderá el progreso de esta ronda.", () => {
    stopQuestionTimer(); stopExamTimer();
    session = null;
    clearSessionState();
    go("home");
  }, "Salir");
}

function finishExamConfirm(){
  const total = session.queue.length;
  const answered = Object.keys(session.answers).length;
  const msg = answered < total
    ? `Has respondido ${answered} de ${total} preguntas. ¿Deseas finalizar el examen de todos modos?`
    : "¿Finalizar el examen y ver tus resultados?";
  // si el tiempo se acabó con el modal abierto, el examen ya se registró: no repetirlo
  showConfirm(msg, () => { if (view === "running") finishSession(false); }, "Finalizar");
}

function finishSession(byTimeout){
  stopQuestionTimer(); stopExamTimer();
  clearSessionState();
  if (session.mode === "exam"){
    let correct = 0;
    session.queue.forEach(id => {
      const ans = session.answers[id];
      const isOk = ans ? ans.correct : false;
      if (isOk) correct++;
      recordAnswer(STATE, id, isOk);
    });
    const result = {
      ts: Date.now(), score: correct, total: session.queue.length,
      passed: correct >= PASS_SCORE, durationSec: Math.round((Date.now()-session.startedAt)/1000),
      byTimeout: !!byTimeout,
    };
    recordExam(STATE, result);
    session.lastResult = result;
    view = "exam-results";
  } else {
    view = "session-summary";
  }
  render();
}

// ---------------- REANUDAR SESIÓN GUARDADA ----------------
function resumeBanner(){
  if (!pendingResume) return "";
  const p = pendingResume;
  const modeLabel = p.mode === "exam" ? "Simulacro de examen" : (p.mode === "reinforce" ? "Refuerzo de fallos" : "Modo estudio");
  const done = p.mode === "exam" ? Object.keys(p.answers || {}).length : p.index;
  return `
  <section class="resume-banner" id="resumeBanner">
    <div class="resume-info">
      <strong>Tienes una sesión sin terminar</strong>
      <p class="muted">${modeLabel} · pregunta ${Math.min(done+1, p.queue.length)} de ${p.queue.length}</p>
    </div>
    <div class="resume-actions">
      <button class="btn-primary" data-action="resume-session">Continuar</button>
      <button class="btn-ghost" data-action="discard-session">Descartar</button>
    </div>
  </section>`;
}

function resumeSession(){
  if (!pendingResume) return;
  const p = pendingResume;
  pendingResume = null;
  session = {
    mode: p.mode, queue: p.queue, index: p.index, answers: p.answers || {},
    timerSec: p.timerSec || 0, qTimeLeft: p.timerSec || 0, qTimerHandle: null,
    durationSec: p.durationSec ?? null,
    examTimeLeft: p.durationSec != null ? Math.max(0, (p.examTimeLeft ?? p.durationSec) - Math.round((Date.now()-p.savedAt)/1000)) : null,
    examTimerHandle: null, startedAt: p.startedAt || Date.now(), revealed: !!p.revealed,
  };
  if (session.mode === "exam" && session.durationSec != null && session.examTimeLeft <= 0){
    finishSession(true);
    return;
  }
  view = "running";
  render();
  if (session.mode === "exam") startExamTimer();
  if (session.timerSec && !session.revealed) startQuestionTimer();
}

function discardPendingSession(){
  pendingResume = null;
  clearSessionState();
  render();
}

// ---------------- DONACIÓN ----------------
function isSupportDismissed(){
  try{ return sessionStorage.getItem(SUPPORT_DISMISS_KEY) === "1"; }catch(e){ return false; }
}
function dismissSupportBanner(){
  try{ sessionStorage.setItem(SUPPORT_DISMISS_KEY, "1"); }catch(e){}
  const el = document.getElementById("supportBanner");
  if (el) el.remove();
}
function donationBanner(){
  if (isSupportDismissed()) return "";
  return `
  <section class="support-banner" id="supportBanner" aria-labelledby="supportTitle" aria-describedby="supportDescription supportMeta">
    <div class="support-icon" aria-hidden="true">${ICON.heart}</div>
    <div class="support-copy">
      <span class="support-eyebrow">Aporte voluntario</span>
      <h3 id="supportTitle">¿Te ayudó esta práctica?</h3>
      <p id="supportDescription">Tu aporte nos ayuda a mantener las preguntas actualizadas y esta herramienta gratuita para más postulantes.</p>
      <p class="support-meta" id="supportMeta">La contribución es opcional y tu acceso seguirá siendo gratuito. Mercado Pago se abre en una pestaña nueva.</p>
    </div>
    <div class="support-actions">
      ${SUPPORT_LINK
        ? `<a class="support-cta" href="${SUPPORT_LINK}" target="_blank" rel="noopener noreferrer" data-action="support-click" aria-describedby="supportMeta">${ICON.heart}<span>Donar con Mercado Pago</span>${ICON.external}</a>`
        : `<button class="support-cta" type="button" data-action="support-click">${ICON.heart}<span>Quiero apoyar el proyecto</span></button>`}
      <button class="support-later" type="button" data-action="dismiss-support">Ahora no</button>
    </div>
  </section>`;
}
function supportClick(){
  if (SUPPORT_LINK){
    try{ sessionStorage.setItem(SUPPORT_DISMISS_KEY, "1"); }catch(e){}
    return;
  }
  const btn = document.querySelector('[data-action="support-click"]');
  if (btn && !btn.dataset.clicked){
    btn.dataset.clicked = "1";
    btn.textContent = "¡Gracias! Muy pronto podrás donar aquí";
    btn.disabled = true;
  }
}

function viewSessionSummary(){
  const total = session.queue.length;
  let correct = 0;
  session.queue.forEach(id => { if (session.answers[id] && session.answers[id].correct) correct++; });
  const failedIds = session.queue.filter(id => !(session.answers[id] && session.answers[id].correct));
  return `
  <section class="results-card">
    <h2>Ronda completada</h2>
    <div class="score-circle" style="${ring(pct(correct,total), correct/total>=0.9?"--success":"--primary")}">
      <span>${correct}/${total}</span>
    </div>
    <p class="muted">${pct(correct,total)}% de aciertos en esta ronda.</p>
    <div class="results-actions">
      ${failedIds.length ? `<button class="btn-primary" data-action="review-fails-now" data-arg="${failedIds.join(",")}">Repasar los ${failedIds.length} que fallé</button>`:""}
      <button class="btn-ghost" data-action="nav" data-arg="study-setup">Otra ronda</button>
      <button class="btn-ghost" data-action="nav" data-arg="home">Inicio</button>
    </div>
  </section>
  ${(correct/total >= 0.9) ? donationBanner() : ""}`;
}

function reviewFailsNow(idsStr){
  const ids = idsStr.split(",").map(Number);
  beginSession({ mode:"reinforce", queue: shuffle(ids), timerSec: 0 });
}

function viewExamResults(){
  const r = session.lastResult;
  const failed = session.queue.filter(id => !(session.answers[id] && session.answers[id].correct));
  const donation = r.passed ? donationBanner() : "";
  const reviewRows = ids => ids.map(id => {
    const q = byId[id];
    const ans = session.answers[id];
    const ok = ans && ans.correct;
    return `<div class="review-row ${ok?"ok":"bad"}">
      <div class="review-head"><span class="review-icon ${ok?"ok":"bad"}">${ok?ICON.check:ICON.cross}</span><span class="review-q">${q.q}</span></div>
      <div class="review-body">
        ${questionMedia(q)}
        <div>Tu respuesta: ${ans && ans.selected!==null && ans.selected!==undefined ? `${optionLabel(q,ans.selected)}${optionThumb(q,ans.selected)}` : "<em>sin responder</em>"}</div>
        ${!ok ? `<div class="correct-note">Correcta: <strong>${optionLabel(q,q.a)}</strong>${optionThumb(q,q.a)}</div>` : ""}
      </div>
    </div>`;
  }).join("");
  return `
  <section class="results-card ${r.passed ? "pass":"fail"}">
    <div class="pass-banner">${r.passed ? `<span class="feedback-icon">${ICON.check}</span>¡APROBADO!` : `<span class="feedback-icon">${ICON.cross}</span>NO APROBADO`}</div>
    <div class="score-circle" style="${ring(pct(r.score,r.total), r.passed?"--success":"--danger")}">
      <span>${r.score}/${r.total}</span>
    </div>
    <p class="muted">${r.passed ? "" : (PASS_SCORE-r.score === 1 ? "Te faltó 1 respuesta correcta para aprobar. " : `Te faltaron ${PASS_SCORE-r.score} respuestas correctas para aprobar. `)}Tiempo usado: ${fmtTime(r.durationSec)}${r.byTimeout?" (se acabó el tiempo)":""}</p>
    <div class="results-actions">
      ${failed.length ? `<button class="btn-primary" data-action="review-fails-now" data-arg="${failed.join(",")}">Repasar los ${failed.length} que fallé</button>`:""}
      <button class="btn-ghost" data-action="nav" data-arg="exam-setup">Nuevo simulacro</button>
      <button class="btn-ghost" data-action="nav" data-arg="home">Inicio</button>
    </div>
  </section>
  ${donation}
  <section class="review-list">
    <h3>Preguntas que fallaste (${failed.length})</h3>
    ${reviewRows(failed)}
    ${donation ? "" : `<aside class="ad-slot" data-ad="resultados" aria-label="Publicidad" hidden><span class="ad-label">Publicidad</span></aside>`}
    <details><summary>Ver las ${r.score} que acertaste</summary>${reviewRows(session.queue.filter(id => session.answers[id] && session.answers[id].correct))}</details>
  </section>`;
}

// ---------------- STATS ----------------
function viewStats(){
  const s = computeStats(STATE, ALL);
  const senales = s.catStats.senales || {correct:0,wrong:0};
  const normas = s.catStats.normas || {correct:0,wrong:0};
  const history = s.examHistory.slice().reverse().slice(0, 10);
  return `
  <section class="setup-card">
    <button class="backlink" data-action="nav" data-arg="home">${ICON.back}Inicio</button>
    <h2>Estadísticas</h2>
    <div class="field search-field">
      <label for="searchQ">Buscar pregunta o señal</label>
      <input type="search" id="searchQ" placeholder="Ej: R-3, ceda el paso, límite de velocidad" autocomplete="off">
      <div id="searchResults" class="search-results"></div>
    </div>
    <div class="hero-stats">
      <div class="hero-stat"><span class="big">${s.attempted}/${s.total}</span><span>preguntas practicadas</span></div>
      <div class="hero-stat"><span class="big">${s.accuracy}%</span><span>precisión global</span></div>
      <div class="hero-stat"><span class="big">${s.mastered}</span><span>dominadas</span></div>
    </div>
    <h3>Por categoría</h3>
    <div class="cat-bar-row">
      <span class="cat-label">Señales</span>
      <div class="cat-bar"><div class="cat-bar-fill" style="width:${pct(senales.correct, senales.correct+senales.wrong)}%"></div></div>
      <span class="cat-pct">${pct(senales.correct, senales.correct+senales.wrong)}%</span>
    </div>
    <div class="cat-bar-row">
      <span class="cat-label">Normas</span>
      <div class="cat-bar"><div class="cat-bar-fill" style="width:${pct(normas.correct, normas.correct+normas.wrong)}%"></div></div>
      <span class="cat-pct">${pct(normas.correct, normas.correct+normas.wrong)}%</span>
    </div>

    <h3>Preguntas que más te cuestan</h3>
    ${s.mostFailed.length===0 ? `<p class="empty-note">Todavía no tienes fallos registrados.</p>` : `
    <div class="most-failed">
      ${s.mostFailed.map(x => `<div class="mf-row">
        <span class="mf-code">${x.q.sign||""}</span>
        <span class="mf-text">${x.q.q}</span>
        <span class="mf-count">${x.wrong} fallo(s)</span>
      </div>`).join("")}
    </div>`}

    <h3>Historial de simulacros</h3>
    ${history.length===0 ? `<p class="empty-note">Aún no rindes ningún simulacro.</p>` : `
    <table class="hist-table">
      <thead><tr><th>Fecha</th><th>Puntaje</th><th>Resultado</th><th>Duración</th></tr></thead>
      <tbody>
      ${history.map(h => `<tr>
        <td>${new Date(h.ts).toLocaleString("es-PE",{dateStyle:"medium",timeStyle:"short"})}</td>
        <td>${h.score}/${h.total}</td>
        <td><span class="tag ${h.passed?"tag-ok":"tag-bad"}">${h.passed?"Aprobado":"No aprobado"}</span></td>
        <td>${fmtTime(h.durationSec)}</td>
      </tr>`).join("")}
      </tbody>
    </table>`}
    <button class="btn-ghost danger-link" data-action="reset-progress">Reiniciar todo mi progreso</button>
  </section>`;
}

// ---------------- BUSCADOR DE PREGUNTAS / SEÑALES ----------------
let lastSearchIds = [];
function updateSearchResults(term){
  const box = document.getElementById("searchResults");
  if (!box) return;
  const t = term.trim().toLowerCase();
  if (t.length < 2){ box.innerHTML = ""; lastSearchIds = []; return; }
  const matches = ALL.filter(q => {
    const codeMatch = (q.sign && q.sign.toLowerCase().includes(t)) || (q.signLabel && q.signLabel.toLowerCase().includes(t));
    const textMatch = q.q.toLowerCase().includes(t);
    return codeMatch || textMatch;
  }).slice(0, 15);
  lastSearchIds = matches.map(x => x.id);
  if (matches.length === 0){
    box.innerHTML = `<p class="empty-note">Sin resultados para "${escapeHtml(term)}".</p>`;
    return;
  }
  box.innerHTML = `
    <div class="most-failed">
      ${matches.map(q => `<div class="mf-row"><span class="mf-code">${q.sign || ""}</span><span class="mf-text">${escapeHtml(q.q)}</span></div>`).join("")}
    </div>
    <button class="btn-primary" data-action="search-practice" style="margin-top:12px">Practicar ${matches.length===1?"esta pregunta":`estos ${matches.length} resultados`}</button>`;
}
function startSearchPractice(){
  if (!lastSearchIds.length) return;
  beginSession({ mode:"study", queue: lastSearchIds.slice(), timerSec: 0 });
}

function resetProgress(){
  showConfirm("Esto borrará todo tu progreso guardado (estadísticas, repeticiones e historial). ¿Continuar?", () => {
    STATE = defaultState();
    saveState(STATE);
    pendingResume = null;
    clearSessionState();
    go("home");
  }, "Borrar todo");
}

// ---------------- EVENT DELEGATION ----------------
app.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (chip && !chip.dataset.action){
    chip.parentElement.querySelectorAll(".chip").forEach(c => { c.classList.remove("active"); c.setAttribute("aria-pressed", "false"); });
    chip.classList.add("active");
    chip.setAttribute("aria-pressed", "true");
    return;
  }
  const t = e.target.closest("[data-action]");
  if (!t) return;
  const action = t.dataset.action, arg = t.dataset.arg;
  switch(action){
    case "nav": go(arg); break;
    case "start-study": startStudyFromUI(); break;
    case "start-reinforce": startReinforceFromUI(); break;
    case "start-exam": startExamFromUI(); break;
    case "select-option": selectOption(parseInt(arg,10)); break;
    case "next-question": nextQuestion(); break;
    case "next-question-exam": nextQuestionExam(); break;
    case "prev-question": prevQuestion(); break;
    case "goto-question": gotoQuestion(parseInt(arg,10)); break;
    case "exit-session": exitSession(); break;
    case "finish-exam-confirm": finishExamConfirm(); break;
    case "review-fails-now": reviewFailsNow(arg); break;
    case "reset-progress": resetProgress(); break;
    case "set-category": setCategory(arg); break;
    case "pick-license": pickLicense(); break;
    case "support-click": supportClick(); break;
    case "dismiss-support": dismissSupportBanner(); break;
    case "resume-session": resumeSession(); break;
    case "discard-session": discardPendingSession(); break;
    case "search-practice": startSearchPractice(); break;
  }
});

app.addEventListener("input", (e) => {
  if (e.target.id === "searchQ") updateSearchResults(e.target.value);
});

document.querySelectorAll(".navbtn").forEach(b => {
  b.addEventListener("click", () => go(b.dataset.nav));
});
const brandHome = document.getElementById("brandHome");
if (brandHome) brandHome.addEventListener("click", () => go("home"));

updateBrandSub();

// ---------------- TEMA CLARO / OSCURO ----------------
const THEME_KEY = "brevete_theme";
function currentTheme(){
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "light" || attr === "dark") return attr;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
function setTheme(t){
  document.documentElement.setAttribute("data-theme", t);
  try{ localStorage.setItem(THEME_KEY, t); }catch(e){}
  const btn = document.getElementById("themeToggle");
  if (btn) btn.setAttribute("aria-label", t === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
}
const themeToggle = document.getElementById("themeToggle");
if (themeToggle){
  setTheme(currentTheme()); // sincroniza el aria-label con lo que ya aplicó el script inline del <head>
  themeToggle.addEventListener("click", () => setTheme(currentTheme() === "dark" ? "light" : "dark"));
}

// Enlace de donación siempre visible en el pie de página (independiente del banner de logro).
const footerSupport = document.getElementById("footerSupport");
if (footerSupport && SUPPORT_LINK){
  footerSupport.innerHTML = `<a class="footer-support-link" href="${SUPPORT_LINK}" target="_blank" rel="noopener noreferrer" aria-label="Donar a Brevete Perú con Mercado Pago; se abre en una pestaña nueva">${ICON.heart}<span>Donar a Brevete Perú</span><span class="footer-support-provider">Mercado Pago ${ICON.external}</span></a>`;
}

render();
})();
