/*
  Generador del sitio de Vecchio Automotores.
  Lee el stock de la planilla de Google (la que llena el panel) y arma páginas HTML estáticas:
    - index.html con todo el stock ya escrito en la página (Google lo lee directo)
    - una página por auto: autos/<marca-modelo-año>.html
    - páginas por tipo: suv-usadas-en-rosario.html, pick-ups-usadas-en-rosario.html, etc.
    - sitemap.xml y robots.txt
  Uso:
    SHEET_ID=xxxx SITE_URL=https://vecchioautomotores.com node build.js
    STAGING=1 node build.js      (versión de prueba: le dice a Google que no la indexe)
*/
const fs = require("fs");
const path = require("path");

const CFG = {
  SITE_URL: (process.env.SITE_URL || "https://vecchioautomotores.com.ar").replace(/\/$/, ""),
  SHEET_ID: process.env.SHEET_ID || "",
  STAGING: process.env.STAGING === "1",
  OUT: process.env.OUT || "dist",
  WA: "5493415904534",
  WA_TXT: "341 590-4534",
  TEL: "0341 432-4227",
  TEL_INTL: "+54 341 432-4227",
  EMAIL: "vecchioautomotores@icloud.com",
  CALLE: "Bv. Seguí 3401",
  CP: "2003",
  IG: "https://www.instagram.com/vecchioautomotores/",
  FB: "https://www.facebook.com/VecchioAutomotores/",
  MAPS: "https://www.google.com/maps/search/?api=1&query=Vecchio+Automotores+Bv.+Segu%C3%AD+3401+Rosario",
};

// Nombres de cada tipo para las páginas de categoría (pensados para lo que la gente busca en Google)
const TIPOS = {
  "Sedán": { slug: "sedanes-usados-en-rosario", h1: "Sedanes usados en Rosario", plural: "sedanes" },
  "Hatchback": { slug: "hatchbacks-usados-en-rosario", h1: "Hatchbacks usados en Rosario", plural: "hatchbacks" },
  "SUV": { slug: "suv-usadas-en-rosario", h1: "SUV usadas en Rosario", plural: "SUV" },
  "Pick-up": { slug: "pick-ups-usadas-en-rosario", h1: "Camionetas y pick-ups usadas en Rosario", plural: "camionetas" },
  "Utilitario": { slug: "utilitarios-usados-en-rosario", h1: "Utilitarios usados en Rosario", plural: "utilitarios" },
};

const SAMPLE = [
  { marca: "Toyota", modelo: "Corolla XEI 2.0 CVT", anio: 2021, km: 48000, precio: 24500, moneda: "US$", tipo: "Sedán", combustible: "Nafta", estado: "Disponible", descripcion: "Único dueño, service al día en concesionario oficial. Caja automática CVT, pantalla multimedia con Android Auto y Apple CarPlay, cámara de retroceso. Cubiertas en muy buen estado.", color: "#C9CDD2" },
  { marca: "Volkswagen", modelo: "Amarok V6 Highline", anio: 2019, km: 92000, precio: 36900, moneda: "US$", tipo: "Pick-up", combustible: "Diésel", estado: "Reservado", descripcion: "Motor V6 3.0 con tracción 4x4 permanente. Cuero, techo de lona y barra antivuelco. Services documentados.", color: "#BEC3C9" },
  { marca: "Peugeot", modelo: "208 Allure 1.6", anio: 2022, km: 31000, precio: 17800, moneda: "US$", tipo: "Hatchback", combustible: "Nafta", estado: "Disponible", descripcion: "Muy poco uso. Tablero digital i-Cockpit, sensores de estacionamiento y control de velocidad crucero.", color: "#D4D3D0" },
  { marca: "Jeep", modelo: "Compass Longitude", anio: 2020, km: 67000, precio: 27900, moneda: "US$", tipo: "SUV", combustible: "Nafta", estado: "Disponible", descripcion: "Caja automática de 6 marchas, climatizador bizona y llantas de aleación. Ideal para familia.", color: "#C5C9CE" },
  { marca: "Ford", modelo: "Ranger XLT 3.2", anio: 2018, km: 110000, precio: 29500, moneda: "US$", tipo: "Pick-up", combustible: "Diésel", estado: "Disponible", descripcion: "Doble cabina 4x4 manual. Enganche, cobertor de caja y services al día.", color: "#CDCFD2" },
  { marca: "Chevrolet", modelo: "Onix Premier 1.0T", anio: 2023, km: 18000, precio: 19900, moneda: "US$", tipo: "Hatchback", combustible: "Nafta", estado: "Disponible", descripcion: "Motor turbo, WiFi a bordo y seis airbags. Garantía de fábrica vigente.", color: "#D6D7D9" },
  { marca: "Toyota", modelo: "Hilux SRV 2.8", anio: 2017, km: 135000, precio: 31000, moneda: "US$", tipo: "Pick-up", combustible: "Diésel", estado: "Vendido", entrega: "Octubre 2026", color: "#C3C7CC" },
  { marca: "Fiat", modelo: "Cronos Precision", anio: 2021, km: 52000, precio: 15500, moneda: "US$", tipo: "Sedán", combustible: "Nafta", estado: "Vendido", entrega: "Octubre 2026", color: "#CFD1D4" },
  { marca: "Renault", modelo: "Duster Intens", anio: 2020, km: 71000, precio: 18200, moneda: "US$", tipo: "SUV", combustible: "Nafta", estado: "Vendido", entrega: "Septiembre 2026", color: "#C8CBCF" },
  { marca: "Volkswagen", modelo: "Golf Highline", anio: 2016, km: 98000, precio: 16900, moneda: "US$", tipo: "Hatchback", combustible: "Nafta", estado: "Vendido", entrega: "Septiembre 2026", color: "#D1D3D6" },
];

