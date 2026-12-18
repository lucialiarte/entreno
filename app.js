{
/* ================= utilidades ================= */
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = v => (Math.round(v * 10) / 10 + "").replace(".", ",");
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const nowHM = () => { const d = new Date(); return d.getHours() + ":" + L.pad(d.getMinutes()); };
const hh = h => { const a = String(h || "").split(":"); return a.length < 2 ? "" : L.pad(+a[0]) + ":" + a[1].slice(0, 2); };

const KEY = "lucia-entreno-v1";
const S = {
  ent: {}, sue: {}, reg: {}, med: {}, agua: {}, menu: {}, compra: {}, sal: {}, prefs: { fav: [], no: [] },
  calE: L.today().slice(0, 7), calR: L.today().slice(0, 7), selE: L.today(), wk: 0, cw: 0, recQ: "", recCat: ""
};
const COLS = { entrenos: "ent", sueno: "sue", regla: "reg", medidas: "med", agua: "agua", menu: "menu", compra: "compra" };

const ROUTES = {
  inicio: { t: "Hola, Lucía", c: "#23232a" },
  entreno: { t: "Entrenamiento", c: "var(--red)", p: "inicio" },
  alimentacion: { t: "Alimentación", c: "var(--pur)", p: "inicio" },
  menu: { t: "Menú semanal", c: "var(--menu)", p: "alimentacion" },
  compra: { t: "Lista de la compra", c: "var(--compra)", p: "alimentacion" },
  recetas: { t: "Recetas", c: "var(--recetas)", p: "alimentacion" },
  agua: { t: "Agua", c: "var(--agua)", p: "alimentacion" },
  salud: { t: "Salud", c: "var(--grn)", p: "inicio" },
  sueno: { t: "Sueño", c: "var(--navy)", p: "salud" },
  regla: { t: "Regla", c: "var(--regla)", p: "salud" },
  medidas: { t: "Peso y cintura", c: "var(--grn)", p: "salud" },
  datos: { t: "Mis datos", c: "#23232a", p: "inicio" }
};
const route = () => { const h = location.hash.slice(1); return ROUTES[h] ? h : "inicio"; };

function toast(msg) {
  const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

/* ================= guardado (en este móvil) ================= */
const DATA_KEYS = ["ent", "sue", "reg", "med", "agua", "menu", "compra", "sal", "prefs"];
function cargar() {
  try { const o = JSON.parse(localStorage.getItem(KEY) || "{}"); DATA_KEYS.forEach(k => { if (o[k]) S[k] = o[k]; }); } catch (e) { toast("No se han podido leer tus datos guardados."); }
  if (!S.prefs || !Array.isArray(S.prefs.fav)) S.prefs = { fav: [], no: [] };
}
let saveT = null;
function guardar() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { const o = {}; DATA_KEYS.forEach(k => o[k] = S[k]); o.v = 1; o.guardado = Date.now(); localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { toast("No queda espacio para guardar en el móvil."); } }, 200);
}
function put(col, id, data) { const k = COLS[col]; const m = Object.assign({}, S[k]); m[id] = Object.assign({ _id: id }, data); S[k] = m; guardar(); render(); }
function del(col, id) {
  const k = COLS[col]; const m = Object.assign({}, S[k]); const old = m[id]; delete m[id]; S[k] = m; guardar();
  if (old && old.foto) fotoDel(old.foto);
  render();
}
function savePrefs() { guardar(); }
window.addEventListener("pagehide", () => { if (saveT) { clearTimeout(saveT); try { const o = {}; DATA_KEYS.forEach(k => o[k] = S[k]); o.v = 1; localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} } });
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}

/* fotos: IndexedDB */
let idbP = null;
function idb() {
  if (!idbP) idbP = new Promise((res, rej) => { const r = indexedDB.open("lucia-fotos", 1); r.onupgradeneeded = () => r.result.createObjectStore("f"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return idbP;
}
async function fotoPut(id, blob) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction("f", "readwrite"); t.objectStore("f").put(blob, id); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function fotoGet(id) { const db = await idb(); return new Promise(res => { const r = db.transaction("f").objectStore("f").get(id); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); }); }
async function fotoDel(id) { try { const db = await idb(); db.transaction("f", "readwrite").objectStore("f").delete(id); } catch (e) {} }
const fotoURL = {};
async function hidratarFotos(root) {
  for (const img of (root || document).querySelectorAll("img[data-foto]")) {
    const id = img.dataset.foto; if (!fotoURL[id]) { const b = await fotoGet(id); if (b) fotoURL[id] = URL.createObjectURL(b); }
    if (fotoURL[id]) img.src = fotoURL[id]; else img.remove();
  }
}
function reducir(file) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const s = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => b ? res(b) : rej(), "image/jpeg", 0.75); };
    im.onerror = () => { URL.revokeObjectURL(u); rej(); }; im.src = u;
  });
}

/* ================= iconos y dibujos ================= */
const IC = {
  pesas: c => `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="${c || "#c8102e"}"><rect x="1" y="8.5" width="3" height="7" rx="1"/><rect x="4" y="6" width="3" height="12" rx="1"/><rect x="17" y="6" width="3" height="12" rx="1"/><rect x="20" y="8.5" width="3" height="7" rx="1"/><rect x="7" y="11" width="10" height="2"/></g></svg>`,
  balon: () => `<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="10" ry="6" transform="rotate(-35 12 12)" fill="#8a4b20" stroke="#fff" stroke-width="1.6"/><path d="M8.6 15.4l6.8-6.8M10 11.6l2.4 2.4M11.8 9.8l2.4 2.4M8.3 13.4l2.3 2.3" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/></svg>`,
  trofeo: c => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v4.5a5 5 0 0 1-10 0z" fill="${c}"/><path d="M7 5H3.8a3.4 3.4 0 0 0 3.6 4.2M17 5h3.2a3.4 3.4 0 0 1-3.6 4.2" stroke="${c}" stroke-width="1.7" fill="none"/><rect x="11" y="12" width="2" height="4" fill="${c}"/><rect x="7.5" y="16" width="9" height="3.5" rx="1" fill="${c}"/></svg>`,
  falta: () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="#8a8a94" stroke-width="3.2" stroke-linecap="round"/></svg>`,
  run: () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 16.5c0-3.5 1.2-6.6 2.4-8.6l3.2 1.1c.2 2 2 3.2 4 3.3l6 1.8c2 .6 3.4 1.7 3.4 3.4v1H2.5z" fill="#e65100"/><path d="M2.5 19h19" stroke="#e65100" stroke-width="2" stroke-linecap="round"/></svg>`,
  gota: (fill, stroke, op, sz) => `<svg class="drop" viewBox="0 0 24 24" aria-hidden="true" style="${sz ? `width:${sz}px;height:${sz}px` : ""}"><path d="M12 2.5C9 7.5 5.2 10.8 5.2 15.2a6.8 6.8 0 0 0 13.6 0c0-4.4-3.8-7.7-6.8-12.7z" fill="${fill}" stroke="${stroke}" stroke-width="2" opacity="${op || 1}"/></svg>`,
  plato: () => `<svg class="deco" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#fff"/><circle cx="50" cy="50" r="30" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="3"/><path d="M14 10v26M8 10v14a6 6 0 0 0 12 0V10M86 10c-6 4-8 14-8 22h8v58" stroke="#fff" stroke-width="5" fill="none"/></svg>`,
  corazon: () => `<svg class="deco" viewBox="0 0 100 100"><path d="M50 88S10 62 10 34a20 20 0 0 1 40-6 20 20 0 0 1 40 6c0 28-40 54-40 54z" fill="#fff"/><path d="M18 50h18l6-12 10 26 8-16h22" stroke="#2e7d32" stroke-width="5" fill="none" stroke-linejoin="round"/></svg>`,
  luna: () => `<svg class="deco" viewBox="0 0 100 100"><path d="M64 10a40 40 0 1 0 26 66A34 34 0 0 1 64 10z" fill="#fff"/><circle cx="26" cy="22" r="3" fill="#fff"/><circle cx="40" cy="12" r="2" fill="#fff"/></svg>`,
  bascula: () => `<svg class="deco" viewBox="0 0 100 100"><rect x="10" y="22" width="80" height="68" rx="16" fill="#fff"/><path d="M30 44a20 20 0 0 1 40 0" stroke="#2e7d32" stroke-width="6" fill="none"/><path d="M50 44l8-10" stroke="#2e7d32" stroke-width="5" stroke-linecap="round"/></svg>`,
  vaso: () => `<svg class="deco" viewBox="0 0 100 100"><path d="M22 10h56l-8 82H30z" fill="#fff"/><path d="M26 42h48l-5 46H31z" fill="#1d79d1" opacity=".5"/></svg>`,
  lista: () => `<svg class="deco" viewBox="0 0 100 100"><rect x="18" y="8" width="64" height="86" rx="10" fill="#fff"/><path d="M30 30h40M30 48h40M30 66h26" stroke="#c2185b" stroke-width="6" stroke-linecap="round"/></svg>`,
  libro: () => `<svg class="deco" viewBox="0 0 100 100"><path d="M10 18c14-6 28-6 40 4 12-10 26-10 40-4v70c-14-6-28-6-40 4-12-10-26-10-40-4z" fill="#fff"/><path d="M50 22v70" stroke="#4527a0" stroke-width="4"/></svg>`,
  cal: () => `<svg class="deco" viewBox="0 0 100 100"><rect x="10" y="16" width="80" height="76" rx="12" fill="#fff"/><path d="M10 36h80" stroke="#8e24aa" stroke-width="6"/><path d="M30 8v16M70 8v16" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>`,
  chat: () => `<svg class="deco" viewBox="0 0 100 100"><path d="M12 18h76v52H44L24 88V70H12z" fill="#fff"/><circle cx="34" cy="44" r="5" fill="#b5532f"/><circle cx="50" cy="44" r="5" fill="#b5532f"/><circle cx="66" cy="44" r="5" fill="#b5532f"/></svg>`
};

/* figura de cada ejercicio */
function figura(fr) {
  const ln = (a, b, w, op) => a && b ? `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="currentColor" stroke-width="${w || 7}" stroke-linecap="round" opacity="${op || 1}"/>` : "";
  let eqB = "", eqF = "";
  (fr.eq || []).forEach(q => {
    const [t, x, y, w, h] = q;
    if (t === "bench") eqB += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="var(--mut)" opacity=".6"/><line x1="${x + 6}" y1="${y + h}" x2="${x + 6}" y2="150" stroke="var(--mut)" stroke-width="4" opacity=".6"/><line x1="${x + w - 6}" y1="${y + h}" x2="${x + w - 6}" y2="150" stroke="var(--mut)" stroke-width="4" opacity=".6"/>`;
    else if (t === "back") eqB += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="var(--mut)" opacity=".6"/>`;
    else if (t === "bar") eqB += `<line x1="${x}" y1="${y}" x2="${w}" y2="${h}" stroke="var(--mut)" stroke-width="5" stroke-linecap="round"/>`;
    else if (t === "band") eqB += `<line x1="${x}" y1="${y}" x2="${w}" y2="${h}" stroke="var(--acc)" stroke-width="3" stroke-dasharray="6 4" opacity=".8"/>`;
    else if (t === "plate") eqF += `<circle cx="${x}" cy="${y}" r="13" fill="var(--acc)"/><circle cx="${x}" cy="${y}" r="3.5" fill="var(--card)"/>`;
    else if (t === "db") eqF += `<rect x="${x - 10}" y="${y - 3}" width="20" height="6" rx="2" fill="var(--acc)"/><rect x="${x - 12}" y="${y - 7}" width="6" height="14" rx="2" fill="var(--acc)"/><rect x="${x + 6}" y="${y - 7}" width="6" height="14" rx="2" fill="var(--acc)"/>`;
    else if (t === "kb") eqF += `<path d="M${x - 6} ${y - 6}a6 6 0 0 1 12 0" stroke="var(--acc)" stroke-width="3.5" fill="none"/><circle cx="${x}" cy="${y + 3}" r="9" fill="var(--acc)"/>`;
    else if (t === "hex") eqF += `<polygon points="${x - 14},${y} ${x - 7},${y - 6} ${x + 7},${y - 6} ${x + 14},${y} ${x + 7},${y + 6} ${x - 7},${y + 6}" fill="none" stroke="var(--acc)" stroke-width="4"/><circle cx="${x - 22}" cy="${y}" r="9" fill="var(--acc)"/>`;
  });
  return eqB + ln(fr.p, fr.k2, 7, .45) + ln(fr.k2, fr.f2, 7, .45) + ln(fr.n, fr.e2, 6, .45) + ln(fr.e2, fr.w2, 6, .45) +
    ln(fr.p, fr.k) + ln(fr.k, fr.f) + ln(fr.n, fr.p, 10) + ln(fr.n, fr.e, 6) + ln(fr.e, fr.w, 6) +
    `<circle cx="${fr.h[0]}" cy="${fr.h[1]}" r="9.5" fill="currentColor"/>` + eqF;
}
function figuraEj(ex) {
  const fl = `<line x1="8" y1="151" x2="192" y2="151" stroke="var(--line)" stroke-width="3"/>`;
  if (ex.fr.length === 1) return `<svg viewBox="0 0 200 162" role="img" aria-label="Dibujo de ${esc(ex.n)}">${fl}${figura(ex.fr[0])}</svg>`;
  return `<svg viewBox="0 0 400 172" role="img" aria-label="Dibujo de ${esc(ex.n)}: posición inicial y final">${fl}${figura(ex.fr[0])}<g transform="translate(200 0)">${fl}${figura(ex.fr[1])}</g>
  <path d="M192 80h14m-5-5 5 5-5 5" stroke="var(--mut)" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <text x="100" y="168" text-anchor="middle" font-size="12" fill="var(--mut)" font-weight="600">Inicio</text><text x="300" y="168" text-anchor="middle" font-size="12" fill="var(--mut)" font-weight="600">Final</text></svg>`;
}

