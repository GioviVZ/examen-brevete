// Genera las páginas simulacro-*.html, una por licencia, a partir de los bancos
// de preguntas y de CATEGORIES (js/app.js). No editar esas páginas a mano.
//   node tools/generar-licencias.js          escribe las páginas
//   node tools/generar-licencias.js --check  avisa si alguna quedó desactualizada
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\r\n/g, "\n");
const SITE = "https://www.examenbrevetesperu.com";
const YEAR = 2027;
const MODIFIED = "2026-12-25";
const PER_PAGE = 20;
const VERSION = read("sw.js").match(/"brevete-v(\d+)"/)[1];

const BANKS = ["data", "data-2a", "data-2b", "data-3a", "data-3b", "data-3c", "data-b", "data-b2c"];
const categories = read("js/app.js").match(/const CATEGORIES = (\{[\s\S]*?\n\});/)[1];
const ctx = {};
vm.createContext(ctx);
vm.runInContext(`${BANKS.map(b => read(`js/${b}.js`)).join("\n")}
globalThis.D = { CATEGORIES: ${categories}, QUESTIONS, QUESTIONS_B, ESPECIFICAS_2A, ESPECIFICAS_2B, ESPECIFICAS_3A, ESPECIFICAS_3B, ESPECIFICAS_3C, ESPECIFICAS_B2C };`, ctx);
const D = ctx.D;

// own: banco propio de la licencia; topics: resumen de lo que trae ese banco.
const PAGES = [
  { key: "1", slug: "a1", code: "A1", cls: "A I", vehicle: "autos y camionetas", own: D.QUESTIONS,
    topics: ["Reglas de tránsito: preferencia de paso, velocidad, adelantamiento y estacionamiento", "Señales reglamentarias, preventivas e informativas", "Infracciones, sanciones y documentos del conductor"] },
  { key: "2a", slug: "a2a", code: "A2A", cls: "A II-A", vehicle: "taxi, turismo y emergencia", own: D.ESPECIFICAS_2A,
    topics: ["Autorización y condiciones del servicio de taxi y del transporte especial de personas", "Obligaciones del conductor del servicio de transporte", "Fiscalización, infracciones y medidas preventivas"] },
  { key: "2b", slug: "a2b", code: "A2B", cls: "A II-B", vehicle: "minibús y camión mediano", own: D.ESPECIFICAS_2B,
    topics: ["Requisitos técnicos del vehículo: luces, frenos, lunas y salidas de emergencia", "Categorías de vehículos de más de ocho asientos", "Jornadas de conducción, pasajeros y fiscalización del transporte"] },
  { key: "3a", slug: "a3a", code: "A3A", cls: "A III-A", vehicle: "ómnibus de pasajeros", own: D.ESPECIFICAS_3A,
    topics: ["Requisitos técnicos de los ómnibus y control por GPS", "Hoja de ruta, manifiesto de usuarios y terminales terrestres", "Jornadas de conducción, infracciones y sanciones del transporte de personas"] },
  { key: "3b", slug: "a3b", code: "A3B", cls: "A III-B", vehicle: "camión pesado y tráiler", own: D.ESPECIFICAS_3B,
    topics: ["Pesos y medidas: carga útil, peso bruto vehicular y tolerancias", "Partes del camión y del remolque, como la quinta rueda y la suspensión", "Mercancía especial, jornadas de conducción y fiscalización"] },
  { key: "3c", slug: "a3c", code: "A3C", cls: "A III-C", vehicle: "ómnibus y camión pesado", own: D.ESPECIFICAS_3C,
    topics: ["Materiales y residuos peligrosos: rótulos, documentos, capacitación y derrames", "Requisitos técnicos de ómnibus y camiones", "Pesos, jornadas de conducción y sanciones del transporte"] },
  { key: "b2a", slug: "b2a", code: "B2A", cls: "B II-A", vehicle: "bicimoto", own: D.QUESTIONS_B,
    topics: ["Reglas de tránsito y uso del carril en vehículos menores", "Señales reglamentarias, preventivas e informativas", "Casco, equipo de protección y conducción segura"] },
  { key: "b2b", slug: "b2b", code: "B2B", cls: "B II-B", vehicle: "moto lineal", own: D.QUESTIONS_B,
    topics: ["Reglas de tránsito para motociclistas", "Señales, incluidas las que solo aplican a motos", "Posición de manejo, frenado, casco y pasajero"] },
  { key: "b2c", slug: "b2c", code: "B2C", cls: "B II-C", vehicle: "mototaxi", own: D.ESPECIFICAS_B2C.concat(D.QUESTIONS_B),
    topics: ["Servicio de mototaxi: vías permitidas, velocidad, placa y obligaciones", "Reglas de tránsito para vehículos menores", "Señales, casco y conducción segura"] },
];