// ---------- utilidades ----------
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = n => Number(n || 0).toLocaleString("es-AR");
const slugify = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const wa = msg => `https://wa.me/${CFG.WA}?text=${encodeURIComponent(msg)}`;
const img = (id, w = 1200) => `https://lh3.googleusercontent.com/d/${id}=w${w}`;
const precioTxt = a => a.precio ? `${a.moneda || "US$"} ${fmt(a.precio)}` : "Consultar";
const nombre = a => `${a.marca} ${a.modelo} ${a.anio}`;
const driveIds = t => String(t || "").split(/[,\s]+/).map(u => (u.match(/[-\w]{25,}/) || [])[0]).filter(Boolean);

async function leerStock() {
  if (!CFG.SHEET_ID) return SAMPLE.map(a => ({ ...a, fotos: [] }));
  const r = await fetch(`https://docs.google.com/spreadsheets/d/${CFG.SHEET_ID}/gviz/tq?tqx=out:json&sheet=Stock`);
  const t = await r.text();
  const data = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
  const cols = data.table.cols.map(c => (c.label || "").toLowerCase());
  const get = (row, n) => { const i = cols.findIndex(c => c.startsWith(n)); const c = i < 0 ? null : row.c[i]; return c ? (c.f ?? c.v ?? "") : ""; };
  const num = v => Number(String(v).replace(/[^\d]/g, "")) || 0;
  return data.table.rows.map(row => ({
    id: get(row, "id"), marca: get(row, "marca"), modelo: get(row, "modelo"), anio: num(get(row, "año")), km: num(get(row, "kil")),
    precio: num(get(row, "precio")), moneda: get(row, "moneda") || "US$", tipo: get(row, "tipo"), combustible: get(row, "combustible"),
    descripcion: get(row, "descrip"), estado: get(row, "estado") || "Disponible", fotos: driveIds(get(row, "fotos")),
    fotoEntrega: driveIds(get(row, "foto de entrega"))[0], entrega: get(row, "fecha de entrega"), alta: get(row, "alta"), color: "#CDD0D4",
  })).filter(a => a.marca && a.modelo);
}

// ---------- piezas comunes ----------
const CAR_SVG = `<svg viewBox="0 0 400 150" aria-hidden="true"><use href="#car-shape" fill="#2B2724"/></svg>`;
const WA_ICON = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>`;
const SVG_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><g id="car-shape">
<path d="M18 108c0-14 9-21 26-23l62-7c22-24 44-34 72-35h70c26 1 46 12 66 33l40 6c18 3 28 11 28 26v10H18z"/>
<path d="M122 79c18-19 34-27 56-28h34v28z" fill="#ffffff" fill-opacity=".28"/><path d="M222 51h28c20 1 34 9 48 28h-76z" fill="#ffffff" fill-opacity=".28"/>
<circle cx="96" cy="118" r="24" fill="#151313"/><circle cx="96" cy="118" r="10" fill="#8f8f92"/><circle cx="310" cy="118" r="24" fill="#151313"/><circle cx="310" cy="118" r="10" fill="#8f8f92"/></g></defs></svg>`;