/* dibujo de cada plato */
function plato(r, w) {
  const c = r.col || ["#d7a86e", "#9ccc65", "#ffe082"], c0 = c[0], c1 = c[1] || c0, c2 = c[2] || "#9ccc65", pan = "#d9a35b";
  let s = `<ellipse cx="80" cy="96" rx="70" ry="9" fill="#000" opacity=".08"/>`;
  if (r.f === "plato") s += `<ellipse cx="80" cy="62" rx="68" ry="34" fill="#fff" stroke="#e2ddd5" stroke-width="2"/><ellipse cx="80" cy="60" rx="52" ry="24" fill="#f6f3ee"/><path d="M44 60c4-14 22-18 34-10s6 20-8 22-30-2-26-12z" fill="${c0}"/><path d="M84 46c12-6 28-2 30 8s-14 14-26 10-14-12-4-18z" fill="${c1}"/><circle cx="102" cy="70" r="9" fill="${c2}"/><circle cx="92" cy="74" r="6" fill="${c2}"/>`;
  else if (r.f === "bol") s += `<ellipse cx="80" cy="44" rx="58" ry="16" fill="${c0}"/><circle cx="62" cy="42" r="7" fill="${c1}"/><circle cx="90" cy="38" r="6" fill="${c1}"/><circle cx="100" cy="47" r="5" fill="${c2}"/><path d="M22 44c0 30 26 48 58 48s58-18 58-48c-10 9-30 16-58 16s-48-7-58-16z" fill="#fff" stroke="#e2ddd5" stroke-width="2"/>`;
  else if (r.f === "tostada") s += `<rect x="18" y="30" width="58" height="56" rx="14" fill="${pan}"/><rect x="24" y="36" width="46" height="44" rx="10" fill="${c0}"/><rect x="84" y="26" width="58" height="56" rx="14" fill="${pan}"/><rect x="90" y="32" width="46" height="44" rx="10" fill="${c0}"/><circle cx="40" cy="52" r="8" fill="${c1}"/><circle cx="110" cy="56" r="9" fill="${c1}"/><circle cx="56" cy="66" r="6" fill="${c1}"/>`;
  else if (r.f === "bocata") s += `<path d="M14 58c0-14 30-22 66-22s66 8 66 22-30 18-66 18-66-4-66-18z" fill="${pan}"/><path d="M20 60c20 6 100 6 120 0v6c-20 8-100 8-120 0z" fill="${c0}"/><path d="M22 64c20 6 96 6 116 0v4c-20 7-96 7-116 0z" fill="${c1}"/><path d="M16 70c0 10 30 16 64 16s64-6 64-16" fill="${pan}"/><path d="M50 44l6-4M76 42l6-4M102 44l6-4" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>`;
  else if (r.f === "burger") s += `<path d="M30 52c0-22 22-32 50-32s50 10 50 32z" fill="${pan}"/><rect x="26" y="52" width="108" height="8" rx="4" fill="#7cb342"/><rect x="28" y="58" width="104" height="6" fill="${c1}"/><rect x="26" y="64" width="108" height="14" rx="7" fill="${c0}"/><path d="M30 80h100c0 8-10 12-50 12s-50-4-50-12z" fill="${pan}"/><circle cx="66" cy="32" r="2" fill="#fff"/><circle cx="86" cy="28" r="2" fill="#fff"/><circle cx="100" cy="36" r="2" fill="#fff"/>`;
  else if (r.f === "wrap") s += `<path d="M24 76l92-48c14 8 22 22 20 38L46 92c-12 0-20-6-22-16z" fill="#f1d39b"/><path d="M112 30c10 6 18 18 20 30-6-6-14-10-22-10z" fill="${c0}"/><path d="M104 34c8 4 14 10 16 18-8-4-14-6-22-6z" fill="${c1}"/>`;
  else if (r.f === "pizza") s += `<ellipse cx="80" cy="58" rx="64" ry="32" fill="#f1d39b"/><ellipse cx="80" cy="57" rx="54" ry="25" fill="${c0}"/><circle cx="60" cy="52" r="8" fill="${c1}"/><circle cx="92" cy="48" r="7" fill="${c1}"/><circle cx="100" cy="64" r="8" fill="${c1}"/><circle cx="70" cy="68" r="6" fill="${c1}"/>`;
  else if (r.f === "vaso") s += `<path d="M52 12h56l-8 80H60z" fill="#fff" stroke="#e2ddd5" stroke-width="2"/><path d="M56 34h48l-6 56H62z" fill="${c0}"/><ellipse cx="80" cy="34" rx="24" ry="4" fill="${c1}"/><path d="M98 4l-8 30" stroke="#ef5350" stroke-width="4" stroke-linecap="round"/>`;
  else if (r.f === "mochila") s += `<rect x="44" y="24" width="72" height="68" rx="18" fill="${c0}"/><path d="M64 24c0-12 32-12 32 0" stroke="${c0}" stroke-width="6" fill="none"/><rect x="56" y="54" width="48" height="26" rx="8" fill="#000" opacity=".18"/><path d="M120 44c14 10 18 30 6 46-4-16-8-30-6-46z" fill="${c1}"/>`;
  return `<svg viewBox="0 0 160 106" width="${w || 160}" role="img" aria-label="Dibujo de ${esc(r.n)}">${s}</svg>`;
}

/* ================= contexto del día ================= */
const entList = () => Object.values(S.ent);
function ctxMenu(ws) {
  const list = entList(), partidos = {}, diaGym = {};
  list.forEach(e => { if (e.tipo === "partido") partidos[e.fecha] = { hora: e.hora || "10:00" }; if (e.tipo === "gym") diaGym[e.fecha] = e.dia; });
  let nd = L.nextDia(list);
  for (let d = L.today(), i = 0; i < 28; i++, d = L.add(d, 1)) { if (diaGym[d]) continue; if (L.tipoDia(d, { partidos }) === "gym") { diaGym[d] = nd; nd = nd === "A" ? "B" : "A"; } }
  const m = S.menu[ws] || {};
  return { fav: S.prefs.fav, no: S.prefs.no, partidos, diaGym, cambios: m.c || {}, flip: m.flip || {}, sinPan: m.sp || {}, conPan: m.cp || {}, runHora: L.runHora(list) };
}
const weekOf = ws => L.genWeek(ws, ctxMenu(ws));
const weeks = () => { const w0 = L.wstart(L.today()); return [w0, L.add(w0, 7), L.add(w0, 14)]; };
const SLOTN = { desayuno: "Desayuno", bocata: "Media mañana", comida: "Comida", merienda: "Merienda", postflag: "Al salir del flag", cena: "Cena", mochila: "Mochila del partido" };
const TIPON = { gym: ["Gimnasio", "var(--red)"], flag: ["Flag", "#8a4b20"], descanso: ["Descanso", "var(--grn)"], partido: ["Partido", "#c79100"] };
function dayOf(date) { const w = weekOf(L.wstart(date)); return w.dias.filter(d => d.date === date)[0]; }

/* ================= vistas ================= */
const V = {};
V.inicio = () => {
  const hoy = L.today(), d = dayOf(hoy), now = L.hm(nowHM());
  const next = d.slots.filter(s => (s.k || s.info) && L.hm(String(s.hora).split("-")[0]) + 30 >= now)[0];
  const agua = (S.agua[hoy] && S.agua[hoy].vasos) || 0, obj = L.vasosObjetivo(d.tipo);
  const t = TIPON[d.tipo];
  let nx = "";
  if (next) {
    if (next.info) nx = `<p class="mut small" style="margin:6px 0 0">Ahora toca</p><div class="big">${esc(next.hora)} · ${esc(next.info)}</div>`;
    else if (next.libre) nx = `<p class="mut small" style="margin:6px 0 0">Ahora toca</p><div class="big">${esc(next.hora)} · ${esc(SLOTN[next.k])} libre</div>`;
    else nx = `<p class="mut small" style="margin:6px 0 0">Ahora toca · ${esc(SLOTN[next.k] || "")}</p><button class="btn ghost wide" style="justify-content:flex-start;margin-top:6px;text-align:left" data-a="slotRec" data-date="${hoy}" data-k="${next.k}"><b>${esc(next.hora)}</b>&nbsp; ${esc(L.RX[next.rid].n)}</button>`;
  } else nx = `<p class="mut small" style="margin:6px 0 0">Por hoy no queda nada en el menú. A descansar.</p>`;
  return `<div class="today"><div class="row" style="justify-content:space-between"><span class="cond" style="font-size:22px">${esc(cap(L.fmtLargo(hoy)))}</span><span class="pill" style="background:${t[1]}">${t[0]}</span></div>${nx}
    <button class="btn ghost sm" style="margin-top:10px" data-a="go" data-r="agua">Agua: ${agua} de ${obj} vasos</button></div>
  <div class="tiles">
    <button class="tile" style="background:var(--red)" data-a="go" data-r="entreno"><b>Entrenamiento</b><span>Calendario, gimnasio, flag, partidos y carrera</span><svg class="deco" viewBox="0 0 24 24">${IC.pesas("#fff").replace(/<\/?svg[^>]*>/g, "")}</svg></button>
    <button class="tile" style="background:var(--pur)" data-a="go" data-r="alimentacion"><b>Alimentación</b><span>Menú, compra, recetas y agua</span>${IC.plato()}</button>
    <button class="tile" style="background:var(--grn)" data-a="go" data-r="salud"><b>Salud</b><span>Sueño, regla, peso y cintura</span>${IC.corazon()}</button>
  </div>
  ${!enApp() ? `<div class="card"><b>Úsala como una app</b><p class="small" style="margin:4px 0 0">En Safari, toca el botón de compartir y elige "Añadir a pantalla de inicio". Hazlo antes de apuntar nada y ábrela siempre desde el icono: lo que apuntes aquí en Safari no pasa a la app del icono.</p></div>` : ""}
  <button class="btn ghost wide" data-a="go" data-r="datos">Mis datos y copia de seguridad</button>`;
};

const enApp = () => !!(window.navigator.standalone || (window.matchMedia && matchMedia("(display-mode: standalone)").matches));
/* ---------- ENTRENAMIENTO ---------- */
function iconosDia(date) {
  return entList().filter(e => e.fecha === date).sort(L.ordenE).map(e => e.tipo === "gym" ? IC.pesas() : e.tipo === "flag" ? IC.balon() : e.tipo === "partido" ? IC.trofeo(date > L.today() ? "#a3a3ad" : "#d4a000") : e.tipo === "carrera" ? IC.run() : IC.falta()).join("");
}
function calendario(mes, k, cell, sel) {
  const first = mes + "-01", ini = L.wstart(first), d1 = L.pd(first); const fin = new Date(d1.getFullYear(), d1.getMonth() + 1, 0); const last = L.ds(fin);
  let h = `<div class="calh"><button data-a="calMov" data-k="${k}" data-v="-1" aria-label="Mes anterior">‹</button><h3 class="cond" style="font-size:24px">${cap(L.MESES[d1.getMonth()])} ${d1.getFullYear()}</h3><button data-a="calMov" data-k="${k}" data-v="1" aria-label="Mes siguiente">›</button></div><div class="cal">`;
  L.DCORTO.forEach(x => h += `<div class="dn">${x}</div>`);
  for (let d = ini; d <= last || L.wday(d) !== 0; d = L.add(d, 1)) {
    const cls = (d.slice(0, 7) !== mes ? " out" : "") + (d === L.today() ? " hoy" : "") + (d === sel ? " sel" : "");
    h += `<button class="${cls}" data-a="calDia" data-k="${k}" data-d="${d}" aria-label="${L.fmtLargo(d)}"><span>${L.pd(d).getDate()}</span><span class="ic">${cell(d)}</span></button>`;
  }
  return h + "</div>";
}
function etiquetaEnt(e) {
  if (e.tipo === "gym") { const n = (e.ej || []).reduce((a, x) => a + (x.series || []).length, 0); return ["Gimnasio · día " + esc(e.dia || ""), `${n} series${e.cansancio ? " · cansancio " + e.cansancio + "/5" : ""}`]; }
  if (e.tipo === "flag") return ["Flag", "Entreno de flag"];
  if (e.tipo === "partido") return [e.fecha > L.today() ? "Partido previsto" : "Partido", e.fecha > L.today() ? "El menú de ese día se adapta solo" : "Jugado"];
  if (e.tipo === "carrera") return ["Carrera", [e.min ? num(e.min) + " min" : "", e.km ? num(e.km) + " km" : "", L.ritmo(+e.min, +e.km)].filter(Boolean).join(" · ")];
  return ["He faltado", e.de === "flag" ? "Flag" : e.de === "partido" ? "Partido" : "Gimnasio"];
}
V.entreno = () => {
  const list = entList(), ws = L.wstart(L.today());
  const sem = list.filter(e => e.fecha >= ws && e.fecha <= L.add(ws, 6));
  const cnt = t => sem.filter(e => e.tipo === t).length;
  $("#subtitle").textContent = `Esta semana: ${cnt("gym")} gimnasio · ${cnt("flag")} flag · ${cnt("carrera")} carreras`;
  const dayE = list.filter(e => e.fecha === S.selE).sort(L.ordenE);
  const prox = list.filter(e => e.tipo === "partido" && e.fecha >= L.today()).sort((a, b) => a.fecha < b.fecha ? -1 : 1)[0];
  return `<div class="card">${calendario(S.calE, "E", iconosDia, S.selE)}
    <div class="legend"><span>${IC.pesas()}Gimnasio</span><span>${IC.balon()}Flag</span><span>${IC.run()}Carrera</span><span>${IC.trofeo("#d4a000")}Partido</span><span>${IC.falta()}He faltado</span></div></div>
  ${prox ? `<div class="card"><div class="row"><span style="width:30px">${IC.trofeo("#d4a000")}</span><div><b>Próximo partido: ${esc(L.fmtLargo(prox.fecha))} a las ${esc(prox.hora || "")}</b><div class="mut small">El menú de ese día ya está preparado para el partido.</div></div></div></div>` : ""}
  <div class="card"><h3>${esc(cap(L.fmtLargo(S.selE)))}</h3>
    ${dayE.length ? dayE.map(e => { const [a, b] = etiquetaEnt(e); const ico = e.tipo === "gym" ? IC.pesas() : e.tipo === "flag" ? IC.balon() : e.tipo === "partido" ? IC.trofeo("#d4a000") : e.tipo === "carrera" ? IC.run() : IC.falta();
      return `<div class="item"><span class="ico">${ico}</span><div class="grow"><b>${a}</b>${e.hora ? " · " + esc(e.hora) : ""}<div class="mut small">${b}</div>${e.foto ? `<img data-foto="${esc(e.foto)}" alt="Foto de la sesión" style="width:84px;height:84px;object-fit:cover;border-radius:10px;margin-top:6px">` : ""}</div>
      <button class="btn ghost sm" data-a="editEnt" data-id="${esc(e._id)}">Abrir</button><button class="del" data-a="del" data-col="entrenos" data-id="${esc(e._id)}" aria-label="Borrar">Borrar</button></div>`; }).join("")
    : `<p class="mut">Nada apuntado este día. Toca + para añadir.</p>`}
  </div>`;
};

/* ---------- ALIMENTACIÓN ---------- */
V.alimentacion = () => `<div class="tiles">
  <button class="tile" style="background:var(--menu)" data-a="go" data-r="menu"><b>Menú semanal</b><span>Tres semanas con recetas y alternativas</span>${IC.cal()}</button>
  <button class="tile" style="background:var(--compra)" data-a="go" data-r="compra"><b>Lista de la compra</b><span>Ahorramás, con la alternativa de Mercadona</span>${IC.lista()}</button>
  <button class="tile" style="background:var(--recetas)" data-a="go" data-r="recetas"><b>Recetas</b><span>Buscador y raciones para más gente</span>${IC.libro()}</button>
  <button class="tile" style="background:var(--agua)" data-a="go" data-r="agua"><b>Agua</b><span>Marca los vasos que llevas hoy</span>${IC.vaso()}</button></div>`;