const norm = q => (q.q + q.o.join("")).normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");
// Sin las que usan imágenes como alternativas, una señal sin archivo, o los límites
// de 40 y 60 km/h: siguen en el simulador, pero la norma vigente ya es otra.
const usable = q => !q.oImg && (!q.sign || fs.existsSync(path.join(ROOT, `assets/signs/${q.sign}.png`)))
  && !/límite máximo de velocidad en (calles y jirones|avenidas)/.test(q.q);

// Cada pregunta va en una sola página: primero las que solo tiene esa licencia.
function pickSamples(){
  const banks = PAGES.map(p => new Set(p.own.map(norm)));
  const used = new Set();
  const picks = PAGES.map(() => []);
  const pools = PAGES.map((p, i) => {
    const seen = new Set();
    const shared = q => banks.filter((b, j) => j !== i && b.has(norm(q))).length;
    return p.own.filter(q => usable(q) && !seen.has(norm(q)) && seen.add(norm(q)))
      .map((q, n) => ({ q, n, s: shared(q) + (D.ESPECIFICAS_B2C.includes(q) ? -9 : 0) }))
      // Dentro de cada grupo se reparte por todo el banco, no solo el comienzo.
      .sort((a, b) => a.s - b.s || (a.n * 37) % 101 - (b.n * 37) % 101 || a.n - b.n);
  });
  for (let round = 0; round < PER_PAGE; round++) PAGES.forEach((p, i) => {
    const next = pools[i].find(x => !used.has(norm(x.q)));
    if (!next) throw new Error(`Faltan preguntas para ${p.code}`);
    used.add(norm(next.q));
    picks[i].push(next);
  });
  return picks.map(list => list.sort((a, b) => a.n - b.n).map(x => x.q));
}

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const chrome = read("senales-transito.html"); // cabecera y pie compartidos
const part = (from, to) => { const a = chrome.indexOf(from), b = chrome.indexOf(to, a); if (a < 0 || b < 0) throw new Error(`No encuentro ${from}`); return chrome.slice(a, b + to.length); };
const THEME = part("<script>\n(function(){", "</script>");
const HEADER = part('<header class="topbar">', "</header>");
const FOOTER = part('<footer class="foot">', "</html>");
const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

function sample(q){
  const src = q.sign ? `assets/signs/${q.sign}.png` : q.diagram ? `assets/diagrams/${q.diagram}.png` : "";
  const alt = q.sign ? `Señal ${q.signLabel || q.sign}` : "Gráfico de la pregunta";
  return `      <li class="sample">
        <h3>${esc(q.q)}</h3>${src ? `
        <img src="${src}" alt="${esc(alt)}" loading="lazy">` : ""}
        <ol type="a">
${q.o.map(o => `          <li>${esc(o)}</li>`).join("\n")}
        </ol>
        <details><summary>Ver respuesta</summary><p><strong>${"abcd"[q.a]})</strong> ${esc(q.o[q.a])}</p></details>
      </li>`;
}