const DEALER = {
  "@type": "AutoDealer", "@id": CFG.SITE_URL + "/#dealer", name: "Vecchio Automotores", url: CFG.SITE_URL + "/",
  logo: CFG.SITE_URL + "/logo.png", image: CFG.SITE_URL + "/logo.png",
  telephone: CFG.TEL_INTL, email: CFG.EMAIL, priceRange: "$$",
  description: "Empresa familiar con más de 40 años en el rubro. Compra y venta de autos usados multimarca en Rosario.",
  address: { "@type": "PostalAddress", streetAddress: CFG.CALLE, addressLocality: "Rosario", addressRegion: "Santa Fe", postalCode: CFG.CP, addressCountry: "AR" },
  areaServed: ["Rosario", "Funes", "Roldán", "Granadero Baigorria", "Villa Gobernador Gálvez", "Pérez", "Soldini"].map(n => ({ "@type": "City", name: n })),
  openingHoursSpecification: [
    { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "09:30", closes: "13:00" },
    { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "16:30", closes: "20:00" },
    { "@type": "OpeningHoursSpecification", dayOfWeek: "Saturday", opens: "09:30", closes: "13:00" },
  ],
  sameAs: [CFG.IG, CFG.FB],
};

function layout({ title, desc, canonical, depth = 0, jsonld = [], body, ogImage, extraCss = "" }) {
  const up = depth ? "../".repeat(depth) : "";
  const robots = CFG.STAGING ? `<meta name="robots" content="noindex, nofollow">` : `<meta name="robots" content="index, follow, max-image-preview:large">`;
  return `<!DOCTYPE html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${robots}
<link rel="canonical" href="${canonical}">
<meta property="og:site_name" content="Vecchio Automotores">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_AR">
<meta property="og:image" content="${ogImage || CFG.SITE_URL + "/logo.png"}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#004C9C">
<meta name="geo.region" content="AR-S">
<meta name="geo.placename" content="Rosario">
<link rel="icon" href="${up}logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,300..800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${up}styles.css">
${extraCss ? `<style>${extraCss}</style>` : ""}
${jsonld.map(j => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...j })}</script>`).join("\n")}
</head>
<body>
${CFG.STAGING ? `<div class="draft">Versión de prueba. Los autos y precios son de ejemplo hasta conectar el panel de stock.</div>` : ""}
<header class="site">
  <div class="wrap bar">
    <a class="logo" href="${up}index.html" aria-label="Vecchio Automotores, inicio"><img src="${up}logo.png" alt="Vecchio Automotores" width="230" height="54"></a>
    <nav class="main" aria-label="Principal">
      <a href="${up}index.html#stock">Stock</a>
      <a href="${up}index.html#tu-usado">Tomamos tu usado</a>
      <a href="${up}index.html#vendidos">Vendidos</a>
      <a href="${up}index.html#preguntas">Preguntas</a>
      <a href="${up}index.html#visitanos">Visitanos</a>
    </nav>
    <a class="btn btn-green" href="${wa("Hola, quiero consultar por el stock de Vecchio Automotores.")}" target="_blank" rel="noopener">${WA_ICON}<span>Escribinos</span></a>
  </div>
</header>
${body}
<footer>
  <div class="wrap foot">
    <div>
      <img src="${up}logo.png" alt="Vecchio Automotores" width="170" height="40" style="display:block;margin-bottom:12px">
      <p>Empresa familiar con más de 40 años en el rubro. Compra y venta de autos usados multimarca en Rosario, Funes, Roldán y la región.</p>
    </div>
    <div>
      <p><b>Autos por tipo</b></p>
      <p class="links">${Object.entries(TIPOS).filter(([t]) => STOCK_TIPOS.has(t)).map(([, v]) => `<a href="${up}${v.slug}.html">${esc(v.h1)}</a>`).join("")}</p>
    </div>
    <div>
      <p><b>Contacto</b></p>
      <p>${CFG.CALLE}, Rosario<br>WhatsApp ${CFG.WA_TXT}<br>Teléfono ${CFG.TEL}<br>${CFG.EMAIL}</p>
      <p>Lunes a viernes 9:30 a 13 y 16:30 a 20 h<br>Sábados 9:30 a 13 h</p>
    </div>
  </div>
</footer>
<a class="wa-float" href="${wa("Hola, quiero consultar por el stock de Vecchio Automotores.")}" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp">${WA_ICON}</a>
${SVG_DEFS}
</body>
</html>`;
}

function card(a, up = "") {
  const url = `${up}autos/${a.slug}.html`;
  const foto = a.fotos[0] ? `<img src="${img(a.fotos[0], 800)}" alt="${esc(nombre(a))} usado en venta en Rosario" loading="lazy" width="800" height="600">` : CAR_SVG;
  return `<article class="car-card" data-tipo="${esc(a.tipo)}" data-precio="${a.precio || 0}" data-km="${a.km}" data-orden="${a.orden}">
  <a class="car-img" href="${url}" style="background:${a.color}" tabindex="-1" aria-hidden="true">${a.estado === "Reservado" ? `<span class="tag">Reservado</span>` : ""}${foto}</a>
  <div class="car-meta">
    <h3><a href="${url}">${esc(a.marca)} ${esc(a.modelo)}</a></h3>
    <span class="price">${precioTxt(a)}</span>
    <span class="specs">${a.anio}, ${fmt(a.km)} km, ${esc(a.combustible)}</span>
    ${a.descripcion ? `<p class="desc">${esc(a.descripcion)}</p>` : ""}
  </div>
  <div class="card-actions">
    <a class="ask" href="${url}">Ver fotos y detalles</a>
    <a class="ask" href="${wa(`Hola, me interesa el ${nombre(a)} que vi en la web.`)}" target="_blank" rel="noopener">Consultar por WhatsApp</a>
  </div>