function chipsSemanas(sel, act) {
  return `<div class="chips">${weeks().map((w, i) => `<button class="chip${i === sel ? " on" : ""}" data-a="${act}" data-i="${i}">${i === 0 ? "Esta semana" : "Semana del " + L.pd(w).getDate() + " " + L.MESES[L.pd(w).getMonth()].slice(0, 3)}</button>`).join("")}</div>`;
}
V.menu = () => {
  const ws = weeks()[S.wk], w = weekOf(ws), hoy = L.today();
  $("#subtitle").textContent = "Pensado para que entrenes todos los días que te tocan. Si faltas, no pasa nada.";
  const dom = L.add(ws, -1);
  let h = chipsSemanas(S.wk, "wk");
  h += `<div class="batch"><h2>${dom < hoy ? "Lo cocinado el domingo " + L.pd(dom).getDate() : "Para cocinar el domingo " + L.pd(dom).getDate()}</h2><p style="margin:6px 0 0">${dom < hoy ? "Es lo que deja resueltas las comidas de esta semana:" : "Déjalo hecho en hora y media y tienes resueltas las comidas de entre semana:"}</p><ol>${w.batch.map(b => `<li><button class="lk" data-a="rec" data-id="${b.rid}">${esc(L.RX[b.rid].n)}</button>: ${b.n} ${b.n === 1 ? "ración" : "raciones"}</li>`).join("")}</ol>
    <p class="small" style="margin:10px 0 0;opacity:.92">Orden: primero lo que va al horno, mientras lo de la olla y al final la sartén. Lo del lunes y el martes, a la nevera; lo del jueves y el viernes, al congelador, y lo pasas a la nevera la noche antes. El miércoles toca algo rápido del día. Ya está en la lista de la compra de esta semana.</p></div>`;
  w.dias.forEach(d => {
    const t = TIPON[d.tipo]; let kcal = 0;
    d.slots.forEach(s => { if (s.rid && !s.libre && !s.opcional) kcal += L.macros(L.RX[s.rid]).kcal; });
    h += `<details class="day"${d.date === hoy || (S.wk > 0 && d.date === ws) ? " open" : ""}><summary><h3>${esc(cap(L.fmt(d.date)))}</h3><span class="pill" style="background:${t[1]}">${t[0]}</span><span class="mut tiny">${kcal ? "≈" + kcal + " kcal" : ""}</span></summary><div class="body">`;
    d.slots.forEach(s => {
      if (s.info) { h += `<div class="slot info tone-${s.tono}"><span class="h">${esc(s.hora)}</span><div><span class="nm">${esc(s.info)}</span>${s.tono === "batch" && S.wk < 2 ? ` · <button class="lk" style="border:0;background:none;color:var(--menu);font-weight:600;text-decoration:underline;padding:0" data-a="wk" data-i="${S.wk + 1}">ver qué cocinar</button>` : ""}</div></div>`; return; }
      if (s.libre) { h += `<div class="slot info"><span class="h">${esc(s.hora)}</span><div><span class="lab">${esc(SLOTN[s.k])}</span><div class="nm">Libre con cabeza</div></div></div><div class="libre">Antes, dos vasos de agua y algo de ensalada. Come lo que te apetezca hasta quedarte bien, sin repetir tres veces ni un postre gigante.${s.k === "comida" ? `<div style="margin-top:8px"><button class="btn ghost sm" data-a="rec" data-id="a-aperitivo">¿Hay aperitivo? Mira lo que suma ›</button></div>` : ""}</div>`; return; }
      const r = L.RX[s.rid], m = L.macros(r);
      h += `<button class="slot" data-a="slotRec" data-date="${d.date}" data-k="${s.k}"><span class="h">${esc(s.hora)}</span><div><span class="lab">${esc(SLOTN[s.k])}${s.opcional ? " · si tienes hambre" : ""}${s.cambiado ? " · cambiada" : ""}${r.conPan ? " · con pan" : r.sinPan ? " · sin pan" : ""}</span><div class="nm">${esc(r.n)}</div>${s.nota ? `<div class="mut tiny">${esc(s.nota)}</div>` : ""}</div><span class="k">${m.kcal} kcal<br>${m.P} g P</span></button>`;
    });
    if (d.tipo === "descanso") h += `<button class="btn ghost sm" style="margin-top:8px" data-a="flip" data-date="${d.date}">${d.flip ? "Volver a: comida libre y cena light" : "Hoy ceno fuera: la libre pasa a la cena"}</button>`;
    h += `</div></details>`;
  });
  return h;
};

function abrirReceta(id, ctx) {
  S.rec = { id, ctx: ctx || null, mult: 1 };
  openSheet(L.RX[id].n, "var(--recetas)", recetaHTML);
}
function aperitivoHTML() {
  const r = L.RX[S.rec.id];
  if (!S.rec.ap) S.rec.ap = r.apDef ? r.apDef.slice() : r.i.map(it => it[0]);
  const sel = S.rec.ap, kc = it => L.macros({ i: [[it[0], it[1]]] }).kcal;
  let tot = 0; r.ap.forEach(it => { if (sel.includes(it[0])) tot += kc(it); });
  const grupos = [];
  r.ap.forEach(it => { let g = grupos.filter(x => x.n === it[3])[0]; if (!g) { g = { n: it[3], its: [] }; grupos.push(g); } g.its.push(it); });
  let h = `<div class="rec-fig">${plato(r, 300)}</div>
    <div class="row mut small"><span>${esc(CAT_NOMBRE[r.cat] || "")}</span><span>· ${esc(r.apSub || "")}</span></div>
    <div class="mac" style="grid-template-columns:1fr"><div><b>${tot} kcal</b><span>en total con lo que has marcado</span></div></div>
    <p class="mut tiny" style="margin:0">Toca cada cosa para quitarla o ponerla: el total se suma solo.</p>`;
  grupos.forEach(g => {
    h += `<div class="card"><h3>${esc(g.n)}</h3>${g.its.map(it => { const on = sel.includes(it[0]); return `<button class="item" style="width:100%;background:none;border-left:0;border-right:0;border-bottom:0;text-align:left;color:inherit;font:inherit" data-a="apTog" data-v="${it[0]}" aria-pressed="${on}"><span style="font-size:22px;width:28px;flex:none;text-align:center">${on ? "☑" : "☐"}</span><div class="grow"><b>${esc(ING[it[0]][0])}</b><div class="mut small">${esc(it[2])}</div></div><b>${kc(it)} kcal</b></button>`; }).join("")}</div>`;
  });
  h += `<div class="card"><h3>${esc(r.pTit || "Con cabeza")}</h3><ol class="steps">${r.p.map(p => `<li><div><div>${esc(p[0])}</div></div></li>`).join("")}</ol>${r.nota ? `<p class="pista">${esc(r.nota)}</p>` : ""}</div>`;
  return h;
}
const SAL_BASE = 45, SAL_PAN = 100;
function salHoy() { const o = (S.sal || {})[L.today()]; return { c: Object.assign({}, (o && o.c) || {}) }; }
function salSp() { const d = dayOf(L.today()); return d ? d.slots.filter(s => s.sinPan).length : 0; }
function salKc(it) { return L.macros({ i: [[it[0], it[1]]] }).kcal; }
function salCuenta(r, o) { let u = 0; r.sal.forEach(it => { u += salKc(it) * (o.c[it[0]] || 0); }); return { usado: u, tope: SAL_BASE + SAL_PAN * salSp() }; }
function salGuardar(o) {
  const hoy = L.today(), lim = L.add(hoy, -60), m = {};
  Object.keys(S.sal || {}).forEach(d => { if (d >= lim && d !== hoy) m[d] = S.sal[d]; });
  m[hoy] = o; S.sal = m; guardar(); refreshSheet();
}
function panMarca(campo, on, msg) {
  const c = S.rec.ctx, m = S.menu[c.ws] || {}, key = c.date + "|" + c.k, f = Object.assign({}, m[campo] || {});
  if (on) f[key] = true; else delete f[key];
  const nuevo = { c: m.c || {}, flip: m.flip || {}, sp: m.sp || {}, cp: m.cp || {} }; nuevo[campo] = f;
  put("menu", c.ws, nuevo);
  const d = dayOf(c.date), s = d && d.slots.filter(x => x.k === c.k)[0];
  if (s && s.rid) S.rec.id = s.rid;
  refreshSheet(); toast(msg);
}
function salsasHTML() {
  const r = L.RX[S.rec.id], o = salHoy(), { usado, tope } = salCuenta(r, o), queda = tope - usado;
  const its = r.sal.slice().sort((a, b) => salKc(a) - salKc(b));
  const pct = Math.min(100, Math.round(usado / tope * 100));
  let h = `<div class="row mut small"><span>${esc(cap(L.fmt(L.today())))}</span><span>· la cuenta se pone a cero cada día</span></div>
    <div class="mac" style="grid-template-columns:1fr"><div><b>${usado} de ${tope} kcal</b><span>${queda > 0 ? "te quedan " + queda + " kcal de salsa hoy" : "hoy ya has llegado al máximo"}</span></div></div>
    <div style="height:8px;border-radius:4px;background:var(--line);overflow:hidden;margin:8px 0 4px"><div style="height:100%;width:${pct}%;background:${queda > 0 ? "var(--grn)" : "var(--regla)"}"></div></div>
    <div class="card"><h3>¿Te quitas el pan?</h3><p class="mut small" style="margin:0">${salSp() ? `Hoy has quitado el pan de ${salSp() === 1 ? "una comida" : salSp() + " comidas"}: tienes ${SAL_PAN * salSp()} kcal más de salsa.` : "Si quieres más salsa, o ranchera, mayonesa o alioli, quita el pan de la comida o de la cena: ábrela en el menú y pulsa «Hoy sin pan». Cada una te da 100 kcal más."}</p></div>
    <div class="card"><h3>De menos a más calorías</h3>`;
  h += its.map(it => {
    const k = salKc(it), n = o.c[it[0]] || 0, puede = k <= queda;
    const mxB = Math.floor(SAL_BASE / k), mxP = Math.floor((SAL_BASE + SAL_PAN) / k), gr = Math.round(ING[it[0]][5] * it[1] / 10) / 10;
    return `<div class="item" style="align-items:center${!puede && !n ? ";opacity:.45" : ""}"><div class="grow"><b>${esc(ING[it[0]][0])}</b><div class="mut small">${esc(it[2])} · ${k} kcal · ${String(gr).replace(".", ",")} g de grasa</div><div class="mut tiny">Máximo al día: ${mxB ? mxB + (mxB === 1 ? " cucharada" : " cucharadas") : "solo quitando el pan"}${mxP > mxB ? " · sin pan en una comida: " + mxP : ""}</div></div>
      <div style="flex:none;display:flex;gap:6px;align-items:center">${n ? `<button class="btn ghost sm" data-a="salMenos" data-v="${it[0]}" aria-label="Quitar una cucharada">−</button><b style="min-width:16px;text-align:center">${n}</b>` : ""}<button class="btn sm${puede ? "" : " ghost"}" data-a="salMas" data-v="${it[0]}"${puede ? "" : " disabled"} aria-label="Añadir una cucharada">+</button></div></div>`;
  }).join("");
  h += `</div><div class="card"><h3>${esc(r.pTit || "Cómo funciona")}</h3><ol class="steps">${r.p.map(p => `<li><div><div>${esc(p[0])}</div></div></li>`).join("")}</ol>${r.nota ? `<p class="pista">${esc(r.nota)}</p>` : ""}</div>`;
  return h;
}
function panBoton(r, ctx) {
  if (!ctx || !ctx.date || ctx.preview || (ctx.k !== "comida" && ctx.k !== "cena")) return "";
  let b = "";
  if (r.panPuesto) b = `<button class="btn sm" data-a="panQuitar">✓ Con pan · quitarlo</button>`;
  else if (r.conPan) b = `<button class="btn ghost sm" data-a="panOff">Hoy sin pan · +100 kcal para salsa</button>`;
  else if (r.sinPan) b = `<button class="btn sm" data-a="panOn">✓ Hoy sin pan · volver a ponerlo</button>`;
  else if (L.conPanVar(r.base || r.id)) b = `<button class="btn ghost sm" data-a="panPoner">Ponerle pan · ajusta las cantidades</button>`;
  return b ? `<div class="row" style="margin:12px 0 0">${b}</div>` : "";
}
/* Fuego en números de la vitro de inducción (1-9) */
const VITRO = { "hervir": "vitro 9 (hasta que hierva)", "fuego fuerte": "vitro 7-8", "fuego medio-fuerte": "vitro 6-7", "fuego medio": "vitro 5-6", "fuego medio-bajo": "vitro 4", "fuego bajo": "vitro 3", "micro": "micro, potencia máxima" };
function vitroTxt(f) { const m = /^hervir y (\d)$/.exec(f); return m ? `vitro 9 hasta que hierva → ${m[1]}` : VITRO[f] || f; }
const CRUDO = ["pollo", "pechuga", "filete", "lomo", "solomillo", "ternera", "picada", "contramuslo", "ternguiso", "salchi", "pasta", "arroz", "patata", "nnoquis", "boniato"];
function antesHTML(r, mult) {
  const li = [], horno = r.p.map(p => /horno (\d+)/.exec(p[1] || "")).find(Boolean);
  if (horno) li.push(`Enciende el horno a ${horno[1]} °C, con calor arriba y abajo, unos 10 minutos antes de meter nada, y pon la rejilla en el centro. Si usas el modo con ventilador, pon 20 grados menos.`);
  if (r.p.some(p => /fuego|hervir|vitro/.test(p[1] || "") && p[1] !== "sin fuego")) li.push("Los números del fuego son los de tu vitro de inducción, del 1 al 9. Usa sartenes y ollas que valgan para inducción (si se les pega un imán en la base, valen). Calienta muy rápido: en 1 minuto la sartén ya está caliente, así que ten todo cortado antes de empezar y no la dejes vacía al 9.");
  if (r.i.some(it => CRUDO.includes(it[0]))) li.push("Pesa la carne, la pasta, el arroz y la patata en crudo, antes de cocinarlos.");
  if (mult > 1) li.push(`Estás viendo ${mult} raciones: los gramos de la lista ya están multiplicados, pero los que salen en los pasos son de 1 ración.`);
  if (r.batch) li.push("Si lo dejas hecho el domingo: cada ración en su táper, la del primer día a la nevera y la otra al congelador (pásala a la nevera la noche antes de comerla).");
  return li.length ? `<div class="card"><h3>Antes de empezar</h3><ul style="margin:0;padding-left:20px">${li.map(x => `<li style="margin:4px 0">${esc(x)}</li>`).join("")}</ul></div>` : "";
}
function tecHTML(r) {
  const ks = (r.tec || []).filter(k => TEC[k]); if (!ks.length) return "";
  return `<div class="card"><h3>Cómo se hace</h3><p class="mut small" style="margin:0 0 6px">Toca para ver la explicación.</p>${ks.map(k => `<details style="border-top:1px solid var(--soft);padding:2px 0"><summary style="font-weight:600;cursor:pointer;min-height:40px;display:flex;align-items:center">${esc(TEC[k][0])}</summary><p style="margin:0 0 10px">${esc(TEC[k][1])}</p></details>`).join("")}</div>`;
}
function espTxt(r) {
  const n = L.especias(r).map(e => e[2]);
  if (!n.length) return "Sal y especias";
  return cap(n.length === 1 ? n[0] : n.slice(0, -1).join(", ") + " y " + n[n.length - 1]);
}
function recetaHTML() {
  if (L.RX[S.rec.id].sal) return salsasHTML();
  if (L.RX[S.rec.id].ap) return aperitivoHTML();
  const { id, ctx, mult } = S.rec, r = L.RX[id], m = L.macros(r);
  const bid = r.base || id, fav = S.prefs.fav.includes(bid), no = S.prefs.no.includes(bid);
  const fz = f => { const n = /^vitro (\d)/.exec(f || ""), c = n ? (+n[1] >= 7 ? "fuerte" : +n[1] >= 5 ? "medio" : "bajo") : /fuerte|hervir/.test(f) ? "fuerte" : /medio/.test(f) ? "medio" : /bajo/.test(f) ? "bajo" : /horno/.test(f) ? "horno" : /micro/.test(f) ? "micro" : ""; return f && f !== "sin fuego" ? `<span class="fuego ${c}">${esc(vitroTxt(f))}</span>` : ""; };
  const qt = (k, q) => k === "limon" ? (q < 0.25 ? "unas gotas" : ({ 0.25: "un cuarto", 0.5: "medio", 0.75: "tres cuartos" })[q] || L.nfmt(q)) : L.qtyTxt(k, q);
  let h = `<div class="rec-fig">${plato(r, 300)}</div>
    <div class="row mut small"><span>${esc(CAT_NOMBRE[r.cat] || "")}</span>${r.t ? `<span>· ${r.t} min</span>` : ""}${r.batch ? "<span>· se puede dejar hecho el domingo</span>" : ""}</div>
    <div class="mac"><div><b>${m.kcal}</b><span>kcal</span></div><div><b>${m.P} g</b><span>proteína</span></div><div><b>${m.H} g</b><span>hidratos</span></div><div><b>${m.G} g</b><span>grasa</span></div></div>
    <p class="mut tiny" style="margin:0">Por ración, aproximado.</p>
    ${panBoton(r, ctx)}<div class="row" style="margin:12px 0"><button class="btn ${fav ? "" : "ghost"} sm" data-a="fav" data-id="${bid}">${fav ? "♥ Me encanta" : "♡ Me encanta"}</button><button class="btn ${no ? "" : "ghost"} sm" data-a="nogusta" data-id="${bid}">${no ? "No me gusta (no saldrá)" : "No me gusta"}</button></div>
    <div class="card"><div class="row" style="justify-content:space-between"><h3>Ingredientes</h3></div>
    <div class="chips" aria-label="Raciones">${[1, 2, 3, 4, 6].map(n => `<button class="chip${n === mult ? " on" : ""}" data-a="mult" data-v="${n}">${n} ${n === 1 ? "ración" : "raciones"}</button>`).join("")}</div>
    <ul class="ing">${r.i.map(it => `<li><span>${esc(ING[it[0]][0])}</span><b>${esc(qt(it[0], it[1] * mult))}</b></li>`).join("")}<li><span class="mut" style="flex:1;min-width:0">${esc(espTxt(r))}</span><b class="mut" style="flex:none;margin-left:10px">al gusto</b></li></ul><button class="btn ghost sm" style="margin-top:6px" data-a="rec" data-id="a-salsas">¿Le echas salsa? Apúntala ›</button></div>
    ${antesHTML(r, mult)}<div class="card"><h3>Paso a paso</h3><ol class="steps">${r.p.map(p => `<li><div>${fz(p[1])}${p[2] ? `<span class="mut tiny">${num(p[2])} min</span>` : ""}<div>${esc(p[0])}</div></div></li>`).join("")}</ol>${r.nota ? `<p class="pista">${esc(r.nota)}</p>` : ""}</div>${tecHTML(r)}`;
  if (ctx) {
    h += `<div class="card"><h3>¿Hoy no te apetece?</h3>${ctx.preview ? `<button class="btn wide" style="margin:4px 0 12px" data-a="swap" data-id="${esc(r.base || id)}">Cambiar por esta</button><p class="mut small" style="margin:0 0 6px">O por una de estas:</p>` : `<p class="mut small" style="margin:0 0 6px">Cámbiala por una de estas para ese día:</p>`}${(ctx.alts || []).map(a => { const ra = L.RX[a], ma = L.macros(ra); return `<div class="item"><div class="grow"><b>${esc(ra.n)}</b><div class="mut small">${ma.kcal} kcal · ${ma.P} g proteína</div></div><button class="btn ghost sm" data-a="verAlt" data-id="${a}">Ver</button><button class="btn sm" data-a="swap" data-id="${a}">Cambiar</button></div>`; }).join("")}
      <button class="btn ghost wide" style="margin-top:10px" data-a="otraRec">${S.rec.todas ? "Ocultar las demás recetas" : "Elegir cualquier otra receta"}</button>
      ${S.rec.todas ? `<p class="mut small" style="margin:10px 0 6px">Por ejemplo, si tu padre ha hecho otra cosa. Busca por nombre o ingrediente, o mira por tipo.</p>
      <input type="search" id="swQ" placeholder="Busca: paella, lentejas, pollo…" value="${esc(S.rec.q || "")}" aria-label="Buscar receta para cambiar">
      <div class="chips" style="margin-top:10px">${Object.keys(CAT_NOMBRE).filter(c => c !== "fav" && c !== "aperitivo" && c !== "salsas").sort((x, y) => (y === swCat()) - (x === swCat())).map(c => `<button class="chip${swCat() === c ? " on" : ""}" data-a="swCat" data-v="${c}">${esc(CAT_NOMBRE[c])}</button>`).join("")}</div>
      <div id="swList">${listaSwap()}</div>` : ""}
      ${ctx.cambiado ? `<button class="btn ghost wide" style="margin-top:10px" data-a="unswap">Volver a la receta del menú</button>` : ""}</div>`;
  }
  return h;
}

