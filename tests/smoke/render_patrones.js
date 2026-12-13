#!/usr/bin/env node
/* Smoke de la v75 (spec77 B4): dibuja la vista «PATRONES» (Cuentas → Patrones) a 390 px (iPhone) y a 1200 px (Mac) con la vista
   REAL (vistaPatrones → patronesCalcular → htmlVistaPatrones) sobre un libro de fills INVENTADO (octubre → diciembre 2026, cuatro
   cuentas, con promedios a la baja, vencidos y señales) y el CSS real de index.html. Ningún dato real. El módulo ENTERO
   (app/main.js) se evalúa en un DOM de juguete con un Supabase falso: ninguna llamada de red, ni a Supabase ni a ningún bróker.
   «Ocultar pérdidas» va ENCENDIDO (plan_usuario.ocultar_perdidas) para ver la línea fija y que Patrones sigue contando las
   perdedoras. También pinta el simulador con «Tu plan» y la lista de la cola abierta, y el caso con pocos viajes.
   Escribe tests/smoke/patrones_v75.html (todos los bloques) y, para las capturas, patrones_v75_390.html y patrones_v75_1200.html.
   Uso: node tests/smoke/render_patrones.js app/main.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const RUTA = process.argv[2] || path.join(__dirname, '..', '..', 'app', 'main.js');
const FUENTE = fs.readFileSync(RUTA, 'utf8');
const INDEX = fs.readFileSync(path.join(path.dirname(RUTA), '..', 'index.html'), 'utf8');
const SALIDA = path.join(__dirname, 'patrones_v75.html');
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---- datos INVENTADOS con la forma exacta de la base (octubre → diciembre 2026) ----
let semilla = 75;
const azar = () => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648; };   // determinista
const ymdNY = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(iso));
let id = 0;
const F = (broker, symbol, direccion, strike, expiracion, lado, contratos, precio, at, comision) => ({ id: ++id, user_id: 'u', broker, clave_ext: broker[0] + id, symbol, direccion, strike, expiracion, lado, contratos,
  precio: Math.round(precio * 100) / 100, comision: comision || 0, ejecutado_at: at, fecha_ny: ymdNY(at), origen: (broker === 'tasty' || broker === 'moomoo') ? 'worker' : 'dispositivo' });
const SIMS = [['TSLA', 430, 1.8], ['SPY', 680, 1.2], ['NVDA', 185, 0.9], ['AAPL', 240, 1.1], ['QQQ', 610, 1.5]];
const BROKERS = ['moomoo', 'moomoo', 'moomoo', 'etrade', 'etrade', 'schwab', 'tasty'];
const FILLS = [], SENALES = [];
const dias = [];
for (let d = new Date('2026-10-01T12:00:00Z'); d <= new Date('2026-12-11T12:00:00Z'); d = new Date(d.getTime() + 86400000)) {
  const w = d.getUTCDay(); if (w !== 0 && w !== 6) dias.push(d.toISOString().slice(0, 10));
}
// las horas en ET (EDT hasta el 1-nov: UTC−4; después EST: UTC−5)
const instante = (dia, minNY) => { const off = dia < '2026-11-02' ? 4 : 5; return new Date(Date.parse(dia + 'T00:00:00Z') + (minNY + off * 60) * 60000).toISOString(); };
const sumarDias = (dia, n) => new Date(Date.parse(dia + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
let k = 0;
dias.forEach((dia, i) => {
  const nViajes = 1 + Math.floor(azar() * 3);                     // 1–3 viajes al día
  let minuto = 570 + Math.floor(azar() * 25);                     // desde 9:30
  for (let j = 0; j < nViajes; j++, k++) {
    const [sym, base, prima0] = SIMS[Math.floor(azar() * SIMS.length)];
    const dir = azar() < 0.62 ? 'CALL' : 'PUT', broker = BROKERS[Math.floor(azar() * BROKERS.length)];
    const dte = azar() < 0.45 ? 0 : azar() < 0.7 ? 1 : 3;
    const exp = sumarDias(dia, dte), strike = base + Math.round((azar() - 0.5) * 20);
    const prima = Math.max(0.2, prima0 * (0.4 + azar() * 1.6)), q = 1 + Math.floor(azar() * (azar() < 0.15 ? 30 : 8));
    const com = broker === 'etrade' ? 0.65 * q : broker === 'moomoo' ? 0.7 * q : 0;
    const ent = instante(dia, minuto);
    FILLS.push(F(broker, sym, dir, strike, exp, 'compra', q, prima, ent, com));
    // cada 9.º viaje promedia a la baja (otra compra 6 min después, más barata)
    let qT = q, costo = prima * q;
    if (k % 9 === 4) { const p2 = prima * 0.78, q2 = q; FILLS.push(F(broker, sym, dir, strike, exp, 'compra', q2, p2, instante(dia, minuto + 6), broker === 'etrade' ? 0.65 * q2 : broker === 'moomoo' ? 0.7 * q2 : 0)); qT += q2; costo += p2 * q2; }
    const media = costo / qT;
    const r = azar();
    const mov = r < 0.58 ? 0.06 + azar() * 0.25 : r < 0.93 ? -(0.1 + azar() * 0.55) : null;   // ~58 % ganan; ~7 % vencen sin venderse
    const dur = 2 + Math.floor(azar() * (mov != null && mov < 0 ? 70 : 20));
    if (mov == null) {
      if (broker === 'etrade') FILLS.push(F(broker, sym, dir, strike, exp, 'vencimiento', qT, 0, instante(exp, 0), 0));   // E*TRADE lo reporta; los demás se deducen
    } else FILLS.push(F(broker, sym, dir, strike, exp, 'venta', qT, Math.max(0.01, media * (1 + mov)), instante(dia, Math.min(minuto + dur, 955)), com));
    // una señal de la Mesa para algunos viajes (a veces en la dirección contraria)
    if (azar() < 0.22) SENALES.push({ id: SENALES.length + 1, symbol: sym, estrategia_id: 'E1', direccion: azar() < 0.8 ? dir : (dir === 'CALL' ? 'PUT' : 'CALL'), fecha_ny: dia, creado_at: instante(dia, minuto - 4) });
    minuto += 35 + Math.floor(azar() * 90);
  }
});
const TICKERS_CAT = SIMS.map(([s], i) => ({ symbol: s, nombre: s, rol: 'operable', activo: true, orden: i + 1 }));
const PLAN = { user_id: 'u', plan: 'PLAN_10', ocultar_perdidas: true };
const DATOS = { fills: FILLS, posiciones: [], broker_trades: [], cuenta_snapshots: [], notas: [], tickers: TICKERS_CAT, posiciones_broker: [], ordenes: [], senales: SENALES, ticker_estado: [], worker_heartbeat: [], plan_usuario: [PLAN] };

// ---- DOM de juguete: los nodos por selector persisten (para leer #vista.innerHTML) ----
const nodos = {};
const nodo = () => ({ innerHTML: '', textContent: '', className: '', style: {}, dataset: {}, value: '',
  classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
  addEventListener() {}, appendChild() {}, remove() {}, querySelector() { return null; }, querySelectorAll() { return []; },
  setAttribute() {}, getAttribute() { return null; }, closest() { return null; }, focus() {}, scrollIntoView() {}, forEach() {} });
const almacen = {};
const canal = { on() { return canal; }, subscribe() { return canal; } };
const lecturas = [];
const consulta = (tabla) => { const q = { uno: false }; ['select', 'eq', 'in', 'not', 'like', 'order', 'limit', 'range', 'lt', 'gt', 'gte', 'lte', 'neq', 'is', 'insert', 'update', 'upsert', 'delete'].forEach(k => { q[k] = () => q; });
  q.maybeSingle = q.single = () => { q.uno = true; return q; };
  q.then = (f, g) => { lecturas.push(tabla); const d = DATOS[tabla] || []; return Promise.resolve({ data: q.uno ? (d[0] || null) : d, error: null }).then(f, g); }; return q; };
const win = { MESA2: { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'k', PROXY_URL: 'https://proxy' },
  supabase: { createClient: () => ({ from: consulta, channel: () => canal, auth: { onAuthStateChange() {}, getSession: () => Promise.resolve({ data: { session: null } }) } }) },
  localStorage: { getItem: (k) => (k in almacen ? almacen[k] : null), setItem: (k, v) => { almacen[k] = String(v); }, removeItem: (k) => { delete almacen[k]; } },
  addEventListener() {}, location: { hash: '#/cuentas', reload() {} }, Intl, Date, Math, JSON, Promise,
  setTimeout, setInterval: () => 0, clearInterval() {}, console, fetch: () => Promise.reject(new Error('sin red')),
  navigator: { serviceWorker: { register: () => Promise.resolve(), addEventListener() {} } },
  document: { querySelector: (s) => (nodos[s] = nodos[s] || nodo()), querySelectorAll: () => [], createElement: () => nodo(), addEventListener() {}, body: nodo(), visibilityState: 'visible', currentScript: { src: './app/main.js?v=75' } } };
win.window = win;
vm.createContext(win);
vm.runInContext(FUENTE, win, { filename: 'main.js' });
const ev = (t) => vm.runInContext(t, win);
ev("sesionActiva = { user: { id: 'u', email: 'prueba@ejemplo.com' } }");

(async () => {
  const vista = () => nodos['#vista'].innerHTML;
  ev("TICKERS = tickersOperables(" + JSON.stringify(TICKERS_CAT) + ", TICKERS_RESPALDO)");
  ev("localStorage.setItem('mz_cuentas_vista', 'patrones'); _cuentasVista = cuentasVistaNormalizar(localStorage.getItem('mz_cuentas_vista'))");
  await ev('vistaCuentas()');
  const todo = vista();
  ev("MZ.patronesTuPlan(); MZ.patronesCola();");
  const conPlan = vista();
  ev("MZ.patronesCola(); MZ.patronesSim('tamano', 'fijo')");
  const fijo = vista();
  ev("MZ.patronesSim('tamano', 'real'); MZ.patronesSim('corte', null); MZ.patronesSim('toma', null)");
  ev("localStorage.setItem('mz_diario_periodo', JSON.stringify({ modo: 'semanas', vals: ['2026-12-07'] }))");
  await ev('vistaPatrones(true)');
  const pocos = vista();
  ev("localStorage.removeItem('mz_diario_periodo')");
  const errores = [];
  [todo, conPlan, fijo, pocos].forEach((h, i) => { if (!/data-b="balanza"/.test(h)) errores.push('pintado ' + i + ' sin la balanza'); if (/undefined|NaN/.test(h.replace(/<svg[\s\S]*?<\/svg>/g, ''))) errores.push('pintado ' + i + ' con undefined/NaN'); });
  if (errores.length) { console.error('FALLA render: ' + errores.join(' · ')); process.exit(1); }

  const BLOQUES = [
    ['iPhone · 390 px', 'Cuentas → Patrones · todo el historial', 'La vista REAL (vistaPatrones) sobre un libro de fills inventado, con «Ocultar pérdidas» ENCENDIDO: la línea fija arriba y los números con todas las operaciones. Los bloques en el orden de la spec, uno debajo de otro; las tablas se desplazan de lado dentro de su tarjeta si no caben.', todo, 390, ''],
    ['Mac · 1200 px', 'Cuentas → Patrones · todo el historial', 'La misma vista con el envoltorio ancho (#app.ancho): la balanza a lo ancho en cuatro columnas, los bloques de dos en dos, los desgloses en rejilla y el simulador a lo ancho.', todo, 1200, 'ancho'],
    ['iPhone · 390 px', 'Simulador con «Tu plan» y la cola abierta', 'Tras tocar «Tu plan» (−20 % / +10 % del Plan 10%) y «Ver los N»: la advertencia sigue a la vista.', conPlan.slice(conPlan.indexOf('data-b="cola"') - 30), 390, ''],
    ['iPhone · 390 px', 'Simulador con el mismo costo en todas', '«mismo costo en todas»: cada viaje escalado a la mediana del costo de entrada.', fijo.slice(fijo.indexOf('id="patrSim"') - 40), 390, ''],
    ['iPhone · 390 px', 'Una semana elegida (pocos viajes)', 'Con menos de 30 viajes, el aviso arriba; sin intervalos con menos de 5 días.', pocos.split('data-b="cola"')[0], 390, ''],
  ];
  const css = (/<style>([\s\S]*?)<\/style>/.exec(INDEX) || [, ''])[1];
  const pagina = (titulo, bloques) => `<!doctype html>
<html lang="es" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<style>${css}</style>
<style>
  body{padding:22px 18px 60px}
  .tablero{display:flex;flex-direction:column;gap:30px;align-items:flex-start;max-width:none}
  .caso{flex:none}
  .caso > h2{font-family:'Newsreader',Georgia,serif;font-size:17px;font-weight:600;margin:0 0 3px;color:var(--tx)}
  .caso > p{margin:0 0 9px;color:var(--tx2);font-size:11.5px;line-height:1.5;max-width:900px}
  .marco{background:var(--bg);border:1px solid var(--line);border-radius:18px;padding:10px 16px 18px;display:flex;flex-direction:column;gap:11px;box-sizing:border-box}
  .marco.ancho{padding:10px 24px 18px}
  .cab{font-family:'Newsreader',Georgia,serif;font-size:21px;color:var(--tx);margin:2px 0 0}
  .nota{max-width:1240px;margin:0 0 20px;color:var(--tx2);font-size:12.5px;line-height:1.55}
  .nota b{color:var(--tx)}
</style></head><body>
<h1 style="font-family:'Newsreader',Georgia,serif;font-weight:600;font-size:26px;margin:0 0 6px">Mesa de Mercado 2.0 · v75 · PATRONES</h1>
<p class="nota">Dibujado evaluando <b>app/main.js entero</b> en un DOM de juguete con un Supabase falso (libro de fills <b>inventado</b>, octubre → diciembre 2026) y el CSS real de <code>index.html</code>. Tema oscuro; sin fuentes externas ni ninguna llamada de red. Nada en este camino arma ni envía órdenes.</p>
<div class="tablero">
${bloques.map(([anchoTxt, t, d, h, w, cls]) => `  <section class="caso" style="width:${w}px"><h2>${esc(anchoTxt)} · ${esc(t)}</h2><p>${esc(d)}</p>
    <div class="marco ${cls}" style="width:${w}px"><div class="cab">Cuentas y diario</div>${h}</div></section>`).join('\n')}
</div></body></html>`;
  fs.writeFileSync(SALIDA, pagina('Mesa 2.0 · v75 · PATRONES · 390 y 1200 px', BLOQUES));
  fs.writeFileSync(path.join(__dirname, 'patrones_v75_390.html'), pagina('Mesa 2.0 · v75 · PATRONES · 390 px', [BLOQUES[0]]));
  fs.writeFileSync(path.join(__dirname, 'patrones_v75_1200.html'), pagina('Mesa 2.0 · v75 · PATRONES · 1200 px', [BLOQUES[1]]));
  console.log('escrito ' + SALIDA + ' (' + BLOQUES.length + ' bloques) + patrones_v75_390.html + patrones_v75_1200.html');
  console.log('· fills inventados: ' + FILLS.length + ' · señales: ' + SENALES.length + ' · lecturas: ' + [...new Set(lecturas)].join(', '));
  const txt = (h) => h.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const t = txt(todo);
  const trozo = (marca, n) => { const i = t.indexOf(marca); return i < 0 ? '(no está: ' + marca + ')' : t.slice(i, i + n); };
  console.log('· ' + trozo('Patrones cuenta', 80));
  console.log('· ' + trozo('La balanza', 700));
  console.log('· ' + trozo('Prueba otra salida', 260));
  console.log('· orden: ' + (todo.match(/data-b="[a-z]+"/g) || []).join(' '));
})().catch(e => { console.error('FALLA render: ' + (e && e.stack || e)); process.exit(1); });