</article>`;
}

function soldCard(a, up = "") {
  const id = a.fotoEntrega || a.fotos[0];
  const foto = id ? `<img src="${img(id, 600)}" alt="Entrega de ${esc(nombre(a))} en Rosario" loading="lazy">` : CAR_SVG;
  return `<figure class="sold" style="margin:0"><div class="ph" style="background:${a.color}"><span class="tag">Entregado</span>${foto}</div>
  <p>${esc(nombre(a))}<small>${esc(a.entrega || "")}</small></p></figure>`;
}

const FAQ = [
  ["¿Toman mi auto usado como parte de pago?", "Sí. Lo revisamos en el momento y te damos una cotización para usarlo como parte de pago."],
  ["¿Tienen financiación?", "Sí, trabajamos con créditos prendarios en pesos. Consultanos las condiciones vigentes."],
  ["¿Se encargan de la transferencia?", "Sí. Tenemos gestoría y nos ocupamos de la transferencia y toda la documentación."],
  ["¿Puedo ver el auto antes de reservarlo?", "Claro. Coordinamos por WhatsApp y lo ves y probás en el local de Bv. Seguí 3401."],
  ["¿Venden autos de todas las marcas?", "Sí, somos multimarca: autos, SUV y camionetas usadas de distintas marcas y años."],
];

// ---------- páginas ----------
function paginaInicio(stock, vendidos) {
  const body = `