function swCat() { const r = L.RX[S.rec.id]; return S.rec.swCat || (r && r.cat) || "comida"; }
function listaSwap() {
  const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const q = norm((S.rec.q || "").trim()), cur = L.RX[S.rec.id], curB = cur ? (cur.base || cur.id) : "", orig = S.rec.ctx && S.rec.ctx.orig ? (L.RX[S.rec.ctx.orig].base || S.rec.ctx.orig) : "";
  const rs = RECETAS.filter(r => r.cat !== "aperitivo" && r.cat !== "salsas" && r.id !== curB && r.id !== orig && (q ? (norm(r.n).includes(q) || r.i.some(it => norm(ING[it[0]][0]).includes(q))) : r.cat === swCat()));
  if (!rs.length) return `<p class="mut">No hay ninguna receta con eso. Prueba con otra palabra.</p>`;
  return rs.map(r => { const m = L.macros(r); return `<div class="item"><div class="grow"><b>${esc(r.n)}</b><div class="mut small">${q ? esc(CAT_NOMBRE[r.cat] || "") + " · " : ""}${m.kcal} kcal · ${m.P} g proteína</div></div><button class="btn ghost sm" data-a="verAlt" data-id="${r.id}">Ver</button><button class="btn sm" data-a="swap" data-id="${r.id}">Cambiar</button></div>`; }).join("");
}
V.recetas = () => {
  const cats = Object.keys(CAT_NOMBRE);
  return `<input type="search" id="recQ" placeholder="Busca un plato o un ingrediente" value="${esc(S.recQ)}" aria-label="Buscar receta">
  <div class="chips" style="margin-top:10px"><button class="chip${!S.recCat ? " on" : ""}" data-a="recCat" data-v="">Todas</button>${cats.map(c => `<button class="chip${S.recCat === c ? " on" : ""}" data-a="recCat" data-v="${c}">${esc(CAT_NOMBRE[c])}</button>`).join("")}<button class="chip${S.recCat === "fav" ? " on" : ""}" data-a="recCat" data-v="fav">♥ Favoritas</button></div>
  <div id="recList">${listaRecetas()}</div>`;
};
function listaRecetas() {
  const q = S.recQ.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const rs = RECETAS.filter(r => (!S.recCat || (S.recCat === "fav" ? S.prefs.fav.includes(r.id) : r.cat === S.recCat)) &&
    (!q || norm(r.n).includes(q) || r.i.some(it => norm(ING[it[0]][0]).includes(q))));
  if (!rs.length) return `<p class="mut">No hay ninguna receta con eso. Prueba con otra palabra.</p>`;
  return rs.map(r => { const m = L.macros(r); return `<button class="item" style="width:100%;background:none;border-left:0;border-right:0;border-bottom:0;text-align:left" data-a="rec" data-id="${r.id}"><span style="width:64px;flex:none">${plato(r, 64)}</span><div class="grow"><b>${esc(r.n)}</b>${S.prefs.fav.includes(r.id) ? " ♥" : ""}<div class="mut small">${esc(CAT_NOMBRE[r.cat])} · ${m.kcal} kcal · ${m.P} g proteína${r.t ? " · " + r.t + " min" : ""}</div>${S.prefs.no.includes(r.id) ? `<div class="tiny" style="color:var(--regla)">No te gusta: no sale en el menú</div>` : ""}</div></button>`; }).join("");
}

V.compra = () => {
  const ws = weeks()[S.cw], w = weekOf(ws), items = L.compra(w), doc = S.compra[ws] || {};
  const tengo = {}, falta = {}; (doc.tengo || []).forEach(k => tengo[k] = 1); (doc.falta || []).forEach(k => falta[k] = 1);
  const txt = L.whatsapp(items, tengo, falta, ws);
  $("#subtitle").textContent = "Las cantidades son solo para ti.";
  let h = chipsSemanas(S.cw, "cw");
  h += `<div class="card"><p style="margin:0">${L.add(ws, -1) < L.today() ? "Esta semana ya ha empezado: compra lo que te falte." : `Compra antes del <b>domingo ${L.pd(L.add(ws, -1)).getDate()}</b>, que es cuando cocinas para la semana.`} Marca lo que ya tienes en casa y no saldrá en el WhatsApp. Al final tienes qué congelar al volver, cómo cortarlo y dónde guardar cada cosa.</p>
    <div class="row" style="margin-top:12px"><a class="btn" style="background:#1fa855" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">Enviar por WhatsApp</a><button class="btn ghost" data-a="copiar">Copiar lista</button></div>
    <textarea id="copyBox" readonly hidden style="margin-top:10px">${esc(txt)}</textarea></div>`;
  CATS_COMPRA.forEach(([c, nombre]) => {
    const its = items.filter(i => i.cat === c); if (!its.length) return;
    h += `<div class="card"><h3>${esc(nombre)}</h3>${c === "despensa" ? `<p class="mut small" style="margin:0 0 4px">Doy por hecho que lo tienes. Desmárcalo si se te ha acabado.</p>` : c === "especias" ? `<p class="mut small" style="margin:0 0 4px">Las que usan las recetas de esta semana. Doy por hecho que las tienes: desmarca las que se te hayan acabado y saldrán en el WhatsApp.</p>` : ""}`;
    its.forEach(i => {
      const have = L.enCasa(c) ? !falta[i.key] : !!tengo[i.key];
      h += `<label class="buy${have ? " done" : ""}"><input type="checkbox" data-ck="${i.key}" data-desp="${L.enCasa(c) ? 1 : 0}"${have ? " checked" : ""} aria-label="Ya tengo ${esc(i.nombre)}"><div><div class="row" style="justify-content:space-between;gap:6px"><span class="p1">${esc(i.aho)}</span><span class="q">${esc(i.txt)}</span></div>${i.para && i.cat !== "despensa" ? `<div class="tiny" style="margin-top:2px">Para: ${esc(i.para)}</div>` : ""}<div class="mut tiny">Mercadona: ${esc(i.mer)}</div></div></label>`;
    });
    h += `</div>`;
  });
  return h + guardarHTML(w, items);
};

