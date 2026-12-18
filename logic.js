/* Lógica sin pantalla: fechas, menú, compra, regla, entrenos. */
var L = (function () {
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ds(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function pd(s) { var a = s.split("-"); return new Date(+a[0], +a[1] - 1, +a[2], 12); }
  function add(s, n) { var d = pd(s); d.setDate(d.getDate() + n); return ds(d); }
  function diff(a, b) { return Math.round((pd(b) - pd(a)) / 86400000); }
  function wday(s) { return (pd(s).getDay() + 6) % 7; }
  function wstart(s) { return add(s, -wday(s)); }
  function today() { return ds(new Date()); }
  var DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
  var DCORTO = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  function fmt(s) { var d = pd(s); return DCORTO[wday(s)] + " " + d.getDate() + " " + MESES[d.getMonth()].slice(0, 3); }
  function fmtLargo(s) { var d = pd(s); return DIAS[wday(s)] + " " + d.getDate() + " de " + MESES[d.getMonth()]; }
  function hm(h) { var a = String(h || "0:00").split(":"); return (+a[0]) * 60 + (+a[1] || 0); }
  function hstr(m) { m = ((m % 1440) + 1440) % 1440; return Math.floor(m / 60) + ":" + pad(m % 60); }

  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  var RX = {}; RECETAS.forEach(function (r) { RX[r.id] = r; });

  /* Pan en la comida: 40 g de pan de barra (una ración normal), sin pasarse de lo que toca.
     Si el plato va justo de calorías, el pan sustituye a parte de su hidrato. */
  var PAN_G = 40, PAN_KCAL = 104;
  var CAMBIO_HIDRATO = [["pasta", 30], ["arroz", 30], ["nnoquis", 60], ["patata", 130], ["boniato", 120]];
  var LIMITE = { comida: 700, cena: 620 };
  function panVar(id) {
    var r = RX[id]; if (!r || r.base || !LIMITE[r.cat]) return null;
    var vid = id + "~pan"; if (RX[vid]) return vid;
    if (r.i.some(function (it) { return /^(pan|panb|tortilla|pita|lasana)$/.test(it[0]); })) return null;
    var ni = r.i.map(function (it) { return [it[0], it[1]]; }), quita = null;
    if (macros(r).kcal + PAN_KCAL > LIMITE[r.cat]) {
      for (var c = 0; c < CAMBIO_HIDRATO.length && !quita; c++) {
        for (var j = 0; j < ni.length; j++) if (ni[j][0] === CAMBIO_HIDRATO[c][0] && ni[j][1] - CAMBIO_HIDRATO[c][1] >= ni[j][1] / 2) { ni[j][1] -= CAMBIO_HIDRATO[c][1]; quita = [ni[j][0], CAMBIO_HIDRATO[c][1]]; break; }
      }
      if (!quita) return null;
    }
    ni.push(["pan", PAN_G]);
    var v = {}; for (var k in r) v[k] = r[k];
    v.id = vid; v.base = id; v.conPan = true; v.i = ni;
    v.p = r.p.concat([["Acompáñalo con 40 g de pan de barra: un trozo de unos 10 cm.", "sin fuego", 0]]);
    v.nota = (quita ? "Hoy con pan: lleva " + quita[1] + " g menos de " + ING[quita[0]][0].toLowerCase() + " que la receta normal, para que el pan te quepa en lo que toca." : "Hoy con pan: un trozo de 40 g, que cabe en lo que toca.") + (r.nota ? " " + r.nota : "");
    RX[vid] = v; return vid;
  }
  // pan que pone ella a mano: baja el hidrato del plato para que el pan quepa
  function conPanVar(id) {
    var r = RX[id]; if (!r || r.base) return null;
    var vid = id + "~cpan"; if (RX[vid]) return vid;
    if (r.i.some(function (it) { return /^(pan|panb|tortilla|pita|lasana)$/.test(it[0]); })) return null;
    var ni = r.i.map(function (it) { return [it[0], it[1]]; }), quita = null;
    for (var c = 0; c < CAMBIO_HIDRATO.length && !quita; c++) {
      for (var j = 0; j < ni.length; j++) if (ni[j][0] === CAMBIO_HIDRATO[c][0]) {
        var q = Math.min(CAMBIO_HIDRATO[c][1], Math.floor(ni[j][1] / 2 / 5) * 5);   // como mucho la mitad del hidrato
        if (q >= 10) { ni[j][1] -= q; quita = [ni[j][0], q]; break; }
      }
    }
    if (!quita && !(LIMITE[r.cat] && macros(r).kcal + PAN_KCAL <= LIMITE[r.cat])) return null;
    ni.push(["pan", PAN_G]);
    var v = {}; for (var k in r) v[k] = r[k];
    v.id = vid; v.base = id; v.conPan = true; v.panPuesto = true; v.i = ni;
    v.p = r.p.concat([["Acompáñalo con 40 g de pan de barra: un trozo de unos 10 cm.", "sin fuego", 0]]);
    v.nota = (quita ? "Con pan: lleva " + quita[1] + " g menos de " + ING[quita[0]][0].toLowerCase() + " que la receta normal, para que el pan te quepa en lo que toca." : "Con pan: este plato va corto, así que el pan cabe sin quitar nada.") + (r.nota ? " " + r.nota : "");
    RX[vid] = v; return vid;
  }
  // misma comida con pan, pero quitándole el pan (deja ~100 kcal para salsa)
  function sinPanVar(vid) {
    var r = RX[vid]; if (!r || !r.conPan) return null;
    var sid = vid + "~sin"; if (RX[sid]) return sid;
    var b = RX[r.base], dif = null;
    b.i.forEach(function (it) { r.i.forEach(function (x) { if (x[0] === it[0] && x[1] < it[1]) dif = [it[0], it[1] - x[1]]; }); });
    var v = {}; for (var k in r) v[k] = r[k];
    v.id = sid; v.conPan = false; v.sinPan = true;
    v.i = r.i.filter(function (it) { return it[0] !== "pan"; });
    v.p = b.p.slice();
    v.nota = (dif ? "Hoy sin pan: lleva " + dif[1] + " g menos de " + ING[dif[0]][0].toLowerCase() + " que la receta normal, igual que el día que va con pan, y esas 100 kcal del pan te quedan para salsa. Si al final no te echas salsa, ponte esos " + dif[1] + " g de vuelta." : "Hoy sin pan: esas 100 kcal del pan te quedan para salsa.") + (b.nota ? " " + b.nota : "");
    RX[sid] = v; return sid;
  }
  function panDe(id) { var r = RX[id]; if (!r) return 0; var t = 0; r.i.forEach(function (it) { if (it[0] === "pan") t += it[1]; }); return t; }
  var GRUPO_MAX = { graso: 2 };

  function macros(r, mult) {
    mult = mult || 1; var t = { kcal: 0, P: 0, H: 0, G: 0 };
    r.i.forEach(function (it) {
      var g = ING[it[0]]; if (!g) return; var f = g[1] === "ud" ? it[1] : it[1] / 100;
      t.kcal += g[2] * f; t.P += g[3] * f; t.H += g[4] * f; t.G += g[5] * f;
    });
    for (var k in t) t[k] = Math.round(t[k] * mult);
    return t;
  }

  /* Cantidades exactas, sin redondear: solo se quitan los decimales que deja la suma (0,1 como mucho). */
  function nfmt(x) {
    var r = Math.round(x * 10) / 10, p = String(Math.abs(r)).split(".");
    return (r < 0 ? "-" : "") + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (p[1] ? "," + p[1] : "");
  }
  function qtyTxt(key, q) {
    var g = ING[key]; if (!g) return String(q);
    if (g[1] === "ud") return nfmt(q) + (q === 1 ? " unidad" : " unidades");
    if (g[1] === "ml") return nfmt(q) + " ml";
    return nfmt(q) + " g";
  }
  function compraTxt(key, q) {
    var g = ING[key];
    if (g[1] === "g" && g[9]) { var n = Math.max(1, Math.ceil(q / g[9] - 0.15)); return nfmt(q) + " g (compra " + n + ")"; }
    if (g[1] === "ud") { var c = Math.ceil(q - 0.01); return Math.abs(c - q) < 0.01 ? String(c) : c + " (usas " + nfmt(q) + ")"; }
    return qtyTxt(key, q);
  }

  /* ---------- MENÚ ---------- */
  function tipoDia(date, ctx) {
    if (ctx.partidos && ctx.partidos[date]) return "partido";
    var w = wday(date); return w === 1 || w === 3 ? "flag" : w >= 5 ? "descanso" : "gym";
  }
  var ANCLA = "2026-12-07", MEMO = {};
  /* Desde esta semana: platos parecidos separados, sin batido al salir del flag y cena del flag completa y rápida.
     Las semanas anteriores se quedan como estaban (son las que ya viste y compraste). */
  var VARIEDAD_DESDE = "2026-12-21";
  var FAM_BASE = { pasta: 1, arroz: 1 };   // estas solo no pueden ir en días seguidos; el resto, 2 días de separación
  var FAM_MAX = { crema: 3, gazpacho: 2, wrap: 2, ensalada: 2, empanado: 2, huevo: 3, legumbre: 3, noquis: 2, sandwich: 2, pure: 1, pasta: 4, arroz: 4 };
  function semanaPrevia(ws, ctx) {
    var key = ws + "|" + (ctx.no || []).join(",") + "|" + (ctx.fav || []).join(",") + "|" + JSON.stringify(ctx.partidos || {});
    if (!MEMO[key]) MEMO[key] = genWeek(ws, { fav: ctx.fav, no: ctx.no, partidos: ctx.partidos, diaGym: {}, cambios: {}, flip: {}, runHora: ctx.runHora });
    return MEMO[key];
  }
  function genWeek(ws, ctx) {
    ctx = ctx || {}; var no = {}, fav = {}; (ctx.no || []).forEach(function (x) { no[x] = 1; }); (ctx.fav || []).forEach(function (x) { fav[x] = 1; });
    var r = rng(hash("lucia-" + ws)); var used = {}; var count = {}, gcount = {}, prev = {}, pw = null;
    var NUEVO = ws >= VARIEDAD_DESDE, famDia = [{}, {}, {}, {}, {}, {}, {}], famN = {}, marcados = {}, dAct = null;
    var famsDe = function (id) { var x = RX[id]; return (x && typeof FAMILIAS !== "undefined" && FAMILIAS[x.base || id]) || []; };
    var marcaFam = function (id, d) {
      if (!NUEVO || !id || d == null || marcados[d + "|" + id]) return; marcados[d + "|" + id] = 1;
      famsDe(id).forEach(function (f) { famDia[d][f] = 1; famN[f] = (famN[f] || 0) + 1; });
    };
    var famOk = function (x, d, holgura) {
      var fs = famsDe(x.id);
      for (var i = 0; i < fs.length; i++) {
        var f = fs[i]; if (holgura < 2 && FAM_MAX[f] && (famN[f] || 0) >= FAM_MAX[f]) return false;
        var lejos = Math.max(0, (FAM_BASE[f] ? 1 : 2) - holgura);
        for (var j = Math.max(0, d - lejos); j <= Math.min(6, d + lejos); j++) if (famDia[j][f]) return false;
      }
      return true;
    };
    /* para no repetir: evita lo que salió en las dos semanas anteriores (las mismas que viste) */
    if (ws > ANCLA) { pw = semanaPrevia(add(ws, -7), ctx); pw.usados.concat(pw.usadosAntes).forEach(function (id) { prev[id] = 1; }); }
    function pool(cat, filt) { return RECETAS.filter(function (x) { return x.cat === cat && !no[x.id] && (!filt || filt(x)); }); }
    function pick(cat, filt, avoid) {
      var c = pool(cat, filt); if (!c.length) c = RECETAS.filter(function (x) { return x.cat === cat; });
      c = c.filter(function (x) { return (!x.max || (count[x.id] || 0) < x.max) && (!x.grupo || (gcount[x.grupo] || 0) < GRUPO_MAX[x.grupo]); });
      var fresh = c.filter(function (x) { return !used[x.id] && !prev[x.id] && x.id !== avoid; });
      if (!fresh.length) fresh = c.filter(function (x) { return !used[x.id] && x.id !== avoid; });
      if (!fresh.length) fresh = c.filter(function (x) { return x.id !== avoid; }); if (!fresh.length) fresh = c;
      if (NUEVO && dAct !== null && cat !== "desayuno") {   // que no se repita lo parecido en días cercanos
        // antes que acercar platos parecidos, mejor repetir uno de hace dos semanas
        var f0 = c.filter(function (x) { return !used[x.id] && !prev[x.id] && x.id !== avoid; }), f1 = c.filter(function (x) { return !used[x.id] && x.id !== avoid; });
        var hecho = false;
        for (var hg = 0; hg <= 2 && !hecho; hg++) [f0, f1].forEach(function (set) {
          if (hecho) return; var ff = set.filter(function (x) { return famOk(x, dAct, hg); }); if (ff.length) { fresh = ff; hecho = true; }
        });
      }
      var tot = 0; fresh.forEach(function (x) { tot += fav[x.id] ? 3 : 1; });
      var v = r() * tot, ch = fresh[0];
      for (var i = 0; i < fresh.length; i++) { v -= fav[fresh[i].id] ? 3 : 1; if (v <= 0) { ch = fresh[i]; break; } }
      used[ch.id] = 1; count[ch.id] = (count[ch.id] || 0) + 1; if (ch.grupo) gcount[ch.grupo] = (gcount[ch.grupo] || 0) + 1;
      marcaFam(ch.id, dAct); return ch.id;
    }
    var b1 = pick("comida", function (x) { return x.batch; });
    var b2 = pick("comida", function (x) { return x.batch && x.id !== b1 && (!x.fam || x.fam !== RX[b1].fam) && (!NUEVO || famsDe(x.id).every(function (f) { return famsDe(b1).indexOf(f) < 0; })); }, b1);
    /* lunes b1, martes b2, miércoles algo rápido del día, jueves b1, viernes b2 (estos dos, del congelador) */
    var PLAN_COMIDA = [b1, b2, null, b1, b2];
    PLAN_COMIDA.forEach(function (id, d) { marcaFam(id, d); });
    var comidaDia = function (d) { return d < 5 && PLAN_COMIDA[d] ? PLAN_COMIDA[d] : pick("comida", function (x) { return !x.batch; }); };
    var crema = no["cf-crema"] || NUEVO ? null : "cf-crema";
    var run = ctx.runHora || "16:30";
    var dias = [];
    for (var d = 0; d < 7; d++) {
      var date = add(ws, d), tipo = tipoDia(date, ctx), S = [];
      var flip = ctx.flip && ctx.flip[date]; dAct = d;
      var slot = function (k, hora, cat, rid, extra) { var o = { k: k, hora: hora, cat: cat, rid: rid || (cat ? pick(cat) : null) }; for (var e in extra || {}) o[e] = extra[e]; marcaFam(o.rid, d); S.push(o); };
      var info = function (txt, hora, tono) { S.push({ info: txt, hora: hora, tono: tono }); };
      if (tipo === "gym") {
        slot("desayuno", "7:30", "desayuno", pick("desayuno", function (x) { return !x.finde && x.t <= 8; }), { rapido: true });
        slot("bocata", "10:30", "bocata");
        slot("comida", "14:00", "comida", comidaDia(d));
        info("Carrera", run, "run");
        slot("merienda", hm(run) < hm("17:00") ? "17:00" : "17:15", "merienda");
        info("Gimnasio · día " + (ctx.diaGym && ctx.diaGym[date] || "A o B"), "18:00", "gym");
        slot("cena", "21:00", "cena");
      } else if (tipo === "flag") {
        slot("desayuno", "7:30", "desayuno", pick("desayuno", function (x) { return !x.finde && x.t <= 8; }), { rapido: true });
        slot("bocata", "10:30", "bocata");
        slot("comida", "14:00", "comida", comidaDia(d), { nota: "Día de flag: sírvete bien de hidratos." });
        info("Carrera (o descansa: el flag ya es cardio)", run, "run");
        slot("merienda", "17:00", "preflag", null, { nota: "No te la saltes: durante el flag solo puedes beber agua." });
        info("Flag, hasta las 21:00", "19:00", "flag");
        if (NUEVO) {   // sin batido al salir: la cena lleva también esa parte, y es rápida de hacer
          slot("cena", "22:30", "cena", pick("cena", function (x) { return x.t <= 20; }), { rapida: true, nota: "Cena completa y rápida (20 minutos como mucho): como no tomas nada al salir del flag, aquí va también esa parte." });
        } else {
          slot("postflag", "21:15", "postflag");
          slot("cena", "23:00", "cenaflag", d === 1 && crema ? crema : pick("cenaflag", function (x) { return x.id !== "cf-crema"; }), { nota: "Cena ligera: te acuestas a las 23:30." });
        }
      } else if (tipo === "partido") {
        var H = (ctx.partidos[date] && ctx.partidos[date].hora) || "10:00", h = hm(H);
        if (h < hm("13:00")) {
          slot("desayuno", hstr(h - 180), "partido", "p-desayuno", { nota: "3 horas antes del partido." });
          info("Partido · calienta 20-25 min antes", H, "partido");
          slot("mochila", hstr(h), "partido", "p-mochila");
          slot("comida", "15:00", "partido", "p-recupera", { nota: "Comida de recuperación." });
          slot("merienda", "18:30", "merienda", null, { opcional: true });
          slot("cena", "22:00", "cena");
        } else {
          slot("desayuno", "11:00", "desayuno");
          slot("comida", hstr(h - 180), "partido", "p-comida", { nota: "3 horas antes del partido." });
          info("Partido · calienta 20-25 min antes", H, "partido");
          slot("mochila", hstr(h), "partido", "p-mochila");
          slot("cena", "22:00", "partido", "p-recupera", { nota: "Cena de recuperación." });
        }
      } else {
        slot("desayuno", "11:00", "desayuno", pick("desayuno", function (x) { return x.finde; }), { nota: "Finde: hoy sí da tiempo a un desayuno de los elaborados." });
        if (flip) slot("comida", "15:00", "cenaflag", null, { nota: "Hoy la comida es la ligera, porque cenas fuera." });
        else slot("comida", "15:00", null, null, { libre: true });
        slot("merienda", "18:30", "merienda", null, { opcional: true });
        if (flip) slot("cena", "22:00", null, null, { libre: true });
        else slot("cena", "22:00", "light");
      }
      if (d === 6) info("Esta tarde toca cocinar para la semana que viene", "18:30", "batch");
      var cambios = ctx.cambios || {};
      S.forEach(function (s) {
        if (!s.k) return; var key = date + "|" + s.k;
        if (cambios[key] && RX[cambios[key]]) { s.rid = cambios[key]; s.cambiado = true; }
        if (s.cat && s.cat !== "partido") {
          var alts = pool(s.cat, s.rapido ? function (x) { return !x.finde && x.t <= 8; } : s.rapida ? function (x) { return x.t <= 20; } : null).map(function (x) { return x.id; }).filter(function (id) { return id !== s.rid; });
          var rr = rng(hash(key)); alts.sort(function () { return rr() - 0.5; });
          s.alts = alts.slice(0, 3);
        }
      });
      var panDia = 0; S.forEach(function (s) { if (s.rid && (s.k === "desayuno" || s.k === "bocata")) panDia += panDe(s.rid); });
      S.forEach(function (s) {
        if (!s.rid || s.cat === "partido" || s.libre) return;
        if (s.k === "comida" || (s.k === "cena" && s.cat === "cena" && (panDia < 100 || s.rapida))) { var v = panVar(s.rid); if (v) { if (ctx.sinPan && ctx.sinPan[date + "|" + s.k]) { s.rid = sinPanVar(v); s.sinPan = true; } else s.rid = v; } }
        if ((s.k === "comida" || s.k === "cena") && !RX[s.rid].conPan && !s.sinPan && ctx.conPan && ctx.conPan[date + "|" + s.k]) { var cv = conPanVar(s.rid); if (cv) { s.rid = cv; s.panPuesto = true; } }
      });
      dias.push({ date: date, tipo: tipo, slots: S, flip: !!flip });
    }
    dAct = null;
    var bc = {};
    dias.slice(0, 5).forEach(function (dd) { dd.slots.forEach(function (s) { if (s.rid && RX[s.rid] && RX[s.rid].batch) bc[s.rid] = (bc[s.rid] || 0) + 1; }); });
    var batch = Object.keys(bc).map(function (id) { return { rid: id, n: bc[id] }; });
    var usados = {}; dias.forEach(function (dd) { dd.slots.forEach(function (s) { if (s.rid && RX[s.rid] && !s.cambiado) usados[RX[s.rid].base || s.rid] = 1; }); });
    return { ws: ws, dias: dias, batch: batch, usados: Object.keys(usados), usadosAntes: pw ? pw.usados : [] };
  }

  /* ---------- COMPRA ---------- */
  function especias(r) {
    if (!r || !r.p || typeof ESPECIAS === "undefined") return [];
    var t = r.p.map(function (p) { return p[0]; }).join(" \n ").toLowerCase();
    return ESPECIAS.filter(function (e) { return e[3].test(t); });
  }
  var COMIDAN = { desayuno: "desayuno", bocata: "media mañana", comida: "comida", merienda: "merienda", postflag: "al salir del flag", cena: "cena", mochila: "partido" };
  function paraTxt(usos) {   // "viernes (merienda)" · "lunes y jueves (comida)" · "en 9 comidas"
    if (usos.length > 4) return "en " + usos.length + " comidas de la semana";
    var por = {}, orden = [];
    usos.forEach(function (u) { var k = COMIDAN[u.k] || u.k; if (!por[k]) { por[k] = []; orden.push(k); } if (por[k].indexOf(u.dia) < 0) por[k].push(u.dia); });
    return orden.map(function (k) { var ds = por[k]; return (ds.length > 1 ? ds.slice(0, -1).join(", ") + " y " + ds[ds.length - 1] : ds[0]) + " (" + k + ")"; }).join(" · ");
  }
  function compra(week) {
    var tot = {}, esp = {}, usos = {};
    week.dias.forEach(function (d) { d.slots.forEach(function (s) {
      if (!s.rid || s.libre) return; var r = RX[s.rid]; if (!r) return;
      r.i.forEach(function (it) { tot[it[0]] = (tot[it[0]] || 0) + it[1]; (usos[it[0]] = usos[it[0]] || []).push({ dia: DIAS[wday(d.date)], k: s.k }); });
      especias(r).forEach(function (e) { (esp[e[0]] = esp[e[0]] || {})[r.base || s.rid] = 1; });
    }); });
    var items = Object.keys(tot).map(function (k) { var g = ING[k]; return { key: k, q: tot[k], txt: compraTxt(k, tot[k]), nombre: g[0], cat: g[6], aho: g[7], mer: g[8], para: paraTxt(usos[k]) }; });
    if (typeof ESPECIAS !== "undefined") ESPECIAS.forEach(function (e) {
      if (!esp[e[0]]) return; var n = Object.keys(esp[e[0]]).length;
      items.push({ key: e[0], q: n, txt: "en " + n + (n === 1 ? " receta" : " recetas"), nombre: e[1], cat: "especias", aho: e[4], mer: e[5] });
    });
    var orden = {}; CATS_COMPRA.forEach(function (c, i) { orden[c[0]] = i; });
    items.sort(function (a, b) { return orden[a.cat] - orden[b.cat] || a.nombre.localeCompare(b.nombre, "es"); });
    return items;
  }
  /* ---------- AL VOLVER DE LA COMPRA ---------- */
  // carne cruda: [días que aguanta en la nevera, palabras con que la nombran los pasos, corte si los pasos no lo dicen]
  var CARNE = {
    pollo: [2, /pollo|pechuga|filete/, "en filetes, como vienen"],
    pechuga: [2, /pollo|pechuga/, "entera, sin cortar"],
    contramuslo: [2, /contramuslo|pollo/, "en trozos de 3 cm"],
    picada: [2, null, "aplastada fina dentro de la bolsa (así se descongela antes)"],
    ternera: [2, null, "aplastada fina dentro de la bolsa (así se descongela antes)"],
    salchi: [2, null, "enteras"],
    filete: [3, /ternera|filete/, "en filetes, como vienen"],
    lomo: [3, /lomo/, "en filetes, como vienen"],
    solomillo: [3, /solomillo/, "entero"],
    ternguiso: [3, /ternera|carne/, "en tacos, como vienen"]
  };
  var CORTE_RX = /(entera|entero|en libro|medallones|tacos|tiras|dados|daditos|trozos)( muy finas| finas| finos| gordos)?( de [\d,]+(?:-[\d,]+)? cm)?/;
  function corte(r, key) {
    var c = CARNE[key]; if (!c[1]) return c[2];
    var fr = r.p.map(function (p) { return p[0]; }).join(". ").toLowerCase().split(/[.;:]\s+/);
    for (var i = 0; i < fr.length; i++) {
      if (!c[1].test(fr[i]) || /c[oó]rtal[oa]s?\b|desm[ií]gal/.test(fr[i])) continue;   // lo que se corta ya hecho no cuenta
      var m = CORTE_RX.exec(fr[i]); if (!m) continue;
      if (m[1] === "entera") return "entera, sin cortar";
      if (m[1] === "entero") return "entero";
      if (m[1] === "en libro") return "entera o en filetes gordos (la abrirás en libro)";
      return "en " + m[1] + (m[2] || "") + (m[3] || "");
    }
    return c[2];
  }
  var DIA_COMPRA = { vie: -3, sab: -2, dom: -1 };
  function alGuardar(week, dia) {
    var d0 = add(week.ws, DIA_COMPRA[dia] != null ? DIA_COMPRA[dia] : -3), bolsas = {}, pan = [];
    week.dias.forEach(function (dd, di) { dd.slots.forEach(function (s) {
      if (!s.rid || s.libre) return; var r = RX[s.rid]; if (!r) return;
      // lo que se cocina el domingo, ese día; el bocata, la noche antes; lo demás, el mismo día
      var cocina = di < 5 && r.batch ? add(week.ws, -1) : s.k === "bocata" ? add(dd.date, -1) : dd.date;
      r.i.forEach(function (it) {
        if (it[0] === "pan") pan.push({ g: it[1], dia: dd.date });
        if (!CARNE[it[0]]) return;
        var ct = corte(r, it[0]), id = r.base || s.rid, k = it[0] + "|" + cocina + "|" + id + "|" + ct;
        if (!bolsas[k]) bolsas[k] = { key: it[0], nombre: ING[it[0]][7], g: 0, corte: ct, dia: cocina, receta: RX[id].n, raciones: 0, bocata: s.k === "bocata" ? dd.date : null };
        bolsas[k].g += it[1]; bolsas[k].raciones++;
      });
    }); });
    var congelar = [], nevera = [];
    Object.keys(bolsas).forEach(function (k) { var b = bolsas[k]; b.antes = add(b.dia, -1); (diff(d0, b.dia) <= CARNE[b.key][0] ? nevera : congelar).push(b); });
    var ord = function (a, b) { return a.nombre.localeCompare(b.nombre, "es") || (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : 0); };
    congelar.sort(ord); nevera.sort(ord);
    var panFuera = {}, panCong = {};   // pan: lo de ese día y el siguiente, fuera; el resto, congelado en trozos
    pan.forEach(function (p) { var t = diff(d0, p.dia) <= 1 ? panFuera : panCong; t[p.g] = (t[p.g] || 0) + 1; });
    return { d0: d0, congelar: congelar, nevera: nevera, panFuera: panFuera, panCong: panCong };
  }

  /* Despensa y especias: se da por hecho que están en casa; ella desmarca lo que se acaba. */
  function enCasa(cat) { return cat === "despensa" || cat === "especias"; }
  function whatsapp(items, tengo, falta, ws) {
    var lines = ["Compra Ahorramás · semana del " + fmt(ws)];
    items.forEach(function (it) {
      var have = enCasa(it.cat) ? !falta[it.key] : !!tengo[it.key];
      if (!have) lines.push("- " + it.nombre + (it.cat === "especias" ? "" : ": " + it.txt));
    });
    return lines.join("\n");
  }

  /* ---------- REGLA ---------- */
  function regla(entries, hoy) {
    hoy = hoy || today();
    var dates = Object.keys(entries).filter(function (d) { return entries[d] && entries[d].tipo; }).sort();
    function build(dur) {
      var eps = [], cur = null;
      dates.forEach(function (d) {
        var t = entries[d].tipo;
        if (cur) {
          var end = cur.fin ? add(cur.fin, -1) : (cur.last > add(cur.start, dur - 1) ? cur.last : add(cur.start, dur - 1));
          if (t === "fin" && !cur.fin && diff(cur.start, d) >= 1 && diff(end, d) <= 3) { cur.fin = d; return; }
          if ((t === "sangrado" || t === "perdidas") && diff(end, d) <= 2 && !cur.fin) { if (d > cur.last) cur.last = d; return; }
          if ((t === "sangrado" || t === "perdidas") && cur.fin && diff(cur.fin, d) <= 1 && diff(cur.fin, d) >= 0) { cur.fin = null; cur.last = d; return; }
        }
        if (t === "sangrado") { cur = { start: d, last: d, fin: null }; eps.push(cur); }
      });
      eps.forEach(function (e) {
        e.end = e.fin ? add(e.fin, -1) : (e.last > add(e.start, dur - 1) ? e.last : add(e.start, dur - 1));
        e.len = diff(e.start, e.end) + 1; e.sabida = !!e.fin || e.last > add(e.start, dur - 1) || diff(e.end, hoy) > 0;
      });
      return eps;
    }
    var eps = build(5);
    var lens = eps.filter(function (e) { return e.fin || e.last !== e.start; }).map(function (e) { return e.fin ? diff(e.start, e.fin) : diff(e.start, e.last) + 1; });
    var dur = lens.length ? Math.round(lens.reduce(function (a, b) { return a + b; }, 0) / lens.length) : 5;
    dur = Math.max(3, Math.min(8, dur));
    eps = build(dur);
    var ciclos = [];
    for (var i = 1; i < eps.length; i++) { var c = diff(eps[i - 1].start, eps[i].start); if (c >= 15 && c <= 60) ciclos.push(c); }
    var ciclo = ciclos.length ? Math.round(ciclos.reduce(function (a, b) { return a + b; }, 0) / ciclos.length) : 28;
    var sd = 0; if (ciclos.length > 1) { var m = ciclos.reduce(function (a, b) { return a + b; }, 0) / ciclos.length; sd = Math.sqrt(ciclos.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / ciclos.length); }
    var margen = Math.max(2, Math.round(sd));
    var dia = {};
    eps.forEach(function (e) { for (var d = e.start; d <= e.end; d = add(d, 1)) { var x = entries[d]; dia[d] = x && x.tipo === "perdidas" ? "perd" : x && x.tipo === "sangrado" ? "reg" : "auto"; } });
    dates.forEach(function (d) { if (!dia[d] && entries[d].tipo === "perdidas") dia[d] = "perd"; });
    var next = null, last = eps[eps.length - 1];
    if (last) {
      var ns = add(last.start, ciclo); while (ns <= last.end) ns = add(ns, ciclo);
      next = { start: ns, min: add(ns, -margen), max: add(ns, margen) };
      for (var k = 0; k < 3; k++) { var s0 = add(ns, ciclo * k); for (var j = 0; j < dur; j++) { var dd = add(s0, j); if (!dia[dd] && dd > last.end) dia[dd] = "pred"; } }
    }
    var activa = last && hoy >= last.start && hoy <= last.end && !last.fin ? last : null;
    return { eps: eps, dur: dur, ciclo: ciclo, ciclosN: ciclos.length, margen: margen, next: next, dia: dia, activa: activa };
  }
  function fase(R, date) {
    if (!R) return ""; var st = R.dia[date];
    if (st === "reg" || st === "auto") return "regla";
    if (R.next && diff(date, R.next.start) >= 0 && diff(date, R.next.start) <= 7) return "premenstrual";
    for (var i = 0; i < R.eps.length; i++) { var dd = diff(date, R.eps[i].start); if (dd >= 1 && dd <= 7) return "premenstrual"; }
    return "";
  }

  /* ---------- ENTRENOS ---------- */
  function ordenE(a, b) { return (a.fecha + (a.hora || "")) < (b.fecha + (b.hora || "")) ? 1 : -1; }
  function gyms(list) { return list.filter(function (e) { return e.tipo === "gym"; }).sort(ordenE); }
  function nextDia(list) { var g = gyms(list); return g.length && g[0].dia === "A" ? "B" : "A"; }
  function lastSets(list, exId, exceptId) {
    var g = gyms(list);
    for (var i = 0; i < g.length; i++) { if (g[i]._id === exceptId) continue; var ex = (g[i].ej || []).filter(function (x) { return x.id === exId; })[0]; if (ex && ex.series && ex.series.length) return { fecha: g[i].fecha, series: ex.series }; }
    return null;
  }
  function pista(ex, last) {
    if (!last) return "Primera vez: empieza con " + (ex.u === "kg" ? ex.ini + " kg" : ex.u === "s" ? ex.ini + " s" : "la goma más ancha") + ".";
    var ok = last.series.length >= ex.s && last.series.every(function (s) { return (+s.reps || 0) >= ex.rmax; });
    if (!ok) return "Mantén lo de la última vez hasta que salgan todas en " + ex.rmax + ".";
    if (ex.u === "kg") { var kg = Math.max.apply(null, last.series.map(function (s) { return +s.kg || 0; })); return "La última vez hiciste todas en lo alto: sube a " + (Math.round((kg + ex.inc) * 10) / 10 + "").replace(".", ",") + " kg."; }
    if (ex.u === "s") return "Súbelo a " + (ex.rmax + ex.inc) + " s.";
    return "Prueba con una goma más fina o una repetición más.";
  }
  function runHora(list) {
    var h = list.filter(function (e) { return e.tipo === "carrera" && e.hora; }).map(function (e) { return hm(e.hora); }).sort(function (a, b) { return a - b; });
    if (!h.length) return "16:30"; return hstr(Math.round(h[Math.floor(h.length / 2)] / 5) * 5);
  }
  function ritmo(min, km) { if (!min || !km) return ""; var s = Math.round(min * 60 / km); return Math.floor(s / 60) + ":" + pad(s % 60) + " min/km"; }
  function horasSueno(a, b) { if (!a || !b) return 0; var m = hm(b) - hm(a); if (m <= 0) m += 1440; return Math.round(m / 6) / 10; }
  function hace4(medidas, date) {
    var best = null; medidas.forEach(function (m) { var d = diff(m.fecha, date); if (d >= 21 && d <= 35 && (!best || Math.abs(d - 28) < Math.abs(diff(best.fecha, date) - 28))) best = m; });
    return best;
  }
  function vasosObjetivo(tipo) { return 8 + (tipo === "gym" || tipo === "flag" ? 2 : 0) + (tipo === "partido" ? 3 : 0); }

  return { pad: pad, ds: ds, pd: pd, add: add, diff: diff, wday: wday, wstart: wstart, today: today, fmt: fmt, fmtLargo: fmtLargo, hm: hm, hstr: hstr,
    DIAS: DIAS, DCORTO: DCORTO, MESES: MESES, RX: RX, panVar: panVar, conPanVar: conPanVar, macros: macros, qtyTxt: qtyTxt, nfmt: nfmt, tipoDia: tipoDia, genWeek: genWeek, compra: compra, whatsapp: whatsapp, especias: especias, enCasa: enCasa, alGuardar: alGuardar, corte: corte,
    regla: regla, fase: fase, gyms: gyms, nextDia: nextDia, lastSets: lastSets, pista: pista, runHora: runHora, ritmo: ritmo, horasSueno: horasSueno, hace4: hace4,
    vasosObjetivo: vasosObjetivo, ordenE: ordenE };
})();
if (typeof module !== "undefined") module.exports = L;