function page(p, samples){
  const cat = D.CATEGORIES[p.key];
  const isB = p.key.startsWith("b");
  const total = cat.questions.length;
  const general = isB || p.key === "1" ? 0 : D.QUESTIONS.length;
  const url = `${SITE}/simulacro-${p.slug}`;
  const title = `Simulacro ${p.code} ${YEAR}: examen de reglas MTC, ${p.vehicle}`;
  const shortTitle = title.length > 62 ? `Simulacro ${p.code} ${YEAR}: examen de reglas del MTC` : title;
  const description = `Simulacro gratis del examen de reglas ${p.code} (${p.cls}), ${p.vehicle}: ${total} preguntas del balotario con respuestas y pruebas de 40 preguntas.`;
  const bank = p.key === "b2c"
    ? `Son ${total} preguntas: las de motos más las propias de mototaxi, del balotario aprobado por la RD 004-2020-MTC/18.`
    : isB ? `Son ${total} preguntas del balotario aprobado por la RD 004-2020-MTC/18. Las licencias B II-A y B II-B comparten el mismo banco.`
    : general ? `Son ${total} preguntas: ${general} de materias generales, comunes a toda la Clase A, y ${total - general} específicas de la ${p.cls}.`
    : `Son ${total} preguntas de materias generales. Son la base de todas las licencias de Clase A.`;
  const cta = `<a class="btn-primary btn-lg" href="index.html?licencia=${p.key}">Practicar ${p.code} gratis ${ARROW}</a>`;
  const json = o => `<script type="application/ld+json">\n${JSON.stringify(o, null, 2)}\n</script>`;
  return `<!doctype html>
<html lang="es">
<!-- Generada por tools/generar-licencias.js: no editar a mano. -->
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${THEME}
<title>${shortTitle}</title>
<meta name="description" content="${description}">
<meta name="robots" content="index, follow">
<meta name="googlebot" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
<meta name="author" content="Brevete Perú">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="es-PE" href="${url}">

<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${shortTitle}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${SITE}/assets/meta/og-image.png">
<meta property="og:locale" content="es_PE">
<meta property="og:site_name" content="Brevete Perú">
<meta name="twitter:card" content="summary_large_image">

<link rel="icon" href="assets/icons/favicon.ico" sizes="48x48">
<link rel="icon" href="assets/icons/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#131211">
<link rel="preload" href="assets/fonts/archivo-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="css/style.css?v=${VERSION}">
${json({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Brevete Perú", item: `${SITE}/` },
    { "@type": "ListItem", position: 2, name: `Simulacro ${p.code}` }] })}
${json({ "@context": "https://schema.org", "@type": "WebPage", name: shortTitle, description, url, inLanguage: "es-PE",
    isPartOf: { "@id": `${SITE}/#website` }, publisher: { "@id": `${SITE}/#organization` }, dateModified: MODIFIED })}
</head>
<body>
${HEADER.replace('<div class="brand-sub">Señales de tránsito</div>', `<div class="brand-sub">Licencia ${p.cls}</div>`)
  .replace('href="index.html">Practicar simulacro', `href="index.html?licencia=${p.key}">Practicar simulacro`)}

<main class="app-main content-page">
  <nav class="breadcrumb" aria-label="Ruta de navegación">
    <a href="index.html">Inicio</a> <span aria-hidden="true">›</span> <span>Simulacro ${p.code}</span>
  </nav>

  <article>
    <h1>Simulacro del examen de reglas ${p.code}: ${p.vehicle}</h1>
    <p class="content-lede">Practica gratis para la licencia Clase ${isB ? "B" : "A"}, ${cat.label.replace(/ \(.*\)/, "").toLowerCase().replace(/i[iv-]*(-[abc])?$/, m => m.toUpperCase())}, con las preguntas del balotario del MTC. Sin registro y con tu avance guardado en este dispositivo.</p>

    <div class="content-cta">
      ${cta}
    </div>

    <h2>Qué puedes manejar con la ${p.code}</h2>
    <p>${esc(cat.use)}</p>
    <p class="muted">Resumen del artículo 9 del Reglamento de Licencias de Conducir (DS 007-2016-MTC), modificado por el <a href="https://busquedas.elperuano.pe/dispositivo/NL/2081292-2" target="_blank" rel="noopener">DS 012-2022-MTC</a>.</p>

    <h2>Cómo es el examen ${p.code}</h2>
    <p>${bank} El simulacro elige 40 al azar y necesitas 35 respuestas correctas para aprobar.</p>
    <p>${general ? `Además de las reglas y señales comunes, las preguntas de la ${p.cls} tratan de:` : "Los temas principales son:"}</p>
    <ul>
${p.topics.map(t => `      <li>${t}</li>`).join("\n")}
    </ul>

    <h2>${PER_PAGE} preguntas del balotario ${p.code} con respuestas</h2>
    <p>Intenta responder antes de abrir cada respuesta. En el simulador están las ${total}.</p>
    <ol class="sample-list">
${samples.map(sample).join("\n")}
    </ol>

    <div class="content-cta">
      ${cta}
    </div>

    <h2>Otras licencias</h2>
    <ul class="license-links">
${PAGES.filter(x => x !== p).map(x => `      <li><a href="simulacro-${x.slug}.html">Simulacro ${x.code}: ${x.vehicle}</a></li>`).join("\n")}
    </ul>
    <p>También puedes repasar el <a href="senales-transito.html">catálogo de señales de tránsito</a>.</p>
  </article>
</main>

${FOOTER.trimEnd()}
`;
}

const picks = pickSamples();
const stale = [];
PAGES.forEach((p, i) => {
  const file = `simulacro-${p.slug}.html`;
  const html = page(p, picks[i]);
  if (process.argv.includes("--check")){
    if (!fs.existsSync(path.join(ROOT, file)) || read(file) !== html) stale.push(file);
  } else fs.writeFileSync(path.join(ROOT, file), html);
});
if (stale.length){
  console.error(`Desactualizadas: ${stale.join(", ")}. Ejecuta: node tools/generar-licencias.js`);
  process.exit(1);
}