/* Al volver de la compra: qué congelar, en qué cantidades y cómo cortarlo */
const EMBUTIDOS = ["jamon", "taquitos", "pavo", "york", "lomoemb", "mortadela", "chorizo", "fuet", "quesol", "burgos", "mozza", "burrata"];
function guardarHTML(w, items) {
  const dia = S.prefs.compraDia || "vie", g = L.alGuardar(w, dia), dn = x => L.DIAS[L.wday(x)];
  const cm = x => Math.round(x / 4);
  const yJunta = a => a.length > 1 ? a.slice(0, -1).join(", ") + " y " + a[a.length - 1] : a.join("");
  const trozos = o => yJunta(Object.keys(o).map(Number).sort((a, b) => b - a).map((x, i) => `${o[x]} ${o[x] === 1 ? "trozo" : "trozos"} de ${x} g${i === 0 ? ` (unos ${cm(x)} cm de barra)` : ` (${cm(x)} cm)`}`));
  const fin = b => b.bocata ? `bocata del ${dn(b.bocata)} (lo preparas el ${dn(b.dia)} por la noche)` : `para el ${dn(b.dia)}`;
  const saca = b => b.bocata ? `pásala a la nevera el ${dn(b.dia)} por la mañana` : `pásala a la nevera el ${dn(b.antes)} por la noche`;
  const linea = (b, cong) => `<li style="margin:4px 0"><b>${L.nfmt(b.g)} g</b> ${esc(b.corte)} · ${esc(b.receta)}${b.raciones > 1 ? ` (${b.raciones} raciones)` : ""} · <span class="mut">${fin(b)}${cong ? `: ${saca(b)}` : ""}</span></li>`;
  const sum = l => l.reduce((t, b) => t + b.g, 0);
  const prods = {};
  g.nevera.forEach(b => (prods[b.nombre] = prods[b.nombre] || { n: [], c: [] }).n.push(b));
  g.congelar.forEach(b => (prods[b.nombre] = prods[b.nombre] || { n: [], c: [] }).c.push(b));
  let h = `<div class="card"><h3>Al volver de la compra</h3>
    <p style="margin:0 0 6px"><b>¿Qué día haces la compra?</b></p>
    <div class="chips">${[["vie", "viernes"], ["sab", "sábado"], ["dom", "domingo"]].map(([v, n]) => `<button class="chip${v === dia ? " on" : ""}" data-a="diaCompra" data-v="${v}">${n}</button>`).join("")}</div>
    <p class="mut small" style="margin:6px 0 0">Márcalo una vez y se queda guardado. Sirve para contar cuántos días tiene que aguantar cada cosa en la nevera hasta que la cocinas: cuanto antes compres, más hay que congelar.</p>`;
  const nombres = Object.keys(prods).sort((x, y) => x.localeCompare(y, "es"));
  if (nombres.length) {
    h += `<h4 style="margin:16px 0 4px">La carne: cuánto a la nevera y cuánto al congelador</h4>
    <p class="small" style="margin:0">La carne cruda aguanta poco en la nevera: el pollo, la carne picada y las salchichas, 2 días desde que la compras; el resto, 3. Por eso, de cada paquete dejas en la nevera solo lo que vas a cocinar en esos días, y el resto lo congelas ya repartido: una bolsa por comida, para sacar la noche antes solo la que toca.</p>`;
    nombres.forEach(nm => {
      const p = prods[nm], tn = sum(p.n), tc = sum(p.c);
      h += `<div style="border-top:1px solid var(--line);margin-top:12px;padding-top:10px"><p style="margin:0"><b>${esc(nm)}</b>: compras ${L.nfmt(tn + tc)} g</p>
        <p style="margin:6px 0 0"><b>A la nevera: ${tn ? L.nfmt(tn) + " g" : "nada"}</b>${tn ? "" : " (todo es para más adelante)"}</p>${tn ? `<ul style="margin:0;padding-left:20px">${p.n.map(b => linea(b, false)).join("")}</ul>` : ""}
        <p style="margin:6px 0 0"><b>Al congelador: ${tc ? `${L.nfmt(tc)} g, en ${p.c.length} ${p.c.length === 1 ? "bolsa" : "bolsas"}` : "nada"}</b>${tc ? "" : " (todo lo cocinas en los próximos días)"}</p>${tc ? `<ul style="margin:0;padding-left:20px">${p.c.map(b => linea(b, true)).join("")}</ul>` : ""}</div>`;
    });
    h += `<p class="small" style="margin:12px 0 0">Si el paquete trae más de lo que pone aquí, lo que sobre, al congelador en bolsas de una ración (unos 150 g): te sirve para otra semana. Cada bolsa, cerrada, con qué es y el día escritos con rotulador, sin aire y plana, que así se descongela en una noche. Descongela siempre en la nevera, nunca fuera.</p>`;
  }
  const pf = Object.keys(g.panFuera).length, pc = Object.keys(g.panCong).length;
  if (pf || pc) h += `<h4 style="margin:14px 0 4px">El pan</h4><p class="small" style="margin:0">${pc ? `Córtalo en trozos y congélalos en una bolsa: ${trozos(g.panCong)}. Sácalo la noche antes o tuéstalo congelado. ` : ""}${pf ? `Deja fuera, para el día de la compra y el siguiente: ${trozos(g.panFuera)}.` : ""}</p>`;
  const fv = items.filter(i => GUARDAR[i.key]);
  if (fv.length) h += `<h4 style="margin:14px 0 4px">Fruta y verdura: dónde se guarda</h4><ul style="margin:0;padding-left:20px">${fv.map(i => `<li style="margin:4px 0"><b>${esc(i.nombre)}</b>: ${esc(GUARDAR[i.key])}</li>`).join("")}</ul>`;
  const otros = [];
  if (items.some(i => EMBUTIDOS.includes(i.key))) otros.push("Embutidos y quesos envasados: a la nevera. Cerrados aguantan hasta la fecha del paquete; una vez abiertos, el pavo, el jamón cocido, el queso fresco y la mozzarella duran 3-4 días, así que abre un paquete cada vez. El fuet y el chorizo, envueltos en film, aguantan semanas.");
  if (items.some(i => i.cat === "congelado")) otros.push("Los congelados (guisantes, espinacas, frutos rojos), directos al congelador nada más llegar.");
  if (otros.length) h += `<h4 style="margin:14px 0 4px">Lo demás</h4><ul style="margin:0;padding-left:20px">${otros.map(x => `<li style="margin:4px 0">${esc(x)}</li>`).join("")}</ul>`;
  return h + `</div>`;
}

V.agua = () => {
  const hoy = L.today(), d = dayOf(hoy), obj = L.vasosObjetivo(d.tipo), v = (S.agua[hoy] && S.agua[hoy].vasos) || 0;
  const n = Math.max(obj, v + (v >= obj ? 1 : 0));
  let g = ""; for (let i = 0; i < n; i++) { const on = i < v; g += `<button class="glass" data-a="vaso" data-i="${i}" aria-label="Vaso ${i + 1}${on ? ", bebido" : ""}"><svg viewBox="0 0 40 60"><path d="M6 4h28l-4 52H10z" fill="${on ? "var(--agua)" : "none"}" stroke="var(--agua)" stroke-width="2.5" opacity="${i >= obj ? .55 : 1}"/>${on ? `<path d="M10 14h20" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>` : ""}</svg></button>`; }
  let hist = ""; for (let i = 6; i >= 1; i--) { const dd = L.add(hoy, -i), vv = (S.agua[dd] && S.agua[dd].vasos) || 0, oo = L.vasosObjetivo(dayOf(dd).tipo); hist += `<div class="bar"><span>${esc(cap(L.fmt(dd)))}</span><span style="background:var(--soft);border-radius:7px"><i style="width:${Math.min(100, vv / oo * 100)}%"></i></span><span>${vv}/${oo}</span></div>`; }
  return `<div class="card"><h2>${v} de ${obj} vasos</h2><p class="mut" style="margin:0">Unos ${num(v * 0.25)} L de ${num(obj * 0.25)} L. ${d.tipo === "gym" || d.tipo === "flag" ? "Hoy entrenas: 2 vasos más." : d.tipo === "partido" ? "Hoy hay partido: 3 vasos más, aparte de la isotónica." : ""}</p>
    <div class="glasses">${g}</div><div class="row"><button class="btn ghost" data-a="vasoMas" data-v="-1">− Quitar uno</button><button class="btn" data-a="vasoMas" data-v="1">+ Un vaso</button></div></div>
  <div class="card"><h3>Últimos días</h3><div class="bars">${hist}</div></div>
  <div class="card"><h3>Tus recordatorios del móvil</h3><p class="mut small" style="margin:0 0 6px">Con una botella de 1 litro que llenas dos veces:</p>
    ${[["7:30", "Un vaso con el desayuno"], ["10:30", "Medio litro con el bocata"], ["12:30", "Termina la botella antes de salir de prácticas"], ["14:00", "Dos vasos antes de comer y vuelve a llenar"], ["16:30", "Medio litro"], ["17:30", "Bebe antes del entreno y métela en la mochila"], ["21:00", "Dos vasos con la cena o al salir del flag"]].map(x => `<div class="item"><b class="cond" style="font-size:20px;width:56px">${x[0]}</b><span class="grow">${x[1]}</span></div>`).join("")}
    <p class="mut small">Fines de semana: 11:00, 14:00, 18:00 y 21:00. Con frío tienes menos sed: bebe por horario.</p></div>`;
};

/* ---------- SALUD ---------- */
V.salud = () => {
  const sues = Object.values(S.sue).sort((a, b) => a.fecha < b.fecha ? 1 : -1), R = L.regla(S.reg), meds = Object.values(S.med).sort((a, b) => a.fecha < b.fecha ? 1 : -1);
  return `<div class="tiles">
  <button class="tile" style="background:var(--navy)" data-a="go" data-r="sueno"><b>Sueño</b><span>${sues[0] ? "Última noche: " + num(sues[0].horas) + " h" : "Apunta cuándo te acuestas y te levantas"}</span>${IC.luna()}</button>
  <button class="tile" style="background:var(--regla)" data-a="go" data-r="regla"><b>Regla</b><span>${R.activa ? "Ahora tienes la regla" : R.next ? "Próxima hacia el " + L.pd(R.next.start).getDate() + " " + L.MESES[L.pd(R.next.start).getMonth()].slice(0, 3) : "Apunta tu última regla"}</span><svg class="deco" viewBox="0 0 24 24"><path d="M12 2.5C9 7.5 5.2 10.8 5.2 15.2a6.8 6.8 0 0 0 13.6 0c0-4.4-3.8-7.7-6.8-12.7z" fill="#fff"/></svg></button>
  <button class="tile" style="background:var(--grn)" data-a="go" data-r="medidas"><b>Peso y cintura</b><span>${meds[0] ? "Último: " + num(meds[0].peso) + " kg · " + num(meds[0].cintura) + " cm" : "Registro semanal con gráfica"}</span>${IC.bascula()}</button></div>`;
};

function cargaSue(fecha) {
  const e = S.sue[fecha];
  return e ? { fecha, a: e.acostarse || "23:30", l: e.levantarse || "07:00", d: e.despertar || "normal", si: e.siesta ? "si" : "no", sMin: e.siesta || 30, sHora: e.siestaHora || "15:30", existe: true }
    : { fecha, a: "23:30", l: L.wday(fecha) >= 5 ? "09:30" : "07:00", d: "normal", si: "no", sMin: 30, sHora: "15:30" };
}
V.sueno = () => {
  if (!S.fS || !S.fS.tocado) S.fS = cargaSue(S.fS ? S.fS.fecha : L.today());
  const F = S.fS;
  const list = Object.values(S.sue).sort((a, b) => a.fecha < b.fecha ? 1 : -1);
  const last7 = list.filter(x => L.diff(x.fecha, L.today()) < 7), media = last7.length ? last7.reduce((a, x) => a + (+x.horas || 0), 0) / last7.length : 0;
  const siestas = last7.filter(x => +x.siesta > 0), mSiesta = siestas.length ? Math.round(siestas.reduce((a, x) => a + (+x.siesta), 0) / siestas.length) : 0;
  const col = { descansada: "#43a047", normal: "#8da2d6", cansada: "#e53935" };
  return `<div class="card"><h3>Apuntar una noche</h3>
    <label class="f" for="sF">Día que te levantas</label><input type="date" id="sF" data-fs="fecha" value="${F.fecha}">
    <div class="grid2"><div><label class="f" for="sA">Me acosté a las</label><input type="time" id="sA" data-fs="a" value="${hh(F.a)}"></div><div><label class="f" for="sL">Me levanté a las</label><input type="time" id="sL" data-fs="l" value="${hh(F.l)}"></div></div>
    <label class="f">¿Cómo te has despertado?</label><div class="seg">${["descansada", "normal", "cansada"].map(x => `<button class="${F.d === x ? "on" : ""}" data-a="fsD" data-v="${x}">${cap(x)}</button>`).join("")}</div>
    <p class="mut small" id="sH">${num(L.horasSueno(F.a, F.l))} horas</p>
    <label class="f">¿Siesta ese día?</label><div class="seg">${[["no", "No"], ["si", "Sí"]].map(x => `<button class="${F.si === x[0] ? "on" : ""}" data-a="fsSi" data-v="${x[0]}">${x[1]}</button>`).join("")}</div>
    ${F.si === "si" ? `<div class="grid2"><div><label class="f" for="sM">Minutos</label><input type="number" inputmode="numeric" id="sM" data-fs="sMin" value="${esc(F.sMin)}"></div><div><label class="f" for="sS">A las</label><input type="time" id="sS" data-fs="sHora" value="${hh(F.sHora)}"></div></div><p class="pista" id="sP">${esc(pistaSiesta(F))}</p>` : ""}
    <button class="btn wide" style="margin-top:14px" data-a="sSave">${F.existe ? "Guardar cambios" : "Guardar"}</button></div>
  <div class="card"><h3>Últimas noches</h3>${last7.length ? `<p style="margin:0 0 8px">Media de esta semana: <b>${num(media)} h</b> por la noche${siestas.length ? ` y <b>${siestas.length} ${siestas.length === 1 ? "siesta" : "siestas"}</b> de unos ${mSiesta} min` : ""}.${media && media < 7 ? " Intenta llegar a 7-8 horas por la noche." : ""}</p>` : ""}
    ${list.length ? `<div class="bars">${list.slice(0, 14).map(x => `<div class="bar"><span>${esc(cap(L.fmt(x.fecha)))}</span><span style="background:var(--soft);border-radius:7px"><i style="width:${Math.min(100, (+x.horas || 0) / 10 * 100)}%;background:${col[x.despertar] || "var(--acc)"}"></i></span><span>${num(+x.horas || 0)} h</span></div>`).join("")}</div>
    <div class="legend"><span><i style="width:12px;height:12px;border-radius:3px;background:#43a047;display:inline-block"></i>Descansada</span><span><i style="width:12px;height:12px;border-radius:3px;background:#8da2d6;display:inline-block"></i>Normal</span><span><i style="width:12px;height:12px;border-radius:3px;background:#e53935;display:inline-block"></i>Cansada</span></div>
    <div style="margin-top:10px">${list.slice(0, 14).map(x => `<div class="item"><div class="grow"><b>${esc(cap(L.fmt(x.fecha)))}</b> · ${esc(x.acostarse)} → ${esc(x.levantarse)}<div class="mut small">${num(+x.horas || 0)} h · ${esc(x.despertar)}${+x.siesta > 0 ? ` · siesta de ${esc(x.siesta)} min${x.siestaHora ? " a las " + esc(x.siestaHora) : ""}` : ""}</div></div><button class="btn ghost sm" data-a="sEdit" data-id="${esc(x._id)}">Editar</button><button class="del" data-a="del" data-col="sueno" data-id="${esc(x._id)}">Borrar</button></div>`).join("")}</div>`
    : `<p class="mut">Todavía no has apuntado ninguna noche.</p>`}</div>
  <div class="card"><h3>Siestas</h3><p class="small" style="margin:0">Cuentan como descanso y te ayudan a recuperar, sobre todo si una noche duermes poco. Lo ideal: entre 20 y 90 minutos y entre las 13:00 y las 16:00. Si al despertar vas lenta, deja al menos media hora antes de entrenar. Si duermes siesta casi todos los días porque estás muy cansada, puede que estés durmiendo o comiendo poco.</p></div>`;
};
function pistaSiesta(F) {
  const m = +F.sMin || 0, h = L.hm(F.sHora || "15:30");
  if (h >= L.hm("16:30")) return "Tarde para una siesta: puede costarte dormir a las 23:30. Mejor antes de las 16:00.";
  if (m > 90) return "Siesta larga: puedes despertarte espesa y dormir peor por la noche. Mejor entre 20 y 90 minutos.";
  if (m && m < 20) return "Siesta corta: perfecta para despejarte.";
  return "Bien: hora y duración ideales.";
}