<main>
  <section class="hero" style="padding-bottom:0">
    <div class="wrap hero-grid">
      <h1>Autos usados elegidos uno por uno, en Rosario.</h1>
      <div class="hero-foot">
        <p class="lede">Empresa familiar con más de 40 años en el rubro. Autos multimarca, tomamos tu usado, financiamos y hacemos la gestoría. En Bv. Seguí 3401, zona sur de Rosario.</p>
        <div class="actions">
          <a class="btn btn-green" href="#stock">Ver autos disponibles</a>
          <a class="btn btn-line" href="${wa("Hola, quiero cotizar mi auto usado.")}" target="_blank" rel="noopener">Cotizar mi usado</a>
        </div>
      </div>
    </div>
    <div class="wrap">
      <div class="hero-photo" role="img" aria-label="Local de Vecchio Automotores en Bv. Seguí 3401, Rosario">
        ${stock[0] && stock[0].fotos[0] ? `<img src="${img(stock[0].fotos[0], 1800)}" alt="" style="width:100%;height:100%;object-fit:cover">` : `<span class="photo-note">Acá va la foto del local o de un auto destacado</span><div class="floor"></div><svg class="car" viewBox="0 0 400 150" aria-hidden="true"><use href="#car-shape" fill="#2B2724"/></svg>`}
      </div>
      <div class="values">
        <div><h3>Más de 40 años en el rubro</h3><p>Una empresa familiar que atiende en persona, con el auto a la vista.</p></div>
        <div><h3>Tu usado como parte de pago</h3><p>Lo cotizamos en el momento, con el auto a la vista.</p></div>
        <div><h3>Financiación y gestoría</h3><p>Crédito prendario y nos ocupamos de la transferencia.</p></div>
      </div>
    </div>
  </section>

  <section id="stock">
    <div class="wrap">
      <div class="sec-head">
        <div>
          <h2>Autos usados disponibles</h2>
          <p>${stock.length} unidades en stock hoy. Tocá cualquier auto para ver todas las fotos o consultá directo por WhatsApp.</p>
        </div>
        <div class="filters" role="group" aria-label="Filtrar por tipo">
          <button class="chip" data-type="todos" aria-pressed="true">Todos</button>
          ${[...STOCK_TIPOS].map(t => `<button class="chip" data-type="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join("")}
          <select id="sort" class="sort" aria-label="Ordenar">
            <option value="orden">Más recientes</option>
            <option value="precio-asc">Menor precio</option>
            <option value="precio-desc">Mayor precio</option>
            <option value="km">Menos kilómetros</option>
          </select>
        </div>
      </div>
      <div class="stock" id="stock-grid">${stock.map(a => card(a)).join("\n")}</div>
      <p class="empty" id="empty" hidden>No hay unidades de este tipo ahora. <a href="${wa("Hola, busco un auto y no lo encontré en el stock. Avísenme si entra uno:")}" target="_blank" rel="noopener">Escribinos y te avisamos cuando entre una.</a></p>
    </div>
  </section>

  <section id="tu-usado" class="trade">
    <div class="wrap trade-grid">
      <div>
        <h2>Traé tu usado y salí con otro.</h2>
        <p>Cotizamos tu auto con él a la vista y lo tomamos como parte de pago. La diferencia la podés financiar.</p>
        <p style="margin-top:28px"><a class="btn btn-line" href="${wa("Hola, quiero cotizar mi usado. Es un [marca, modelo, año, km].")}" target="_blank" rel="noopener">Cotizar mi usado por WhatsApp</a></p>
      </div>
      <ol class="steps">
        <li><div><b>Mandanos marca, modelo, año y kilómetros</b><span>Con un par de fotos te damos un valor de referencia.</span></div></li>
        <li><div><b>Lo vemos en el local</b><span>Revisamos el auto y te confirmamos la cotización.</span></div></li>
        <li><div><b>Elegís tu próximo auto</b><span>Tu usado entra como parte de pago y armamos la financiación.</span></div></li>
        <li><div><b>Nos ocupamos de los papeles</b><span>Transferencia y documentación, con vos en cada paso.</span></div></li>
      </ol>
    </div>
  </section>

  <section id="vendidos">
    <div class="wrap">
      <div class="sec-head"><div><h2>Ya entregados</h2><p>Algunos de los autos que encontraron dueño en los últimos meses.</p></div></div>
      <div class="sold-strip">${vendidos.slice(0, 12).map(a => soldCard(a)).join("")}</div>
    </div>
  </section>

  <section id="canales" style="padding-top:0">
    <div class="wrap">
      <div class="channels">
        <div>
          <h2 style="font-size:clamp(26px,3vw,36px)">¿Nos viste en RosarioGarage o Marketplace?</h2>
          <p>Acá tenés todo el stock junto, con más fotos y actualizado. Consultá por WhatsApp citando el auto y te respondemos enseguida.</p>
        </div>
        <ul>
          <li><a href="${wa("Hola, vi un auto de ustedes en RosarioGarage o Marketplace y quiero consultar.")}" target="_blank" rel="noopener">Lo vi en RosarioGarage o Marketplace</a></li>
          <li><a href="${CFG.IG}" target="_blank" rel="noopener">Instagram</a></li>
          <li><a href="${CFG.FB}" target="_blank" rel="noopener">Facebook</a></li>
        </ul>
      </div>
    </div>
  </section>

  <section id="preguntas">
    <div class="wrap two">
      <div>
        <h2>Preguntas frecuentes</h2>
        ${FAQ.map(([q, r], i) => `<details${i ? "" : " open"}><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join("")}
      </div>
      <div class="visit" id="visitanos">
        <h2>Visitanos</h2>
        <dl>
          <dt>Dirección</dt><dd>${CFG.CALLE}, Rosario, Santa Fe</dd>
          <dt>Horario</dt><dd>Lunes a viernes de 9:30 a 13 y de 16:30 a 20 h<br>Sábados de 9:30 a 13 h</dd>
          <dt>WhatsApp</dt><dd><a href="${wa("Hola!")}" target="_blank" rel="noopener">${CFG.WA_TXT}</a></dd>
          <dt>Teléfono</dt><dd>${CFG.TEL}</dd>
          <dt>Email</dt><dd>${CFG.EMAIL}</dd>
        </dl>
        <a class="map" href="${CFG.MAPS}" target="_blank" rel="noopener">Cómo llegar en Google Maps</a>
      </div>
    </div>
  </section>
</main>
<script>
const grid = document.getElementById("stock-grid"), cards = [...grid.children];
let filtro = "todos", orden = "orden";
function aplicar(){
  const vis = cards.filter(c => filtro === "todos" || c.dataset.tipo === filtro);
  const by = { "orden": (a,b)=>a.dataset.orden-b.dataset.orden, "precio-asc": (a,b)=>(+a.dataset.precio||1e12)-(+b.dataset.precio||1e12),
               "precio-desc": (a,b)=>b.dataset.precio-a.dataset.precio, "km": (a,b)=>a.dataset.km-b.dataset.km }[orden];
  cards.forEach(c => c.hidden = !vis.includes(c));
  vis.sort(by).forEach(c => grid.appendChild(c));
  document.getElementById("empty").hidden = vis.length > 0;
}
document.querySelectorAll(".chip").forEach(c => c.addEventListener("click", () => {
  document.querySelectorAll(".chip").forEach(x => x.setAttribute("aria-pressed", x === c)); filtro = c.dataset.type; aplicar();
}));
document.getElementById("sort").addEventListener("change", e => { orden = e.target.value; aplicar(); });
</script>`;
  return layout({
    title: "Autos usados en Rosario | Vecchio Automotores, más de 40 años",
    desc: `Concesionaria de autos usados multimarca en Rosario, Bv. Seguí 3401. ${stock.length} unidades en stock. Tomamos tu usado, financiamos y hacemos la gestoría. Consultá por WhatsApp.`,
    canonical: CFG.SITE_URL + "/",
    jsonld: [
      DEALER,
      { "@type": "WebSite", name: "Vecchio Automotores", url: CFG.SITE_URL + "/" },
      { "@type": "FAQPage", mainEntity: FAQ.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) },
      { "@type": "ItemList", name: "Autos usados disponibles", itemListElement: stock.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: `${CFG.SITE_URL}/autos/${a.slug}.html`, name: nombre(a) })) },
    ],
    body,
  });
}

function paginaAuto(a, stock) {
  const vendido = a.estado === "Vendido";
  const similares = stock.filter(x => x !== a && x.tipo === a.tipo).concat(stock.filter(x => x !== a && x.tipo !== a.tipo)).slice(0, 3);
  const fotos = a.fotos.length ? a.fotos : [];
  const titulo = `${nombre(a)} usado en Rosario${a.precio ? ", " + precioTxt(a) : ""} | Vecchio Automotores`;
  const desc = `${nombre(a)}, ${fmt(a.km)} km, ${a.combustible}. ${a.descripcion ? a.descripcion.slice(0, 90) + ". " : ""}En venta en Vecchio Automotores, Rosario. Tomamos tu usado y financiamos.`;
  const canonical = `${CFG.SITE_URL}/autos/${a.slug}.html`;
  const msg = `Hola, me interesa el ${nombre(a)} que vi en la web. ¿Sigue disponible?`;
  const body = `
<main class="wrap auto">
  <nav class="crumbs" aria-label="Ruta"><a href="../index.html">Inicio</a> / <a href="../${TIPOS[a.tipo] ? TIPOS[a.tipo].slug : "index"}.html">${esc(TIPOS[a.tipo] ? TIPOS[a.tipo].h1 : "Stock")}</a> / <span>${esc(a.marca)} ${esc(a.modelo)}</span></nav>
  ${vendido ? `<div class="sold-note">Este auto ya se vendió. Abajo tenés unidades parecidas que siguen disponibles.</div>` : ""}
  <div class="auto-grid">
    <div class="gallery">
      <div class="g-main" style="background:${a.color}">${a.estado === "Reservado" ? `<span class="tag">Reservado</span>` : ""}
        ${fotos[0] ? `<img id="gmain" src="${img(fotos[0], 1600)}" alt="${esc(nombre(a))} en venta en Rosario, foto 1" width="1600" height="1200">` : CAR_SVG}
      </div>
      ${fotos.length > 1 ? `<div class="g-thumbs">${fotos.map((f, i) => `<button data-src="${img(f, 1600)}" aria-label="Ver foto ${i + 1}"><img src="${img(f, 240)}" alt="${esc(nombre(a))}, foto ${i + 1}" loading="lazy"></button>`).join("")}</div>` : ""}
    </div>
    <div class="info">
      <h1>${esc(a.marca)} ${esc(a.modelo)} <span>${a.anio}</span></h1>
      <p class="big-price">${vendido ? "Vendido" : precioTxt(a)}</p>
      <dl class="specs-list">
        <dt>Año</dt><dd>${a.anio}</dd>
        <dt>Kilómetros</dt><dd>${fmt(a.km)} km</dd>
        <dt>Combustible</dt><dd>${esc(a.combustible)}</dd>
        <dt>Tipo</dt><dd>${esc(a.tipo)}</dd>
        <dt>Ubicación</dt><dd>${CFG.CALLE}, Rosario</dd>
      </dl>
      ${a.descripcion ? `<h2 class="h-small">Descripción</h2><p class="descr">${esc(a.descripcion)}</p>` : ""}
      ${vendido ? "" : `<div class="auto-actions">
        <a class="btn btn-green" href="${wa(msg)}" target="_blank" rel="noopener">${WA_ICON}Consultar por este auto</a>
        <a class="btn btn-line" href="${wa(`Hola, me interesa el ${nombre(a)} y quiero entregar mi usado como parte de pago. Tengo un [marca, modelo, año, km].`)}" target="_blank" rel="noopener">Entregar mi usado como parte de pago</a>
      </div>
      <ul class="perks"><li>Tomamos tu usado</li><li>Financiación con crédito prendario</li><li>Gestoría y transferencia incluidas</li></ul>`}
    </div>
  </div>

  ${similares.length ? `<section class="related"><h2>${vendido ? "Unidades parecidas disponibles" : "También te puede interesar"}</h2><div class="stock">${similares.map(x => card(x, "../")).join("")}</div></section>` : ""}
</main>
<script>
document.querySelectorAll(".g-thumbs button").forEach(b => b.addEventListener("click", () => { document.getElementById("gmain").src = b.dataset.src; }));
</script>`;
  const car = {
    "@type": "Car", name: nombre(a), brand: { "@type": "Brand", name: a.marca }, model: a.modelo, vehicleModelDate: String(a.anio),
    mileageFromOdometer: { "@type": "QuantitativeValue", value: a.km, unitCode: "KMT" }, fuelType: a.combustible, bodyType: a.tipo,
    itemCondition: "https://schema.org/UsedCondition", description: a.descripcion || desc, url: canonical,
    image: fotos.length ? fotos.map(f => img(f, 1600)) : [CFG.SITE_URL + "/logo.png"],
    offers: {
      "@type": "Offer", url: canonical, priceCurrency: a.moneda === "$" ? "ARS" : "USD", ...(a.precio ? { price: a.precio } : {}),
      availability: vendido ? "https://schema.org/SoldOut" : a.estado === "Reservado" ? "https://schema.org/LimitedAvailability" : "https://schema.org/InStock",
      itemCondition: "https://schema.org/UsedCondition", seller: { "@id": CFG.SITE_URL + "/#dealer" },
    },
  };
  return layout({
    title: titulo, desc, canonical, depth: 1, ogImage: fotos[0] ? img(fotos[0], 1200) : undefined,
    jsonld: [car, DEALER, { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Inicio", item: CFG.SITE_URL + "/" },
      ...(TIPOS[a.tipo] ? [{ "@type": "ListItem", position: 2, name: TIPOS[a.tipo].h1, item: `${CFG.SITE_URL}/${TIPOS[a.tipo].slug}.html` }] : []),
      { "@type": "ListItem", position: 3, name: nombre(a), item: canonical },
    ] }],
    body,
  });
}

function paginaTipo(tipo, stock) {
  const t = TIPOS[tipo];
  const lista = stock.filter(a => a.tipo === tipo);
  const body = `
<main class="wrap" style="padding-top:56px;padding-bottom:96px">
  <nav class="crumbs" aria-label="Ruta"><a href="index.html">Inicio</a> / <span>${esc(t.h1)}</span></nav>
  <h1 class="cat-h1">${esc(t.h1)}</h1>
  <p class="lede-cat">Tenemos ${lista.length} ${lista.length === 1 ? "unidad" : t.plural} en stock en ${CFG.CALLE}. Tomamos tu usado como parte de pago, financiamos y hacemos la gestoría. Empresa familiar con más de 40 años en Rosario.</p>
  <div class="stock">${lista.map(a => card(a)).join("")}</div>
  <p style="margin-top:48px"><a class="btn btn-green" href="${wa(`Hola, busco ${t.plural} usados. ¿Qué tienen disponible?`)}" target="_blank" rel="noopener">${WA_ICON}Consultar por ${esc(t.plural)}</a></p>
</main>`;
  return layout({
    title: `${t.h1} | Vecchio Automotores`,
    desc: `${lista.length} ${t.plural} usados en venta en Rosario, en Vecchio Automotores (${CFG.CALLE}). Tomamos tu usado y financiamos. Fotos, precios y kilómetros actualizados.`,
    canonical: `${CFG.SITE_URL}/${t.slug}.html`,
    jsonld: [DEALER, { "@type": "ItemList", name: t.h1, itemListElement: lista.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: `${CFG.SITE_URL}/autos/${a.slug}.html`, name: nombre(a) })) }],
    body,
  });
}

const EXTRA_CSS = `
.car-card[hidden]{display:none}
.foot{display:grid !important;grid-template-columns:1.3fr 1fr 1fr;gap:40px}
.foot p{margin:0 0 10px}.foot .links a{display:block;text-decoration:none;color:var(--muted);margin-bottom:6px}.foot .links a:hover{color:var(--ink)}
.car-meta h3 a{text-decoration:none}.car-meta h3 a:hover{color:var(--green)}
.card-actions{display:flex;gap:18px;flex-wrap:wrap}
.crumbs{font-size:14px;color:var(--muted);margin:28px 0 20px}.crumbs a{color:var(--muted)}
.auto-grid{display:grid;grid-template-columns:1.4fr 1fr;gap:48px;align-items:start}
.g-main{aspect-ratio:4/3;position:relative;overflow:hidden}
.g-main img{width:100%;height:100%;object-fit:cover;display:block}
.g-main svg{position:absolute;left:50%;bottom:14%;transform:translateX(-50%);width:84%}
.g-main .tag{position:absolute;top:14px;left:14px;z-index:1;background:var(--ink);color:#fff;font-size:13px;font-weight:600;padding:5px 11px;border-radius:999px}
.g-thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:8px;margin-top:8px}
.g-thumbs button{padding:0;border:0;cursor:pointer;aspect-ratio:4/3;overflow:hidden;background:var(--stone)}
.g-thumbs img{width:100%;height:100%;object-fit:cover;display:block}
.info h1{font-variation-settings:var(--wide);font-weight:700;font-size:clamp(30px,3.6vw,44px);line-height:1.02;letter-spacing:-.025em;margin:0}
.info h1 span{color:var(--muted);font-weight:500}
.big-price{font-variation-settings:var(--wide);font-weight:700;font-size:30px;color:var(--green);margin:14px 0 22px;padding-bottom:18px;border-bottom:3px solid var(--green)}
.specs-list{display:grid;grid-template-columns:130px 1fr;gap:10px 16px;margin:0 0 24px}.specs-list dt{color:var(--muted)}.specs-list dd{margin:0;font-weight:600}
.h-small{font-size:18px;margin:0 0 8px;font-variation-settings:"wdth" 100}
.descr{margin:0 0 26px}
.auto-actions{display:flex;flex-direction:column;gap:10px}.auto-actions .btn{justify-content:center}
.perks{list-style:none;padding:0;margin:22px 0 0;color:var(--muted);font-size:15px}.perks li{padding:8px 0;border-top:1px solid var(--stone)}
.sold-note{background:var(--ink);color:#fff;padding:14px 18px;margin-bottom:20px}
.related{padding:88px 0 96px}
.cat-h1{font-variation-settings:var(--wide);font-weight:700;font-size:clamp(36px,5.4vw,72px);letter-spacing:-.03em;line-height:.98;margin:0 0 18px;max-width:16ch}
.lede-cat{color:var(--muted);font-size:18px;max-width:60ch;margin:0 0 48px}
#preguntas{padding-top:96px}
@media (max-width:960px){.auto-grid{grid-template-columns:1fr;gap:28px}.foot{grid-template-columns:1fr}}
`;

let STOCK_TIPOS = new Set();

(async () => {
  const todos = await leerStock();
  const usados = new Set();
  todos.forEach((a, i) => {
    let s = slugify(`${a.marca} ${a.modelo} ${a.anio}`) + "-rosario";
    if (usados.has(s)) s += "-" + (a.id ? slugify(a.id) : i);
    usados.add(s); a.slug = s; a.orden = i;
  });
  const stock = todos.filter(a => a.estado !== "Vendido");
  const vendidos = todos.filter(a => a.estado === "Vendido");
  STOCK_TIPOS = new Set(Object.keys(TIPOS).filter(t => stock.some(a => a.tipo === t)));

  const out = CFG.OUT;
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(path.join(out, "autos"), { recursive: true });
  fs.writeFileSync(path.join(out, "styles.css"), fs.readFileSync(path.join(__dirname, "styles.css"), "utf8") + EXTRA_CSS);
  fs.copyFileSync(path.join(__dirname, "logo.png"), path.join(out, "logo.png"));

  const urls = [{ loc: CFG.SITE_URL + "/", pri: "1.0" }];
  fs.writeFileSync(path.join(out, "index.html"), paginaInicio(stock, vendidos));
  for (const a of todos) {
    fs.writeFileSync(path.join(out, "autos", a.slug + ".html"), paginaAuto(a, stock));
    urls.push({ loc: `${CFG.SITE_URL}/autos/${a.slug}.html`, pri: a.estado === "Vendido" ? "0.3" : "0.8" });
  }
  for (const t of STOCK_TIPOS) {
    fs.writeFileSync(path.join(out, TIPOS[t].slug + ".html"), paginaTipo(t, stock));
    urls.push({ loc: `${CFG.SITE_URL}/${TIPOS[t].slug}.html`, pri: "0.7" });
  }
  const hoy = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(path.join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${u.loc}</loc><lastmod>${hoy}</lastmod><priority>${u.pri}</priority></url>`).join("\n")}\n</urlset>\n`);
  fs.writeFileSync(path.join(out, "robots.txt"), CFG.STAGING ? "User-agent: *\nDisallow: /\n" : `User-agent: *\nAllow: /\n\nSitemap: ${CFG.SITE_URL}/sitemap.xml\n`);
  console.log(`Listo: ${stock.length} en stock, ${vendidos.length} vendidos, ${urls.length} páginas en ${out}/`);
})();