function celdaRegla(R) {
  return d => {
    const st = R.dia[d]; if (!st) return "";
    if (st === "reg") return IC.gota("var(--regla)", "var(--regla)");
    if (st === "auto") return IC.gota("var(--regla)", "var(--regla)", .4);
    if (st === "perd") return IC.gota("#f48fb1", "#f48fb1", 1, 12);
    return IC.gota("none", "var(--regla)");
  };
}
V.regla = () => {
  const R = L.regla(S.reg), hoy = L.today(), f = L.fase(R, hoy);
  const fm = s => L.pd(s).getDate() + " " + L.MESES[L.pd(s).getMonth()].slice(0, 3);
  let res = !R.eps.length ? `<p style="margin:0">Apunta tu última regla con el botón <b>+</b>, con su fecha, para que el calendario empiece a calcular. Mientras tanto uso un ciclo de 28 días con 5 de regla.</p>`
    : `<div class="grid2"><div><b class="cond" style="font-size:30px">${R.ciclo} días</b><div class="mut small">ciclo medio${R.ciclosN ? " (" + R.ciclosN + (R.ciclosN === 1 ? " ciclo" : " ciclos") + ")" : ", de momento estándar"}</div></div><div><b class="cond" style="font-size:30px">${R.dur} días</b><div class="mut small">te suele durar</div></div></div>
       ${R.next ? `<p style="margin:10px 0 0">Próxima: hacia el <b>${fm(R.next.start)}</b>, entre el ${fm(R.next.min)} y el ${fm(R.next.max)}.</p>` : ""}`;
  if (R.activa) res += `<p style="margin:12px 0 6px">Tienes la regla desde el ${fm(R.activa.start)}. Los días siguientes se rellenan solos.</p><button class="btn wide" data-a="rFin">Se me ha ido</button>`;
  const nota = f === "premenstrual" ? `<div class="card" style="border-color:var(--regla)"><b>Días de antes de la regla</b><p class="small" style="margin:4px 0 0">Es normal retener líquido y tener más hambre. Si el peso sube, no es grasa. Si tienes hambre, elige meriendas que sacien, como el queso batido con cacao o un bocadillo pequeño.</p></div>`
    : f === "regla" ? `<div class="card" style="border-color:var(--regla)"><b>Estos días</b><p class="small" style="margin:4px 0 0">Si estás muy cansada o con dolor, no subas peso en el gimnasio. El peso de esta semana puede salir más alto por retención.</p></div>` : "";
  return `<div class="card">${res}</div>${nota}
  <div class="card">${calendario(S.calR, "R", celdaRegla(R), "")}
    <div class="legend"><span>${IC.gota("var(--regla)", "var(--regla)")}Apuntada</span><span>${IC.gota("var(--regla)", "var(--regla)", .4)}Rellenada sola</span><span>${IC.gota("#f48fb1", "#f48fb1", 1, 12)}Pérdidas</span><span>${IC.gota("none", "var(--regla)")}Prevista</span></div>
    <p class="mut small">Toca un día para corregirlo. Si se te alarga, apunta un día de después y se amplía.</p></div>
  <div class="card"><p class="small" style="margin:0">Que la regla se espacie más o desaparezca puede ser señal de que estás comiendo demasiado poco para lo que entrenas. Si lo notas, coméntalo con Claude y con tu médica.</p></div>`;
};
function abrirDiaRegla(d) {
  const e = S.reg[d] || {}, R = L.regla(S.reg);
  S.fR = { fecha: d, tipo: e.tipo || (R.dia[d] === "auto" ? "sangrado" : "sangrado"), dolor: !!e.dolor, hambre: e.hambre || "", hinchazon: e.hinchazon || "", cansancio: e.cansancio || "", existe: !!S.reg[d] };
  openSheet("Regla · " + L.fmt(d), "var(--regla)", reglaHTML);
}
function reglaHTML() {
  const F = S.fR, R = L.regla(S.reg), st = R.dia[F.fecha];
  const estado = { reg: "Apuntado como regla.", auto: "Rellenado solo: forma parte de tu regla.", perd: "Apuntado como pérdidas.", pred: "Día previsto." }[st] || "";
  const lv = k => `<div class="seg">${["poco", "normal", "mucho"].map(x => `<button class="${F[k] === x ? "on" : ""}" data-a="fR" data-k="${k}" data-v="${F[k] === x ? "" : x}">${cap(x)}</button>`).join("")}</div>`;
  return `<div class="card">${estado ? `<p class="mut" style="margin:0 0 8px">${estado}</p>` : ""}
    <label class="f" for="rF">Día</label><input type="date" id="rF" data-fr="fecha" value="${F.fecha}">
    <label class="f">¿Qué ha pasado ese día?</label><div class="seg">${[["sangrado", "Sangrado"], ["perdidas", "Pérdidas"], ["fin", "Nada"]].map(x => `<button class="${F.tipo === x[0] ? "on" : ""}" data-a="fR" data-k="tipo" data-v="${x[0]}">${x[1]}</button>`).join("")}</div>
    <p class="mut tiny">"Nada" corta la regla ese día si se había rellenado sola.</p>
    <label class="f">¿Te duele?</label><div class="seg"><button class="${F.dolor ? "on" : ""}" data-a="fR" data-k="dolor" data-v="1">Sí</button><button class="${!F.dolor ? "on" : ""}" data-a="fR" data-k="dolor" data-v="">No</button></div>
    <details style="margin-top:12px"><summary style="font-weight:600;min-height:40px;display:flex;align-items:center">Más (opcional): hambre, hinchazón, cansancio</summary>
      <label class="f">Hambre</label>${lv("hambre")}<label class="f">Hinchazón</label>${lv("hinchazon")}<label class="f">Cansancio</label>${lv("cansancio")}</details>
    <button class="btn wide" style="margin-top:16px" data-a="rSave">Guardar</button>
    ${F.existe ? `<button class="btn danger wide" style="margin-top:10px" data-a="delSheet" data-col="regla" data-id="${F.fecha}">Borrar lo apuntado este día</button>` : ""}</div>`;
}

V.medidas = () => {
  const F = S.fM || (S.fM = { fecha: L.today(), peso: "", cintura: "", ropa: "", nota: "" });
  const list = Object.values(S.med).sort((a, b) => a.fecha < b.fecha ? -1 : 1), last = list[list.length - 1];
  let cmp = "";
  if (last) {
    const p4 = L.hace4(list, last.fecha), R = L.regla(S.reg), f = L.fase(R, last.fecha);
    cmp = `<div class="card"><h3>Último registro · ${esc(L.fmt(last.fecha))}</h3><div class="grid2"><div><b class="cond" style="font-size:32px">${num(+last.peso)} kg</b></div><div><b class="cond" style="font-size:32px">${num(+last.cintura)} cm</b></div></div>
      ${p4 ? `<p style="margin:8px 0 0">Respecto a hace 4 semanas (${esc(L.fmt(p4.fecha))}): <b>${(+last.peso - p4.peso > 0 ? "+" : "") + num(+last.peso - p4.peso)} kg</b> y <b>${(+last.cintura - p4.cintura > 0 ? "+" : "") + num(+last.cintura - p4.cintura)} cm</b> de cintura.</p>` : `<p class="mut small" style="margin:8px 0 0">Cuando lleves 4 semanas, te comparo con entonces, como dice Javi.</p>`}
      ${f ? `<p class="pista">Ese día estabas ${f === "regla" ? "con la regla" : "en los días de antes de la regla"}: puede haber retención de líquidos, así que no te fíes del peso de esta semana.</p>` : ""}</div>`;
  }
  return `<div class="card"><h3>Registro de la semana</h3><p class="mut small" style="margin:0">Por la mañana, en ayunas y después de ir al baño. Cintura a la altura del ombligo, sin apretar.</p>
    <label class="f" for="mF">Día</label><input type="date" id="mF" data-fm="fecha" value="${F.fecha}">
    <div class="grid2"><div><label class="f" for="mP">Peso (kg)</label><input type="number" inputmode="decimal" step="0.1" id="mP" data-fm="peso" value="${esc(F.peso)}"></div><div><label class="f" for="mC">Cintura (cm)</label><input type="number" inputmode="decimal" step="0.5" id="mC" data-fm="cintura" value="${esc(F.cintura)}"></div></div>
    <label class="f">¿Cómo te queda la ropa?</label><div class="seg">${["mejor", "igual", "peor"].map(x => `<button class="${F.ropa === x ? "on" : ""}" data-a="fmR" data-v="${x}">${cap(x)}</button>`).join("")}</div>
    <button class="btn wide" style="margin-top:14px" data-a="mSave">Guardar</button></div>
  ${cmp}
  ${list.length > 1 ? `<div class="card"><h3>Peso (kg)</h3><div class="chart" data-chart="peso"></div></div><div class="card"><h3>Cintura (cm)</h3><div class="chart" data-chart="cintura"></div></div>` : list.length ? `<p class="mut">La gráfica aparece cuando tengas dos registros.</p>` : ""}
  ${list.length ? `<div class="card"><h3>Todos los registros</h3>${list.slice().reverse().map(x => `<div class="item"><div class="grow"><b>${esc(cap(L.fmt(x.fecha)))}</b> · ${num(+x.peso)} kg · ${num(+x.cintura)} cm<div class="mut small">${x.ropa ? "Ropa: " + esc(x.ropa) : ""}</div></div><button class="del" data-a="del" data-col="medidas" data-id="${esc(x._id)}">Borrar</button></div>`).join("")}</div>` : ""}`;
};

/* ---------- MIS DATOS ---------- */
function contextoCopia() {
  const hoy = L.today(), desde = L.add(hoy, -28), o = ["Datos de mi app de entreno (últimas 4 semanas). Hoy es " + L.fmtLargo(hoy) + " " + L.pd(hoy).getFullYear() + "."];
  const ents = entList().filter(e => e.fecha >= desde).sort((a, b) => (a.fecha + (a.hora || "")) < (b.fecha + (b.hora || "")) ? -1 : 1);
  o.push("", "ENTRENOS (últimas 4 semanas):");
  if (!ents.length) o.push("(nada registrado)");
  ents.forEach(e => {
    if (e.tipo === "gym") o.push(`${e.fecha} gimnasio día ${e.dia}: ` + (e.ej || []).map(x => x.id + " " + (x.series || []).map(s => (s.kg ? s.kg + "x" : "") + (s.reps || "")).join(",")).join("; ") + (e.cansancio ? ` · cansancio ${e.cansancio}/5` : "") + (e.notas ? ` · notas: ${e.notas}` : ""));
    else if (e.tipo === "carrera") o.push(`${e.fecha} ${e.hora || ""} carrera ${e.min || "?"} min ${e.km || "?"} km ${L.ritmo(+e.min, +e.km)}`);
    else if (e.tipo === "falta") o.push(`${e.fecha} faltó a ${e.de}`);
    else o.push(`${e.fecha} ${e.hora || ""} ${e.tipo}${e.fecha > hoy ? " (previsto)" : ""}`);
  });
  const sues = Object.values(S.sue).filter(x => x.fecha >= L.add(hoy, -14)).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
  o.push("", "SUEÑO (14 días):"); o.push(sues.length ? sues.map(x => `${x.fecha} ${x.horas} h (${x.despertar})${+x.siesta > 0 ? ", siesta " + x.siesta + " min" + (x.siestaHora ? " a las " + x.siestaHora : "") : ""}`).join("; ") : "(nada)");
  const R = L.regla(S.reg);
  o.push("", "REGLA:", R.eps.length ? `ciclo medio ${R.ciclo} días (${R.ciclosN} ciclos medidos), dura ${R.dur} días, última empezó ${R.eps[R.eps.length - 1].start}${R.next ? ", próxima prevista hacia " + R.next.start : ""}. Fase hoy: ${L.fase(R, hoy) || "normal"}.` : "(sin datos)");
  const rr = Object.values(S.reg).filter(x => x.fecha >= L.add(hoy, -45) && (x.dolor || x.hambre || x.hinchazon || x.cansancio));
  if (rr.length) o.push("Síntomas: " + rr.map(x => `${x.fecha}: ${[x.dolor ? "dolor" : "", x.hambre ? "hambre " + x.hambre : "", x.hinchazon ? "hinchazón " + x.hinchazon : "", x.cansancio ? "cansancio " + x.cansancio : ""].filter(Boolean).join(", ")}`).join("; "));
  const meds = Object.values(S.med).sort((a, b) => a.fecha < b.fecha ? -1 : 1).slice(-12);
  o.push("", "PESO Y CINTURA:"); o.push(meds.length ? meds.map(x => `${x.fecha} ${x.peso} kg, ${x.cintura} cm${x.ropa ? ", ropa " + x.ropa : ""}`).join("; ") : "(nada)");
  const ag = []; for (let i = 6; i >= 0; i--) { const d = L.add(hoy, -i); ag.push(`${d}: ${(S.agua[d] && S.agua[d].vasos) || 0}/${L.vasosObjetivo(dayOf(d).tipo)}`); }
  o.push("", "AGUA (vasos/objetivo): " + ag.join("; "));
  const dd = dayOf(hoy);
  o.push("", `MENÚ DE HOY (${dd.tipo}): ` + dd.slots.map(s => s.info ? `${s.hora} ${s.info}` : s.libre ? `${s.hora} ${s.k} libre` : `${s.hora} ${s.k}: ${L.RX[s.rid].n}`).join(" | "));
  return o.join("\n");
}
V.datos = () => {
  const n = DATA_KEYS.reduce((t, k) => t + (k === "prefs" ? 0 : Object.keys(S[k] || {}).length), 0);
  return `<div class="card"><h3>Pedir consejo a Claude</h3><p class="small" style="margin:0 0 10px">Copia un resumen de tus entrenos, sueño, regla, peso y agua de las últimas 4 semanas y pégalo en el chat del proyecto Nutri en Claude.</p>
    <button class="btn wide" data-a="copiarClaude">Copiar mis datos para Claude</button><textarea id="claudeBox" readonly hidden style="margin-top:10px"></textarea></div>
  <div class="card"><h3>Copia de seguridad</h3><p class="small" style="margin:0 0 10px">Tus datos se guardan solo en este móvil (${n} registros). Si quitas el icono de la pantalla de inicio, borras los datos de Safari o cambias de móvil, se pierden. Guarda una copia de vez en cuando, por ejemplo en Archivos o enviándotela por correo. Las fotos no van en la copia.</p>
    <button class="btn wide" data-a="backup">Guardar copia de seguridad</button>
    <label class="f" for="restoreIn">Recuperar una copia</label><input type="file" id="restoreIn" accept="application/json,.json">
    <p class="mut tiny">Al recuperar una copia se sustituye lo que hay ahora en la app.</p></div>`;
};

/* ================= hojas (formularios y recetas) ================= */
let sheetFn = null;
function openSheet(title, color, fn) {
  sheetFn = fn;
  $("#sheetHost").innerHTML = `<div class="sheet" style="--acc:${color}" role="dialog" aria-label="${esc(title)}"><header class="top"><div class="in"><button class="back" data-a="closeSheet" aria-label="Volver atrás"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><h1>${esc(title)}</h1></div></header><div class="wrap" id="sheetBody">${fn()}</div></div>`;
  document.body.style.overflow = "hidden"; $("#sheetHost .sheet").scrollTop = 0; hidratarFotos($("#sheetBody"));
}
function refreshSheet() { const b = $("#sheetBody"); if (b && sheetFn) { const st = $("#sheetHost .sheet").scrollTop; b.innerHTML = sheetFn(); $("#sheetHost .sheet").scrollTop = st; hidratarFotos(b); } }
function closeSheet() { $("#sheetHost").innerHTML = ""; sheetFn = null; document.body.style.overflow = ""; render(); }

/* elegir tipo de registro */
function abrirNuevo() {
  openSheet("Añadir", "var(--red)", () => `<p class="mut">Para el ${esc(L.fmtLargo(S.selE))}. Dentro puedes cambiar el día y la hora.</p><div class="choice">
    <button style="background:var(--red)" data-a="nuevo" data-v="gym">${IC.pesas("#fff")}Gimnasio</button>
    <button style="background:#8a4b20" data-a="nuevo" data-v="flag">${IC.balon()}Flag</button>
    <button style="background:#e65100" data-a="nuevo" data-v="carrera"><svg viewBox="0 0 24 24"><path d="M2.5 16.5c0-3.5 1.2-6.6 2.4-8.6l3.2 1.1c.2 2 2 3.2 4 3.3l6 1.8c2 .6 3.4 1.7 3.4 3.4v1H2.5z" fill="#fff"/></svg>Carrera</button>
    <button style="background:#c79100" data-a="nuevo" data-v="partido">${IC.trofeo("#fff")}Partido (jugado o previsto)</button>
    <button style="background:#6b6b75" data-a="nuevo" data-v="falta"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/></svg>He faltado</button></div>`);
}

/* gimnasio */
function iniciarEj(G) {
  G.ej = {};
  EJERCICIOS[G.dia].forEach(ex => {
    const last = L.lastSets(entList(), ex.id, G.id);
    G.ej[ex.id] = last ? last.series.map(s => ({ kg: s.kg, reps: s.reps })) : Array.from({ length: ex.s }, () => ({ kg: ex.u === "kg" ? ex.ini : "", reps: ex.u === "s" ? ex.ini : ex.rmax }));
  });
}
function abrirGym(e) {
  const G = S.G = e ? { id: e._id, fecha: e.fecha, hora: e.hora, dia: e.dia || "A", cansancio: e.cansancio || 0, foto: e.foto || "", notas: e.notas || "", ej: {} }
    : { id: null, fecha: S.selE, hora: S.selE === L.today() ? nowHM() : "18:00", dia: L.nextDia(entList()), cansancio: 0, foto: "", notas: "", ej: {} };
  if (e) { iniciarEj(G); (e.ej || []).forEach(x => { G.ej[x.id] = (x.series || []).map(s => ({ kg: s.kg, reps: s.reps })); }); } else iniciarEj(G);
  openSheet("Gimnasio", "var(--red)", gymHTML);
}
function gymHTML() {
  const G = S.G, list = entList();
  let h = `<div class="grid2"><div><label class="f" for="gF">Día</label><input type="date" id="gF" data-g="fecha" value="${G.fecha}"></div><div><label class="f" for="gH">Hora</label><input type="time" id="gH" data-g="hora" value="${hh(G.hora)}"></div></div>
    <label class="f">Rutina</label><div class="seg">${["A", "B"].map(d => `<button class="${G.dia === d ? "on" : ""}" data-a="gDia" data-v="${d}">Día ${d}</button>`).join("")}</div>
    ${!G.id ? `<p class="mut tiny">Te toca el día ${L.nextDia(list)}: la última vez hiciste el ${L.nextDia(list) === "A" ? "B" : "A"}.</p>` : ""}`;
  EJERCICIOS[G.dia].forEach(ex => {
    const last = L.lastSets(list, ex.id, G.id), sets = G.ej[ex.id] || [];
    const uLab = ex.u === "kg" ? "Kg" + (ex.lado === "cada mancuerna" ? " (cada una)" : "") : ex.u === "s" ? "—" : "—", rLab = ex.u === "s" ? "Segundos" : "Reps" + (ex.lado === "por brazo" ? " (cada brazo)" : "");
    h += `<div class="ex"><h3>${esc(ex.n)}</h3><div class="mut small">${ex.s} × ${ex.rmin === ex.rmax ? ex.rmin : ex.rmin + "-" + ex.rmax}${ex.u === "s" ? " s" : ""} · deja 1-2 repeticiones en reserva · descanso ${esc(ex.desc)}</div>
      <div class="fig">${figuraEj(ex)}</div>
      <details><summary>Cómo se hace</summary><ul>${ex.notas.map(n => `<li>${esc(n)}</li>`).join("")}</ul></details>
      ${last ? `<div class="mut small">Última vez (${esc(L.fmt(last.fecha))}): ${last.series.map(s => (ex.u === "kg" ? num(+s.kg) + "×" : "") + esc(s.reps)).join(" · ")}</div>` : ""}
      <div class="pista">${esc(L.pista(ex, last))}</div>
      <div class="sets"><div class="set mut tiny"><span>Serie</span><span style="text-align:center">${uLab}</span><span style="text-align:center">${rLab}</span><span></span></div>
      ${sets.map((s, i) => `<div class="set"><b>${i + 1}</b>${ex.u === "kg" ? `<input type="number" inputmode="decimal" step="0.5" data-ex="${ex.id}" data-i="${i}" data-f="kg" value="${esc(s.kg)}" aria-label="Kilos serie ${i + 1}">` : `<span class="mut" style="text-align:center">${ex.u === "reps" ? "goma" : ""}</span>`}<input type="number" inputmode="numeric" data-ex="${ex.id}" data-i="${i}" data-f="reps" value="${esc(s.reps)}" aria-label="${rLab} serie ${i + 1}"><button class="del" data-a="gRem" data-ex="${ex.id}" data-i="${i}" aria-label="Quitar serie">×</button></div>`).join("")}</div>
      <button class="btn ghost sm" style="margin-top:8px" data-a="gAdd" data-ex="${ex.id}">+ Añadir serie</button></div>`;
  });
  h += `<div class="card"><h3>¿Cómo has acabado?</h3><div class="rate">${[1, 2, 3, 4, 5].map(n => `<button class="${G.cansancio === n ? "on" : ""}" data-a="gCan" data-v="${n}">${n}</button>`).join("")}</div><div class="row mut tiny" style="justify-content:space-between;margin-top:4px"><span>1 · fresca</span><span>5 · muy cansada</span></div>
    <label class="f" for="gN">Notas (opcional)</label><textarea id="gN" data-g="notas" placeholder="Molestias, cómo has dormido, si ibas con prisa…">${esc(G.notas)}</textarea>
    <label class="f">Foto (opcional)</label>${G.foto ? `<img data-foto="${esc(G.foto)}" alt="Foto de la sesión" style="width:100%;max-height:260px;object-fit:cover;border-radius:14px;margin-bottom:8px">` : ""}<input type="file" accept="image/*" id="gFoto" aria-label="Añadir foto"></div>
    <button class="btn wide" data-a="gSave">Guardar sesión</button>
    ${G.id ? `<button class="btn danger wide" style="margin-top:10px" data-a="delSheet" data-col="entrenos" data-id="${esc(G.id)}">Borrar esta sesión</button>` : ""}`;
  return h;
}

/* flag, partido, carrera, falta */
function abrirSimple(tipo, e) {
  const F = S.fE = e ? Object.assign({}, e, { id: e._id }) : { id: null, tipo, fecha: S.selE, hora: tipo === "flag" ? "19:00" : tipo === "partido" ? "10:00" : tipo === "carrera" ? L.runHora(entList()) : "", min: "", km: "", de: "gym" };
  const titles = { flag: "Flag", partido: "Partido", carrera: "Carrera", falta: "He faltado" };
  openSheet(titles[F.tipo], F.tipo === "carrera" ? "#e65100" : F.tipo === "partido" ? "#c79100" : F.tipo === "falta" ? "#6b6b75" : "#8a4b20", simpleHTML);
}
function simpleHTML() {
  const F = S.fE;
  let h = `<div class="card"><div class="grid2"><div><label class="f" for="eF">Día</label><input type="date" id="eF" data-fe="fecha" value="${F.fecha}"></div>${F.tipo !== "falta" ? `<div><label class="f" for="eH">Hora</label><input type="time" id="eH" data-fe="hora" value="${hh(F.hora)}"></div>` : "<div></div>"}</div>`;
  if (F.tipo === "partido") h += `<p class="mut small">${F.fecha > L.today() ? "Partido previsto: el menú de ese día se cambia al plan de partido." : "Se guardará como jugado."}</p>`;
  if (F.tipo === "carrera") h += `<div class="grid2"><div><label class="f" for="eM">Minutos</label><input type="number" inputmode="decimal" id="eM" data-fe="min" value="${esc(F.min)}"></div><div><label class="f" for="eK">Distancia (km)</label><input type="number" inputmode="decimal" step="0.01" id="eK" data-fe="km" value="${esc(F.km)}"></div></div><p class="small" id="eR">${F.min && F.km ? "Ritmo: " + L.ritmo(+F.min, +F.km) : "El ritmo se calcula solo."}</p>
    <p class="mut tiny">Sueles salir a las ${esc(L.runHora(entList()))}. ${L.hm(L.runHora(entList())) - L.hm("14:00") >= 120 ? "Con la comida de las 14:00 vas bien: la merienda, después de correr." : "Si corres poco después de comer, que la comida sea ligera."}</p>`;
  if (F.tipo === "falta") h += `<label class="f">¿A qué has faltado?</label><div class="seg">${[["gym", "Gimnasio"], ["flag", "Flag"], ["partido", "Partido"]].map(x => `<button class="${F.de === x[0] ? "on" : ""}" data-a="feDe" data-v="${x[0]}">${x[1]}</button>`).join("")}</div>`;
  h += `<button class="btn wide" style="margin-top:16px" data-a="eSave">Guardar</button>${F.id ? `<button class="btn danger wide" style="margin-top:10px" data-a="delSheet" data-col="entrenos" data-id="${esc(F.id)}">Borrar</button>` : ""}</div>`;
  return h;
}

/* ================= pintar ================= */
const ros = [];
function render() {
  const r = route(), R = ROUTES[r];
  document.documentElement.style.setProperty("--acc", R.c);
  $("#title").textContent = R.t; $("#subtitle").textContent = "";
  $("#backBtn").hidden = !R.p;
  const fab = $("#fab"); fab.hidden = !(r === "entreno" || r === "regla"); fab.setAttribute("aria-label", r === "regla" ? "Apuntar regla" : "Añadir entreno");
  $("#banner").hidden = true;
  ros.splice(0).forEach(o => o.disconnect());
  $("#view").innerHTML = V[r]();
  hidratarFotos($("#view"));
  document.querySelectorAll("[data-chart]").forEach(el => {
    const k = el.dataset.chart, pts = Object.values(S.med).filter(m => m[k] !== "" && m[k] != null && !isNaN(+m[k])).sort((a, b) => a.fecha < b.fecha ? -1 : 1).map(m => ({ d: m.fecha, v: +m[k] }));
    const draw = () => grafica(el, pts, k === "peso" ? "kg" : "cm"); const ro = new ResizeObserver(draw); ro.observe(el); ros.push(ro);
  });
}
function grafica(el, pts, u) {
  const W = el.clientWidth, H = el.clientHeight; if (!W || pts.length < 2) return;
  const pl = 40, pr = 14, pt = 14, pb = 28, x0 = pts[0].d, span = Math.max(1, L.diff(x0, pts[pts.length - 1].d));
  let mn = Math.min(...pts.map(p => p.v)), mx = Math.max(...pts.map(p => p.v)); if (mx - mn < 2) { mn -= 1; mx += 1; } const pad = (mx - mn) * .12; mn -= pad; mx += pad;
  const X = d => pl + (W - pl - pr) * L.diff(x0, d) / span, Y = v => pt + (H - pt - pb) * (1 - (v - mn) / (mx - mn));
  const ticks = [mn + (mx - mn) * .15, (mn + mx) / 2, mx - (mx - mn) * .15];
  let s = ticks.map(t => `<line x1="${pl}" x2="${W - pr}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--line)"/><text x="${pl - 6}" y="${Y(t) + 4}" text-anchor="end" font-size="12" fill="var(--mut)">${esc(num(t))}</text>`).join("");
  s += `<path d="${pts.map((p, i) => (i ? "L" : "M") + X(p.d).toFixed(1) + " " + Y(p.v).toFixed(1)).join(" ")}" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
  s += pts.map(p => `<circle cx="${X(p.d)}" cy="${Y(p.v)}" r="4.5" fill="var(--acc)"/>`).join("");
  const l = pts[pts.length - 1];
  s += `<text x="${pl}" y="${H - 8}" font-size="12" fill="var(--mut)">${esc(L.fmt(pts[0].d))}</text><text x="${W - pr}" y="${H - 8}" font-size="12" fill="var(--mut)" text-anchor="end">${esc(L.fmt(l.d))}</text>`;
  s += `<text x="${Math.min(X(l.d), W - pr - 4)}" y="${Math.max(12, Y(l.v) - 10)}" font-size="13" font-weight="700" fill="var(--ink)" text-anchor="end">${esc(num(l.v))} ${u}</text>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución en ${u}">${s}</svg>`;
}

/* ================= eventos ================= */
let armed = null;
const A = {
  go: t => { location.hash = t.dataset.r; },
  back: () => { if ($("#sheetHost .sheet")) closeSheet(); else location.hash = ROUTES[route()].p || "inicio"; },
  closeSheet: () => closeSheet(),
  fab: () => { if (route() === "regla") abrirDiaRegla(L.today()); else abrirNuevo(); },
  calMov: t => { const k = t.dataset.k === "E" ? "calE" : "calR"; const d = L.pd(S[k] + "-01"); d.setMonth(d.getMonth() + (+t.dataset.v)); S[k] = L.ds(d).slice(0, 7); render(); },
  calDia: t => { if (t.dataset.k === "E") { S.selE = t.dataset.d; render(); } else abrirDiaRegla(t.dataset.d); },
  del: t => {
    if (armed !== t) { if (armed) { armed.classList.remove("arm"); armed.textContent = "Borrar"; } armed = t; t.classList.add("arm"); t.textContent = "¿Seguro?"; setTimeout(() => { if (armed === t) { t.classList.remove("arm"); t.textContent = "Borrar"; armed = null; } }, 3500); return; }
    armed = null; del(t.dataset.col, t.dataset.id); toast("Borrado");
  },
  delSheet: t => {
    if (armed !== t) { armed = t; t.textContent = "Toca otra vez para borrar"; setTimeout(() => { if (armed === t) armed = null; }, 3500); return; }
    armed = null; del(t.dataset.col, t.dataset.id); closeSheet(); toast("Borrado");
  },
  nuevo: t => { const v = t.dataset.v; if (v === "gym") abrirGym(null); else abrirSimple(v, null); },
  editEnt: t => { const e = S.ent[t.dataset.id]; if (!e) return; if (e.tipo === "gym") abrirGym(e); else abrirSimple(e.tipo, e); },
  gDia: t => { S.G.dia = t.dataset.v; iniciarEj(S.G); refreshSheet(); },
  gAdd: t => { const a = S.G.ej[t.dataset.ex]; const l = a[a.length - 1] || {}; a.push({ kg: l.kg || "", reps: l.reps || "" }); refreshSheet(); },
  gRem: t => { S.G.ej[t.dataset.ex].splice(+t.dataset.i, 1); refreshSheet(); },
  gCan: t => { S.G.cansancio = +t.dataset.v; refreshSheet(); },
  gSave: () => {
    const G = S.G; if (!G.fecha) { toast("Pon el día"); return; }
    const ej = EJERCICIOS[G.dia].map(ex => ({ id: ex.id, series: (G.ej[ex.id] || []).filter(s => s.reps !== "" || s.kg !== "").map(s => ({ kg: s.kg === "" ? 0 : +s.kg, reps: s.reps === "" ? 0 : +s.reps })) })).filter(x => x.series.length);
    const id = G.id || newId();
    put("entrenos", id, { tipo: "gym", fecha: G.fecha, hora: G.hora || "", dia: G.dia, ej, cansancio: G.cansancio || 0, foto: G.foto || "", notas: G.notas || "", t: Date.now() });
    S.selE = G.fecha; S.calE = G.fecha.slice(0, 7); closeSheet(); toast("Sesión guardada");
  },
  feDe: t => { S.fE.de = t.dataset.v; refreshSheet(); },
  eSave: () => {
    const F = S.fE; if (!F.fecha) { toast("Pon el día"); return; }
    const d = { tipo: F.tipo, fecha: F.fecha, hora: F.hora || "", t: Date.now() };
    if (F.tipo === "carrera") { d.min = F.min === "" ? 0 : +F.min; d.km = F.km === "" ? 0 : +F.km; }
    if (F.tipo === "falta") d.de = F.de;
    put("entrenos", F.id || newId(), d); S.selE = F.fecha; S.calE = F.fecha.slice(0, 7); closeSheet(); toast("Guardado");
  },
  rec: t => abrirReceta(t.dataset.id),
  slotRec: t => {
    const date = t.dataset.date, k = t.dataset.k, w = weekOf(L.wstart(date)), d = w.dias.filter(x => x.date === date)[0], s = d && d.slots.filter(x => x.k === k)[0];
    if (!s || !s.rid) return; abrirReceta(s.rid, { date, k, ws: w.ws, alts: s.alts, cambiado: s.cambiado });
  },
  verAlt: t => { const c = S.rec.ctx; S.rec = { id: t.dataset.id, ctx: Object.assign({}, c, { alts: [c.orig || S.rec.id].concat((c.alts || []).filter(a => a !== t.dataset.id)).slice(0, 3), orig: c.orig || S.rec.id, preview: true }), mult: 1 }; refreshSheet(); $("#sheetHost .sheet").scrollTop = 0; },
  swap: t => {
    const c = S.rec.ctx, m = S.menu[c.ws] || {}, cc = Object.assign({}, m.c || {}); cc[c.date + "|" + c.k] = t.dataset.id;
    put("menu", c.ws, { c: cc, flip: m.flip || {}, sp: m.sp || {}, cp: m.cp || {} }); closeSheet(); toast("Cambiado en el menú");
  },
  unswap: () => { const c = S.rec.ctx, m = S.menu[c.ws] || {}, cc = Object.assign({}, m.c || {}); delete cc[c.date + "|" + c.k]; put("menu", c.ws, { c: cc, flip: m.flip || {}, sp: m.sp || {}, cp: m.cp || {} }); closeSheet(); toast("Vuelve la receta del menú"); },
  flip: t => { const ws = L.wstart(t.dataset.date), m = S.menu[ws] || {}, fl = Object.assign({}, m.flip || {}); if (fl[t.dataset.date]) delete fl[t.dataset.date]; else fl[t.dataset.date] = true; put("menu", ws, { c: m.c || {}, flip: fl, sp: m.sp || {}, cp: m.cp || {} }); },
  mult: t => { S.rec.mult = +t.dataset.v; refreshSheet(); },
  panOff: () => { panMarca("sp", true, "Hoy sin pan: 100 kcal más para salsa"); },
  panOn: () => { panMarca("sp", false, "Vuelve el pan"); },
  panPoner: () => { panMarca("cp", true, "Con pan: cantidades ajustadas"); },
  panQuitar: () => { panMarca("cp", false, "Sin pan: vuelven las cantidades normales"); },
  salMas: t => { const r = L.RX["a-salsas"], o = salHoy(), it = r.sal.filter(x => x[0] === t.dataset.v)[0]; if (!it) return; const { usado, tope } = salCuenta(r, o); if (salKc(it) > tope - usado) return; o.c[it[0]] = (o.c[it[0]] || 0) + 1; salGuardar(o); },
  salMenos: t => { const o = salHoy(), k = t.dataset.v; if (!o.c[k]) return; o.c[k]--; if (!o.c[k]) delete o.c[k]; salGuardar(o); },
  apTog: t => { const k = t.dataset.v, s = S.rec.ap || []; const i = s.indexOf(k); if (i >= 0) s.splice(i, 1); else s.push(k); S.rec.ap = s; refreshSheet(); },
  fav: t => { const id = t.dataset.id, f = S.prefs.fav; if (f.includes(id)) f.splice(f.indexOf(id), 1); else { f.push(id); const n = S.prefs.no.indexOf(id); if (n >= 0) S.prefs.no.splice(n, 1); } savePrefs(); refreshSheet(); },
  nogusta: t => { const id = t.dataset.id, f = S.prefs.no; if (f.includes(id)) f.splice(f.indexOf(id), 1); else { f.push(id); const n = S.prefs.fav.indexOf(id); if (n >= 0) S.prefs.fav.splice(n, 1); toast("No volverá a salir en el menú"); } savePrefs(); refreshSheet(); },
  wk: t => { S.wk = +t.dataset.i; render(); window.scrollTo(0, 0); },
  cw: t => { S.cw = +t.dataset.i; render(); },
  diaCompra: t => { S.prefs.compraDia = t.dataset.v; savePrefs(); render(); },
  recCat: t => { S.recCat = t.dataset.v; render(); },
  otraRec: () => { S.rec.todas = !S.rec.todas; refreshSheet(); },
  swCat: t => { S.rec.swCat = t.dataset.v; S.rec.q = ""; const l = $("#swList"); if (l) { l.innerHTML = listaSwap(); const qi = $("#swQ"); if (qi) qi.value = ""; document.querySelectorAll('[data-a="swCat"]').forEach(b => b.classList.toggle("on", b.dataset.v === t.dataset.v)); } },
  copiar: () => { const tx = $("#copyBox").value; const ok = () => toast("Lista copiada"); try { navigator.clipboard.writeText(tx).then(ok, () => { $("#copyBox").hidden = false; $("#copyBox").select(); }); } catch (e) { $("#copyBox").hidden = false; $("#copyBox").select(); } },
  vaso: t => aguaSet(+t.dataset.i + 1 === aguaHoy() ? +t.dataset.i : +t.dataset.i + 1),
  vasoMas: t => aguaSet(Math.max(0, aguaHoy() + (+t.dataset.v))),
  fsD: t => { S.fS.d = t.dataset.v; S.fS.tocado = true; render(); },
  fsSi: t => { S.fS.si = t.dataset.v; S.fS.tocado = true; render(); },
  sEdit: t => { S.fS = cargaSue(t.dataset.id); S.fS.tocado = true; render(); window.scrollTo(0, 0); },
  sSave: () => { const F = S.fS; if (!F.fecha) return; put("sueno", F.fecha, { fecha: F.fecha, acostarse: F.a, levantarse: F.l, horas: L.horasSueno(F.a, F.l), despertar: F.d, siesta: F.si === "si" ? (+F.sMin || 0) : 0, siestaHora: F.si === "si" ? (F.sHora || "") : "" }); S.fS = null; toast("Guardado"); render(); },
  fR: t => { const k = t.dataset.k; S.fR[k] = k === "dolor" ? !!t.dataset.v : t.dataset.v; refreshSheet(); },
  rSave: () => { const F = S.fR; if (!F.fecha) return; put("regla", F.fecha, { fecha: F.fecha, tipo: F.tipo, dolor: !!F.dolor, hambre: F.hambre || "", hinchazon: F.hinchazon || "", cansancio: F.cansancio || "" }); S.calR = F.fecha.slice(0, 7); closeSheet(); toast("Guardado"); },
  rFin: () => { const d = L.today(); put("regla", d, { fecha: d, tipo: "fin", dolor: false, hambre: "", hinchazon: "", cansancio: "" }); toast("Apuntado: se te ha ido hoy"); },
  fmR: t => { S.fM.ropa = S.fM.ropa === t.dataset.v ? "" : t.dataset.v; render(); },
  mSave: () => { const F = S.fM; if (!F.fecha || F.peso === "" || F.cintura === "") { toast("Pon el peso y la cintura"); return; } put("medidas", F.fecha, { fecha: F.fecha, peso: +F.peso, cintura: +F.cintura, ropa: F.ropa || "" }); S.fM = { fecha: L.today(), peso: "", cintura: "", ropa: "" }; toast("Registro guardado"); render(); },
  copiarClaude: () => {
    const tx = contextoCopia(), box = $("#claudeBox"); box.value = tx;
    const fallo = () => { box.hidden = false; box.focus(); box.select(); toast("Selecciona el texto y cópialo"); };
    try { navigator.clipboard.writeText(tx).then(() => toast("Copiado: pégalo en el chat de Claude"), fallo); } catch (e) { fallo(); }
  },
  backup: async () => {
    const o = {}; DATA_KEYS.forEach(k => o[k] = S[k]); o.v = 1; o.app = "lucia-entreno";
    const name = "copia-entreno-" + L.today() + ".json", blob = new Blob([JSON.stringify(o)], { type: "application/json" });
    try { const f = new File([blob], name, { type: "application/json" }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: name }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    const u = URL.createObjectURL(blob), l = document.createElement("a"); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  }
};
const aguaHoy = () => (S.agua[L.today()] && S.agua[L.today()].vasos) || 0;
let aguaT = null;
function aguaSet(n) {
  const d = L.today(); const m = Object.assign({}, S.agua); m[d] = { _id: d, fecha: d, vasos: n }; S.agua = m; render();
  guardar();
}

document.addEventListener("click", e => {
  const t = e.target.closest("[data-a]"); if (!t) return;
  const a = t.dataset.a; if (!A[a]) return;
  if (t.tagName === "A") return;
  e.preventDefault(); A[a](t, e);
});
document.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "recQ") { S.recQ = t.value; $("#recList").innerHTML = listaRecetas(); return; }
  if (t.id === "swQ") { S.rec.q = t.value; $("#swList").innerHTML = listaSwap(); return; }
  if (t.dataset.g && S.G) { S.G[t.dataset.g] = t.value; return; }
  if (t.dataset.ex && S.G) { const s = S.G.ej[t.dataset.ex][+t.dataset.i]; if (s) s[t.dataset.f] = t.value; return; }
  if (t.dataset.fe && S.fE) { S.fE[t.dataset.fe] = t.value; if (S.fE.tipo === "carrera" && $("#eR")) $("#eR").textContent = S.fE.min && S.fE.km ? "Ritmo: " + L.ritmo(+S.fE.min, +S.fE.km) : "El ritmo se calcula solo."; return; }
  if (t.dataset.fs && S.fS) {
    if (t.dataset.fs === "fecha") { S.fS = cargaSue(t.value); S.fS.tocado = true; setTimeout(render, 0); return; }
    S.fS[t.dataset.fs] = t.value; S.fS.tocado = true; const h = $("#sH"); if (h) h.textContent = num(L.horasSueno(S.fS.a, S.fS.l)) + " horas";
    const p = $("#sP"); if (p) p.textContent = pistaSiesta(S.fS); return;
  }
  if (t.dataset.fr && S.fR) { S.fR[t.dataset.fr] = t.value; return; }
  if (t.dataset.fm && S.fM) { S.fM[t.dataset.fm] = t.value; return; }
});
document.addEventListener("change", async e => {
  const t = e.target;
  if (t.dataset.ck) {
    const ws = weeks()[S.cw], doc = S.compra[ws] || {}, tengo = (doc.tengo || []).slice(), falta = (doc.falta || []).slice(), k = t.dataset.ck;
    if (t.dataset.desp === "1") { const i = falta.indexOf(k); if (t.checked) { if (i >= 0) falta.splice(i, 1); } else if (i < 0) falta.push(k); }
    else { const i = tengo.indexOf(k); if (t.checked) { if (i < 0) tengo.push(k); } else if (i >= 0) tengo.splice(i, 1); }
    put("compra", ws, { tengo, falta });
  }
  if (t.id === "gFoto" && t.files && t.files[0]) {
    try { const b = await reducir(t.files[0]); const id = "foto-" + newId(); await fotoPut(id, b); if (S.G.foto) fotoDel(S.G.foto); S.G.foto = id; refreshSheet(); toast("Foto añadida"); } catch (err) { toast("No se ha podido guardar la foto."); }
  }
  if (t.id === "restoreIn" && t.files && t.files[0]) {
    try {
      const o = JSON.parse(await t.files[0].text());
      if (!o || o.app !== "lucia-entreno") throw 0;
      DATA_KEYS.forEach(k => { S[k] = o[k] || (k === "prefs" ? { fav: [], no: [] } : {}); }); guardar(); render(); toast("Copia recuperada");
    } catch (err) { toast("Ese archivo no es una copia de esta app."); }
  }
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("#sheetHost .sheet")) closeSheet(); });
window.addEventListener("hashchange", () => { if ($("#sheetHost .sheet")) { $("#sheetHost").innerHTML = ""; sheetFn = null; document.body.style.overflow = ""; } render(); window.scrollTo(0, 0); });

cargar();
render();
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
}
