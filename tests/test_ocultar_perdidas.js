#!/usr/bin/env node
/* Pruebas de la v73 · «saca de la mesa todas las operaciones con perdida» → «ocultar perdidas», «todo» (Andrés, jueves
   26-nov-2026, Acción de Gracias, mercado cerrado). Un interruptor que NO borra nada:
     1. diarioSinPerdidas (PURA): fuera los VIAJES con pnl < 0 (uno en $0 se queda), sus tramos (por referencia, también los
        que cerraron otro día) y sus ejecuciones; un viaje ganador con un tramo perdedor se queda entero; los tramos de un
        viaje aún abierto se quedan; cuántos y cuánto se ocultó.
     2. idsTramoCuentas / mapaEjecucionesPerdida (PURAS): se casa por EJECUCIÓN (moomoo: los deals de su clave_ext;
        E*TRADE: raw {abre, cierra}); v73 rev: también cuando el worker empareja las ventas del mismo segundo distinto que el Diario;
        Schwab, tasty y fichas a mano sin clave.
     3. Cuentas: unirOperaciones con TRES argumentos da exactamente lo de la v72 (Disciplina, cupos, Copiloto, Informe); con el
        4º quita las idas y vueltas de los viajes con pérdida DESPUÉS de filasEtradeVigentes; cuentasSinPerdidas juzga por
        operación entera lo que no se casa con el Diario y se lleva la ficha a mano que iba fundida con un grupo que se fue.
        Un grupo del día MIXTO (re-entrada en el mismo contrato) queda con lo ganado, igual que el Diario.
     4. La preferencia: plan_usuario.ocultar_perdidas (personal, en todos los equipos), con el valor recién tocado mandando
        mientras se escribe; sin fila o con la de otro usuario, apagado. El error sin la sql 0026 lo dice (no culpa a la 0012).
     5. El toque (ocultarPerdidasCambiar): repinta al instante, escribe en cola, y si falla vuelve y lo avisa.
     6. La línea bajo el selector: apagado, el enlace; encendido, una tarjeta que SIEMPRE dice que hay pérdidas ocultas.
     7. Lo que DECIDE o AVISA no se entera: cupos de órdenes, Disciplina, Copiloto, Informe, el libro y el FIFO no leen el
        interruptor; la única llamada con el 4º argumento es la de vistaCuentasSaldos; el Diario deja abiertos, huérfanas,
        cuadre con el bróker y «Calcular limit» con el libro entero y calla la nota de cuadre con Cuentas.
     8. window.MZ.ocultarPerdidas existe (módulo entero).
   Funciones REALES del fuente (casa_pruebas.js) y, para la no regresión de unirOperaciones, las de la v72 (git show ae11b31).
   Datos de juguete: ni una cifra real. No toca la red, ni Supabase, ni ningún bróker.
   Uso: node test_ocultar_perdidas.js mesa-2-app/app/main.js */
'use strict';
const path = require('path');
const { execFileSync } = require('child_process');
const casa = require(path.join(__dirname, 'casa_pruebas.js'));
const C = casa(process.argv[2], 'test_ocultar_perdidas.js');
const { assert, igual, extraer, construir, ymdNY } = C;

const HOY = '2026-11-25';
const hoyNY = () => HOY;
const existe = (n) => { try { extraer(n); return true; } catch (_) { return false; } };
const existeConst = (n) => new RegExp('^(?:const|let|var) ' + n + '\\s*=', 'm').test(C.FUENTE);

const NUEVAS = ['diarioSinPerdidas', 'idsTramoCuentas', 'mapaEjecucionesPerdida', 'esPerdidaCuentas', 'cuentasSinPerdidas', 'lineaOcultarPerdidas',
  'ocultarPerdidasActivo', 'ocultarPerdidasCambiar'];
const faltan = NUEVAS.filter(n => !existe(n));
NUEVAS.forEach(n => assert(!faltan.includes(n), `existe function ${n} en el fuente`));
if (faltan.length) C.resumen();

const NOMBRES = ['unirOperaciones', 'mismoSimbolo', 'normSimboloSenal', 'filasEtradeVigentes', 'fillsEtradeVigentes', 'tipoFillEtrade', 'claveFill', 'claveContrato', 'instanteVencimiento',
  'vencimientoMoomoo', 'filasMoomooVencimiento', 'filasMoomooNetas', 'filasSchwabVencimiento', 'cerradasDesde', 'aportePeriodoCuentas', 'resumenPeriodo',
  'emparejarFillsFIFO', 'cuentaFill', 'viajeDe', 'operacionCerrada', 'parteComision', 'durMin', 'diaADia', 'diasEntre', 'fillSoloVencimiento',
  'spotDeFill', 'peorFuenteSpot', 'sinHoraIso', 'horaNY', 'marcarLotesAbiertosCuentas',
  'diarioSinPerdidas', 'idsTramoCuentas', 'mapaEjecucionesPerdida', 'esPerdidaCuentas', 'cuentasSinPerdidas', 'lineaOcultarPerdidas'].filter(existe);
const CONSTS = ['ET_PROV_ANTES_MS', 'ET_PROV_DESPUES_MS', 'ET_TIPO_PROVISIONAL', 'DIARIO_LADOS_SALIDA', 'FUENTES_SPOT', 'dineroD', 'nOps', 'esc'].filter(existeConst);
const K = construir(NOMBRES, { ymdNY, hoyNY }, { consts: CONSTS });
const r2 = (n) => Math.round(n * 100) / 100;
const copia = (x) => JSON.parse(JSON.stringify(x));

// ---------- el libro de juguete ----------
let seq = 0;
const FL = (broker, lado, contratos, precio, at, op) => {
  const o = op || {};
  return { id: ++seq, broker, clave_ext: o.clave, symbol: o.symbol || 'SPY', direccion: o.dir || 'CALL', strike: o.strike || 600,
    expiracion: o.exp || '2026-12-18', lado, contratos, precio, comision: 0, ejecutado_at: at, fecha_ny: ymdNY(at), origen: 'prueba',
    cuenta: broker === 'moomoo' ? '283***520' : null, cuenta_tipo: broker === 'moomoo' ? 'CASH' : null, crudo: {} };
};
const D1 = '2026-11-23', D2 = '2026-11-24', D3 = '2026-11-25';
const at = (d, hm) => `${d}T${hm}:00-05:00`;
const fills = [
  // A: moomoo SPY 600C, pierde −100 (2 × (0.50 − 1.00) × 100)
  FL('moomoo', 'compra', 2, 1.00, at(D1, '10:00'), { clave: 'k1' }), FL('moomoo', 'venta', 2, 0.50, at(D1, '10:30'), { clave: 'k2' }),
  // A2: el MISMO contrato y día, gana +200 (re-entrada: en Cuentas es el mismo grupo que A)
  FL('moomoo', 'compra', 1, 1.00, at(D1, '11:00'), { clave: 'k8' }), FL('moomoo', 'venta', 1, 3.00, at(D1, '11:30'), { clave: 'k9' }),
  // B: moomoo SPY 601C, gana +80 con un tramo en pérdida otro día (−20 el D1, +100 el D2)
  FL('moomoo', 'compra', 2, 1.00, at(D1, '12:00'), { clave: 'k3', strike: 601 }), FL('moomoo', 'venta', 1, 0.80, at(D1, '12:30'), { clave: 'k4', strike: 601 }),
  FL('moomoo', 'venta', 1, 2.00, at(D2, '10:00'), { clave: 'k5', strike: 601 }),
  // C: E*TRADE QQQ 500P en $0 (se queda)
  FL('etrade', 'compra', 1, 1.00, at(D2, '11:00'), { clave: 'e1', symbol: 'QQQ', dir: 'PUT', strike: 500 }), FL('etrade', 'venta', 1, 1.00, at(D2, '11:30'), { clave: 'e2', symbol: 'QQQ', dir: 'PUT', strike: 500 }),
  // D: moomoo TSLA 400C AÚN ABIERTO con un tramo en pérdida (−50): no es una operación cerrada
  FL('moomoo', 'compra', 2, 1.00, at(D3, '10:00'), { clave: 'k6', symbol: 'TSLA', strike: 400 }), FL('moomoo', 'venta', 1, 0.50, at(D3, '10:30'), { clave: 'k7', symbol: 'TSLA', strike: 400 }),
  // E: E*TRADE QQQ 510C, pierde −100
  FL('etrade', 'compra', 1, 2.00, at(D2, '12:00'), { clave: 'e3', symbol: 'QQQ', strike: 510 }), FL('etrade', 'venta', 1, 1.00, at(D2, '12:30'), { clave: 'e4', symbol: 'QQQ', strike: 510 }),
  // G: moomoo NVDA 200C, pierde −40; tiene una ficha a mano fundida en Cuentas
  FL('moomoo', 'compra', 1, 1.00, at(D3, '11:00'), { clave: 'n1', symbol: 'NVDA', strike: 200 }), FL('moomoo', 'venta', 1, 0.60, at(D3, '11:30'), { clave: 'n2', symbol: 'NVDA', strike: 200 }),
];

// ════════════════ 1. El Diario sin pérdidas ════════════════
const F = K.emparejarFillsFIFO(fills, HOY);
{
  const pnlDe = (sym, strike) => (F.viajes.find(v => v.symbol === sym && Number(v.strike) === strike) || {}).pnl;
  igual([pnlDe('SPY', 600) != null, F.viajes.length, F.abiertos.length], [true, 6, 1], 'el libro de juguete: 6 viajes cerrados (A, A2, B, C, E, G) y 1 abierto (D)');
  igual(F.viajes.map(v => [v.symbol, v.strike, v.pnl]).sort((a, b) => String(a).localeCompare(String(b))),
    [['NVDA', 200, -40], ['QQQ', 500, 0], ['QQQ', 510, -100], ['SPY', 600, -100], ['SPY', 600, 200], ['SPY', 601, 80]], 'los viajes y su pnl (A −100, A2 +200, B +80, C $0, E −100, G −40)');
  const V = K.diarioSinPerdidas(F, fills);
  igual(V.viajes.map(v => v.pnl).sort((a, b) => a - b), [0, 80, 200], 'quedan los viajes en $0 y los ganadores (B gana aunque un tramo pierda)');
  igual(V.ocultos, { n: 3, pnl: -240 }, 'se ocultan 3 operaciones por −$240.00');
  const tramosB = F.viajes.find(v => v.symbol === 'SPY' && Number(v.strike) === 601).tramos;
  assert(tramosB.every(t => V.cerradas.includes(t)) && tramosB.some(t => t.pnl < 0), 'los tramos de B se quedan TODOS, también el que perdió el otro día');
  const tramoD = F.cerradas.find(c => c.symbol === 'TSLA');
  assert(tramoD && tramoD.pnl < 0 && V.cerradas.includes(tramoD), 'el tramo en pérdida de un viaje AÚN ABIERTO se queda (no es una operación cerrada)');
  igual(r2(V.cerradas.reduce((s, c) => s + c.pnl, 0)), r2(80 + 200 + 0 - 50), 'la suma de los tramos que quedan = lo de los viajes visibles + el tramo del abierto');
  igual(V.fills.map(f => f.clave_ext).sort(), ['e1', 'e2', 'k3', 'k4', 'k5', 'k6', 'k7', 'k8', 'k9'], 'fuera las ejecuciones de A, E y G (k1 k2 e3 e4 n1 n2); las demás se quedan');
  igual([F.viajes.length, F.cerradas.length, fills.length], [6, 8, 15], 'no muta lo que recibe (F y el libro siguen enteros)');
  const vacio = K.diarioSinPerdidas({}, null);
  igual([vacio.viajes, vacio.cerradas, vacio.fills, vacio.ocultos], [[], [], [], { n: 0, pnl: 0 }], 'sin datos no revienta');
  // mismo deal en dos brókeres: la clave va con el bróker
  const otro = K.diarioSinPerdidas(F, fills.concat([{ ...fills[0], id: 999, broker: 'schwab' }]));
  assert(otro.fills.some(f => f.id === 999), 'una ejecución de OTRO bróker con la misma clave_ext no se oculta');
  // con los tramos de V, el día a día y los resúmenes del Diario (funciones reales) ya no tienen ni una operación perdedora
  const dias = K.diaADia(V.cerradas, null, null, V.viajes);
  const totalDias = r2(dias.reduce((s, d) => s + d.total, 0));
  igual(totalDias, 230, 'el día a día con lo visible suma $230.00 (280 de los viajes y −50 del tramo del abierto)');
}

// ════════════════ 2. Las claves de Cuentas ════════════════
{
  igual(K.idsTramoCuentas({ broker: 'moomoo', clave_ext: 'SPY261218C600|t1|t2|2|k1>k2' }), ['moomoo|k1', 'moomoo|k2'], 'moomoo: los deals de su clave_ext');
  igual(K.idsTramoCuentas({ broker: 'moomoo', clave_ext: 'raro' }), [], 'moomoo con una clave rara: nada');
  igual(K.idsTramoCuentas({ broker: 'etrade', raw: { abre: 123, cierra: '456' } }), ['etrade|123', 'etrade|456'], 'E*TRADE: raw {abre, cierra}');
  igual([K.idsTramoCuentas({ broker: 'etrade', raw: null }), K.idsTramoCuentas({ broker: 'etrade', raw: { abre: 'x' } })], [[], ['etrade|x']], 'E*TRADE sin raw: nada; con media pareja, esa ejecución');
  igual([K.idsTramoCuentas({ broker: 'schwab', raw: { abre: 1, cierra: 2 } }), K.idsTramoCuentas({ broker: 'tasty', clave_ext: 'a|b|c|d|e>f' }), K.idsTramoCuentas(null)], [[], [], []], 'Schwab, tasty y nada: sin ejecuciones casables');
  const m = K.mapaEjecucionesPerdida(F.viajes, fills);
  igual([m.get('moomoo|k1'), m.get('moomoo|k2'), m.get('moomoo|k8'), m.get('moomoo|k3'), m.get('moomoo|k4'), m.get('moomoo|k5'), m.get('etrade|e3'), m.get('etrade|e1'), m.has('moomoo|k6'), m.has('moomoo|k7')],
    [true, true, false, false, false, false, true, false, false, false], 'el mapa: cada ejecución con si su VIAJE perdió (las de B no, aunque k4 perdiera); las de un viaje abierto no están');
  const conVenc = K.mapaEjecucionesPerdida([{ pnl: -5, tramos: [{ broker: 'moomoo', ids: { abre: 'k1', cierra: 'venc2026-12-18' } }] }], fills);
  igual([conVenc.get('moomoo|k1'), conVenc.has('moomoo|venc2026-12-18')], [true, false], 'un vencimiento deducido (sin ejecución en el libro) no entra al mapa');
}

// ════════════════ 3. Cuentas ════════════════
const BT = (broker, sym, dir, strike, ab, ce, contratos, pf, ps, res, op) => ({ id: ++seq, broker, symbol: sym, direccion: dir, strike, expiracion: '2026-12-18',
  contratos, prima_fill: pf, prima_salida: ps, abierta_at: ab, cerrada_at: ce, resultado_usd: res, fees: 0, clave_ext: (op && op.clave) || ('bt' + seq), raw: (op && op.raw) || null });
const bt = [
  BT('moomoo', 'SPY', 'CALL', 600, at(D1, '10:00'), at(D1, '10:30'), 2, 1, 0.5, -100, { clave: 'SPY261218C600|a|b|2|k1>k2' }),
  BT('moomoo', 'SPY', 'CALL', 600, at(D1, '11:00'), at(D1, '11:30'), 1, 1, 3, 200, { clave: 'SPY261218C600|a|b|1|k8>k9' }),
  BT('moomoo', 'SPY', 'CALL', 601, at(D1, '12:00'), at(D1, '12:30'), 1, 1, 0.8, -20, { clave: 'SPY261218C601|a|b|1|k3>k4' }),
  BT('moomoo', 'SPY', 'CALL', 601, at(D1, '12:00'), at(D2, '10:00'), 1, 1, 2, 100, { clave: 'SPY261218C601|a|b|1|k3>k5' }),
  BT('etrade', 'QQQ', 'PUT', 500, at(D2, '11:00'), at(D2, '11:30'), 1, 1, 1, 0, { raw: { abre: 'e1', cierra: 'e2' } }),
  BT('etrade', 'QQQ', 'CALL', 510, at(D2, '12:00'), at(D2, '12:30'), 1, 2, 1, -100, { raw: { abre: 'e3', cierra: 'e4' } }),
  BT('moomoo', 'NVDA', 'CALL', 200, at(D3, '11:00'), at(D3, '11:30'), 1, 1, 0.6, -40, { clave: 'NVDA261218C200|a|b|1|n1>n2' }),
  BT('schwab', 'AAPL', 'CALL', 250, at(D2, '10:00'), at(D2, '10:30'), 1, 1, 0.7, -30, { raw: { abre: 'o1', cierra: 'o2' } }),
  BT('schwab', 'AAPL', 'CALL', 255, at(D2, '10:00'), at(D2, '10:30'), 1, 1, 1.4, 40, { raw: { abre: 'o3', cierra: 'o4' } }),
];
// una ficha a mano fundida con el grupo de NVDA (G) y otra suelta perdedora
const posic = [
  { id: 501, symbol: 'NVDA', direccion: 'CALL', strike: 200, expiracion: '2026-12-18', abierta_at: at(D3, '11:00'), abierta_fecha_ny: D3, estado: 'cerrada', resultado_usd: -40, prima_fill: 1, prima_salida: 0.6, contratos: 1, cerrada_at: at(D3, '11:30'), broker: 'moomoo' },
  { id: 502, symbol: 'AMD', direccion: 'CALL', strike: 150, expiracion: '2026-12-18', abierta_at: at(D2, '09:45'), abierta_fecha_ny: D2, estado: 'cerrada', resultado_usd: -25, prima_fill: 1, prima_salida: 0.75, contratos: 1, cerrada_at: at(D2, '10:15') },
];
{
  const unidas = K.unirOperaciones(copia(posic), copia(bt), fills).ops;
  // la composición de vistaCuentasSaldos (el orden se comprueba en la sección 7)
  const FV = K.emparejarFillsFIFO(fills, HOY);
  const mapa = K.mapaEjecucionesPerdida(FV.viajes, fills);
  const fund = new Set(unidas.filter(g => g && g._manual_id != null).map(g => String(g._manual_id)));
  const base = K.unirOperaciones(copia(posic), copia(bt), fills, (t) => K.idsTramoCuentas(t).some(k => mapa.get(k) === true)).ops;
  const vis = K.cuentasSinPerdidas(base, mapa, fund);
  const resumen = (ops) => ops.map(o => [o.symbol, o.strike, o._fuente === 'manual' ? 'manual' : o.broker, o.resultado_usd]).sort((a, b) => String(a).localeCompare(String(b)));
  igual(resumen(unidas), [['AAPL', 250, 'schwab', -30], ['AAPL', 255, 'schwab', 40], ['AMD', 150, 'manual', -25], ['NVDA', 200, 'moomoo', -40], ['QQQ', 500, 'etrade', 0],
    ['QQQ', 510, 'etrade', -100], ['SPY', 600, 'moomoo', 100], ['SPY', 601, 'moomoo', 80]], 'sin el interruptor: los 8 grupos de siempre (SPY 600 del D1 es UN grupo: −100 + 200)');
  igual(resumen(vis), [['AAPL', 255, 'schwab', 40], ['QQQ', 500, 'etrade', 0], ['SPY', 600, 'moomoo', 200], ['SPY', 601, 'moomoo', 80]],
    'con el interruptor: SPY 600 queda con lo ganado (+200, como el Diario), B entero, el $0; fuera E, G con su ficha fundida, Schwab −30 y la ficha AMD −25 (por operación entera)');
  assert(!vis.some(o => o._fuente === 'manual' && o.id === 501), 'la ficha a mano que iba fundida con G no aparece como operación nueva');
  const R = K.resumenPeriodo(vis, '0000-00-00');
  igual([R.util, R.n], [320, 4], 'Cuentas con lo visible: utilidad $320.00 en 4 operaciones (los mismos viajes que el Diario más los de Schwab)');
  // sin libro (mapa null): todo por operación entera
  const sinLibro = K.cuentasSinPerdidas(unidas, null, null);
  igual(resumen(sinLibro), [['AAPL', 255, 'schwab', 40], ['QQQ', 500, 'etrade', 0], ['SPY', 600, 'moomoo', 100], ['SPY', 601, 'moomoo', 80]], 'sin libro: por operación entera (el grupo mixto de SPY 600 se queda con su total)');
  // una operación abierta o a medias no es pérdida
  igual([K.esPerdidaCuentas({ ...unidas.find(o => o.symbol === 'QQQ' && o.strike === 510), estado: 'abierta' }), K.esPerdidaCuentas({ ...unidas.find(o => o.symbol === 'QQQ' && o.strike === 510), _lote_abierto: true }),
    K.esPerdidaCuentas(unidas.find(o => o.symbol === 'QQQ' && o.strike === 510)), K.esPerdidaCuentas(unidas.find(o => o.symbol === 'QQQ' && o.strike === 500)), K.esPerdidaCuentas(null)],
    [false, false, true, false, false], 'esPerdidaCuentas: abierta o con lote abierto no; plana en rojo sí; en $0 no; nada no');
  // TRES argumentos: idéntico a la v72 (lo que leen Disciplina, cupos, Copiloto e Informe)
  let K72 = null;
  try {
    const src = execFileSync('git', ['-C', path.dirname(path.resolve(process.argv[2])), 'show', 'ae11b31:app/main.js'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
    const N72 = NOMBRES.filter(n => !NUEVAS.includes(n));
    K72 = casa('git:ae11b31:app/main.js', 'v72', { auxiliar: true, fuente: src }).construir(N72, { ymdNY, hoyNY }, { consts: CONSTS.filter(c => c !== 'nOps') });
  } catch (e) { console.log('nota: sin el main.js de la v72 (git show ae11b31): se omite la comparación byte a byte · ' + String(e && e.message).split('\n')[0]); }
  if (K72) {
    igual(JSON.stringify(K.unirOperaciones(copia(posic), copia(bt), fills)), JSON.stringify(K72.unirOperaciones(copia(posic), copia(bt), fills)), 'unirOperaciones con tres argumentos = la de la v72 byte a byte');
    igual(JSON.stringify(K.unirOperaciones(copia(posic), copia(bt), fills, 'no es función')), JSON.stringify(K72.unirOperaciones(copia(posic), copia(bt), fills)), 'un 4º argumento que no es función no cambia nada');
    igual(JSON.stringify(K.emparejarFillsFIFO(fills, HOY)), JSON.stringify(K72.emparejarFillsFIFO(fills, HOY)), 'el FIFO del Diario no cambió');
  }
  // el filtro va DESPUÉS de filasEtradeVigentes: ve las filas ya leídas (la predicada recibe cada una)
  const vistas = [];
  K.unirOperaciones([], copia(bt), fills, (t) => { vistas.push(t.clave_ext); return false; });
  igual(vistas.length, bt.length, 'la predicada ve cada fila (después de leerlas) y, si dice que no, nada se quita');
}

// ════════════════ 3b. v73 rev: el worker empareja distinto que el Diario ════════════════
// Mismo contrato y día: X gana +500 (compra x50, venta x51); Y pierde −150 (compras x100 y x101, ventas x9 y x10 en el MISMO
// segundo). El worker desempata por deal_id numérico (filas x100>x9 y x101>x10); el Diario por texto (x100>x10, x101>x9).
{
  const t0 = at(D2, '14:00');
  const L = [
    FL('moomoo', 'compra', 1, 1.00, at(D2, '13:00'), { clave: '50', symbol: 'AMD', strike: 150 }), FL('moomoo', 'venta', 1, 6.00, at(D2, '13:10'), { clave: '51', symbol: 'AMD', strike: 150 }),
    FL('moomoo', 'compra', 1, 1.00, at(D2, '13:20'), { clave: '100', symbol: 'AMD', strike: 150 }), FL('moomoo', 'compra', 1, 1.00, at(D2, '13:30'), { clave: '101', symbol: 'AMD', strike: 150 }),
    FL('moomoo', 'venta', 1, 0.50, t0, { clave: '9', symbol: 'AMD', strike: 150 }), FL('moomoo', 'venta', 1, 0.50, t0, { clave: '10', symbol: 'AMD', strike: 150 }),
  ];
  const FX = K.emparejarFillsFIFO(L, HOY);
  igual(FX.viajes.map(v => v.pnl).sort((a, b) => a - b), [-100, 500], 'dos viajes: X +500 y Y −100');
  const filas = [
    BT('moomoo', 'AMD', 'CALL', 150, at(D2, '13:00'), at(D2, '13:10'), 1, 1, 6, 500, { clave: 'AMD|a|b|1|50>51' }),
    BT('moomoo', 'AMD', 'CALL', 150, at(D2, '13:20'), t0, 1, 1, 0.5, -50, { clave: 'AMD|a|b|1|100>9' }),
    BT('moomoo', 'AMD', 'CALL', 150, at(D2, '13:30'), t0, 1, 1, 0.5, -50, { clave: 'AMD|a|b|1|101>10' }),
  ];
  const mapa = K.mapaEjecucionesPerdida(FX.viajes, L);
  const base = K.unirOperaciones([], copia(filas), L, (t) => K.idsTramoCuentas(t).some(k => mapa.get(k) === true)).ops;
  const vis = K.cuentasSinPerdidas(base, mapa, new Set());
  igual(vis.map(o => o.resultado_usd), [500], 'Cuentas casa por ejecución: el grupo queda con +500, igual que el Diario (por pareja quedaban las dos filas de Y: +400)');
}

// ════════════════ 3c. v73 rev2: una fila vieja de moomoo que mezcla las dos cuentas ════════════════
// TSLA 400C el mismo día: EF compra (1) 10:00, MG compra (2) 10:05, MG vende (3) a 3.00 10:10 (+200), EF vende (4) a 0.20 10:20
// (−80). El worker viejo (sin cuenta) escribió 1>3 y 2>4; el Diario (por cuenta) tiene 2>3 (+200) y 1>4 (−80).
{
  const MG = (f) => ({ ...f, cuenta: '283***704', cuenta_tipo: 'MARGIN' });
  const L = [
    FL('moomoo', 'compra', 1, 1.00, at(D3, '10:00'), { clave: '1', symbol: 'TSLA', strike: 400 }), MG(FL('moomoo', 'compra', 1, 1.00, at(D3, '10:05'), { clave: '2', symbol: 'TSLA', strike: 400 })),
    MG(FL('moomoo', 'venta', 1, 3.00, at(D3, '10:10'), { clave: '3', symbol: 'TSLA', strike: 400 })), FL('moomoo', 'venta', 1, 0.20, at(D3, '10:20'), { clave: '4', symbol: 'TSLA', strike: 400 }),
  ];
  const FX = K.emparejarFillsFIFO(L, HOY);
  igual(FX.viajes.map(v => v.pnl).sort((a, b) => a - b), [-80, 200], 'el Diario, por cuenta: EF −80 y MG +200');
  const filas = [
    BT('moomoo', 'TSLA', 'CALL', 400, at(D3, '10:00'), at(D3, '10:10'), 1, 1, 3, 200, { clave: 'TSLA|a|b|1|1>3' }),
    BT('moomoo', 'TSLA', 'CALL', 400, at(D3, '10:05'), at(D3, '10:20'), 1, 1, 0.2, -80, { clave: 'TSLA|a|b|1|2>4' }),
  ];
  const mapa = K.mapaEjecucionesPerdida(FX.viajes, L);
  const base = K.unirOperaciones([], copia(filas), L, (t) => { const ks = K.idsTramoCuentas(t).filter(k => mapa.has(k)); return ks.length > 0 && ks.every(k => mapa.get(k) === true); }).ops;
  const vis = K.cuentasSinPerdidas(base, mapa, new Set());
  igual(vis.map(o => o.resultado_usd), [120], 'las filas mezcladas se quedan (el grupo +120): no se esconde la ganancia de MG');
}

// ════════════════ 4. La preferencia (plan_usuario) ════════════════
function armarPref(op) {
  op = op || {};
  const alm = {};
  const ls = { getItem: (k) => (k in alm ? alm[k] : null), setItem: (k, v) => { alm[k] = String(v); }, removeItem: (k) => { delete alm[k]; } };
  const reg = { diario: 0, cuentas: 0, toasts: [], escrituras: [] };
  let falla = op.falla || null;
  const sb = { from: () => {
    const q = { _f: null, upsert(f) { q._f = f; return q; }, select() { return q; }, single() { return q; }, eq() { return q; }, maybeSingle() { return q; },
      then(res, rej) {
        reg.escrituras.push(q._f);
        const err = falla ? { message: falla } : null;
        return new Promise(r => setTimeout(r, op.lento || 0)).then(() => (err ? { data: null, error: err } : { data: { ...q._f, plan: 'PLAN_10' }, error: null })).then(res, rej);
      } };
    return q; } };
  const deps = { sb, localStorage: ls, sesionActiva: { user: { id: op.uid || 'u1' } }, location: { hash: op.hash || '#/cuentas' },
    marcarToque: () => {}, toast: (t) => reg.toasts.push(t), vistaDiario: () => { reg.diario++; }, vistaCuentas: () => { reg.cuentas++; } };
  const P = construir(['planUid', 'planFilaCache', 'planGuardarCache', 'guardarPlanUsuario', 'ocultarPerdidasActivo', 'ocultarPerdidasCambiar'], deps,
    { consts: ['PLAN_K', '_plan', '_ocPerd'], sufijo: `\nlet _cuentasVista = ${JSON.stringify(op.vista || 'diario')};\nconst __ver = () => ({ _plan, _ocPerd });\n`, extras: ['__ver'] });
  return { P, alm, reg, ls, fallar: (m) => { falla = m; } };
}
(async () => {
  {
    const { P, alm } = armarPref();
    igual(P.ocultarPerdidasActivo(), false, 'sin fila de plan: apagado (se ve todo)');
    alm.mz_plan_usuario = JSON.stringify({ user_id: 'otro', ocultar_perdidas: true });
    igual(P.ocultarPerdidasActivo(), false, 'la caché de OTRO usuario en este equipo no cuenta');
    alm.mz_plan_usuario = JSON.stringify({ user_id: 'u1', ocultar_perdidas: true });
    igual(P.ocultarPerdidasActivo(), true, 'la fila del usuario (caché del equipo, offline) con ocultar_perdidas = true: encendido');
    alm.mz_plan_usuario = JSON.stringify({ user_id: 'u1', plan: 'PLAN_10' });
    igual(P.ocultarPerdidasActivo(), false, 'una fila sin la columna (antes de la 0026): apagado');
  }
  {
    const { P, reg } = armarPref({ lento: 5 });
    const pr = P.ocultarPerdidasCambiar(true, null);
    igual([P.ocultarPerdidasActivo(), reg.diario, reg.cuentas], [true, 1, 0], 'el toque: encendido AL INSTANTE y repinta el Diario (la vista abierta)');
    await pr;
    igual([P.__ver()._ocPerd.pend, P.ocultarPerdidasActivo(), reg.escrituras.length, reg.escrituras[0].ocultar_perdidas, reg.escrituras[0].user_id],
      [null, true, 1, true, 'u1'], 'escribe {ocultar_perdidas: true} en SU fila (upsert parcial) y, guardado, manda la base');
    igual(Object.keys(reg.escrituras[0]).sort(), ['actualizado_at', 'ocultar_perdidas', 'user_id'], 'la escritura no lleva el plan ni el presupuesto (no los pisa)');
    // dos toques seguidos: gana el último y las escrituras van en orden
    const a = P.ocultarPerdidasCambiar(false, null), b = P.ocultarPerdidasCambiar(true, null);
    igual(P.ocultarPerdidasActivo(), true, 'dos toques seguidos: manda el último');
    await a; await b;
    igual([reg.escrituras.map(e => e.ocultar_perdidas).slice(1), P.ocultarPerdidasActivo()], [[false, true], true], 'las dos escrituras salen en orden (en cola) y queda encendido');
  }
  {
    const { P, reg } = armarPref({ vista: 'cuentas', falla: "Could not find the 'ocultar_perdidas' column of 'plan_usuario' in the schema cache" });
    await P.ocultarPerdidasCambiar(true, null);
    igual([P.ocultarPerdidasActivo(), reg.cuentas >= 2, reg.toasts.length], [false, true, 1], 'si la escritura falla: vuelve a lo de la base (apagado), repinta Cuentas y lo avisa');
    assert(/0026/.test(reg.toasts[0]) && !/0012/.test(reg.toasts[0]), 'sin la columna, el aviso nombra la migración 0026 (antes culpaba a la 0012)', reg.toasts[0]);
  }
  {
    const { P } = armarPref({ falla: "Could not find the table 'public.plan_usuario' in the schema cache" });
    let m = ''; try { await P.guardarPlanUsuario({ plan: 'PLAN_10' }); } catch (e) { m = e.message; }
    assert(/0012/.test(m), 'sin la TABLA, el mensaje de siempre (0012)', m);
  }
  {
    const { P, reg } = armarPref({ hash: '#/informe' });
    await P.ocultarPerdidasCambiar(true, null);
    igual([reg.diario, reg.cuentas, reg.escrituras.length], [0, 0, 1], 'fuera de la pestaña Cuentas guarda pero no pinta nada');
  }

  {
    // v73 rev (jueces): una lectura de plan_usuario que se CRUZA con una escritura no pisa la fila recién guardada
    const soltar = [];
    const sbX = { from: () => { const q = { _u: null, select() { return q; }, eq() { return q; }, maybeSingle() { return q; }, single() { return q; },
      upsert(f) { q._u = f; return q; },
      then(res, rej) {
        if (q._u) return Promise.resolve({ data: { ...q._u }, error: null }).then(res, rej);
        return new Promise(r => soltar.push((v) => r({ data: { user_id: 'u1', ocultar_perdidas: v }, error: null }))).then(res, rej);
      } }; return q; } };
    const alm = {};
    const P2 = construir(['planUid', 'planFilaCache', 'planGuardarCache', 'cargarPlanUsuario', 'guardarPlanUsuario', 'ocultarPerdidasActivo'],
      { sb: sbX, sesionActiva: { user: { id: 'u1' } }, localStorage: { getItem: (k) => (k in alm ? alm[k] : null), setItem: (k, v) => { alm[k] = String(v); }, removeItem: (k) => { delete alm[k]; } } },
      { consts: ['PLAN_K', '_plan', '_ocPerd'] });
    const lect = P2.cargarPlanUsuario(true);                    // sale la lectura (la foto de antes: apagado)
    await P2.guardarPlanUsuario({ ocultar_perdidas: true });    // la escritura termina primero
    soltar.shift()(false); await lect;                         // y la lectura vuelve TARDE con la foto vieja
    igual([P2.ocultarPerdidasActivo(), JSON.parse(alm.mz_plan_usuario).ocultar_perdidas], [true, true], 'una lectura que se cruzó con la escritura no pisa lo recién guardado (ni en memoria ni en la caché del equipo)');
    const l2 = P2.cargarPlanUsuario(true); await new Promise(r => setImmediate(r)); soltar.shift()(false); await l2;
    igual(P2.ocultarPerdidasActivo(), false, 'una lectura que no se cruzó con ninguna escritura sí manda (otro equipo lo apagó)');
    const l3 = P2.cargarPlanUsuario(true);                      // sale antes de la escritura y vuelve después de que TERMINA
    const w = P2.guardarPlanUsuario({ ocultar_perdidas: true }); await w; soltar.shift()(false); await l3;
    igual(P2.ocultarPerdidasActivo(), true, 'tampoco la que salió antes y volvió después de terminar la escritura');
  }

  // ════════════════ 6. La línea bajo el selector ════════════════
  {
    const off = K.lineaOcultarPerdidas(false, { n: 3, pnl: -240 }, 'diario');
    assert(/MZ\.ocultarPerdidas\(true, this\)/.test(off) && /Ocultar pérdidas/.test(off) && !/Pérdidas ocultas/.test(off), 'apagado: el enlace «Ocultar pérdidas»');
    const on = K.lineaOcultarPerdidas(true, { n: 3, pnl: -240 }, 'diario');
    assert(/Pérdidas ocultas/.test(on) && /3 operaciones con pérdida \(-\$240\.00\), en todos los períodos/.test(on) && /no se borró nada/.test(on)
      && /MZ\.ocultarPerdidas\(false, this\)/.test(on) && /Mostrar todo/.test(on), 'encendido: dice que hay pérdidas ocultas, cuántas y cuánto, que no se borró nada, y «Mostrar todo»', on);
    assert(/1 operación con pérdida/.test(K.lineaOcultarPerdidas(true, { n: 1, pnl: -5 }, 'diario')), 'en singular: «1 operación»');
    const cta2 = K.lineaOcultarPerdidas(true, { n: null, pnl: -122.5 }, 'cuentas');
    assert(/Pérdidas ocultas<\/b>: -\$122\.50 en todos los períodos/.test(cta2) && !/operaci/.test(cta2.split('Mostrar')[0].split('ocultas</b>')[1].split('.')[0]), 'v73 rev2: en Cuentas la tarjeta dice solo el dinero (sin número de operaciones)', cta2);
    const cta = K.lineaOcultarPerdidas(true, null, 'cuentas');
    assert(/Pérdidas ocultas/.test(cta) && !/con pérdida \(/.test(cta) && /saldos son los del bróker/.test(cta), 'en Cuentas sin libro: lo dice igual (sin cifras) y que los saldos son los del bróker');
  }

  // ════════════════ 7. Lo que decide o avisa no se entera ════════════════
  {
    const TOCA = /ocultarPerdidas|diarioSinPerdidas|cuentasSinPerdidas|mapaEjecucionesPerdida|idsTramoCuentas|_ocPerd/;
    const DECIDEN = ['cargarCtxOrden', 'avisosOrden', 'requiereOverride', 'vistaDisciplina', 'reglasRotas', 'vistaCopiloto', 'tarjetaPlanDia', 'vistaInforme',
      'tarjetaPlanHoy', 'opsInformeDetras', 'libroParaUnir', 'leerFillsTodos', 'emparejarFillsFIFO', 'cerradasDesde', 'resumenPeriodo', 'metricasCuentas',
      'aportePeriodoCuentas', 'marcarLotesAbiertosCuentas', 'compararAbiertos', 'calcDatosDeAbiertos', 'filasEtradeVigentes'].filter(existe);
    assert(DECIDEN.length >= 15, `se revisan ${DECIDEN.length} funciones que deciden, avisan o alimentan a otras pantallas`);
    const tocan = DECIDEN.filter(n => TOCA.test(extraer(n)));
    igual(tocan, [], 'ninguna lee el interruptor ni los filtros nuevos (cupos, Disciplina, Copiloto, Informe, el libro, el FIFO)');
    assert(!TOCA.test(extraer('unirOperaciones').replace(/ocultarFila/g, '')), 'unirOperaciones no conoce el interruptor (solo recibe la predicada de quien la llama)');
    const conCuarto = (C.FUENTE.match(/unirOperaciones\([^)]*\)/g) || []).filter(x => x.split(',').length >= 4 && !/^unirOperaciones\(posic, trades, fills, ocultarFila\)$/.test(x));
    igual(conCuarto, ['unirOperaciones(posR.data || [], btR.data || [], fillsR.filas, ocultarFila)'], 'la ÚNICA llamada con el 4º argumento es la de la vista Cuentas');
    assert(/unirOperaciones\(posR\.data \|\| \[\], btR\.data \|\| \[\], fillsR\.filas, ocultarFila\)/.test(extraer('vistaCuentasSaldos')), '…y está en vistaCuentasSaldos');
    const vd = extraer('vistaDiario');
    assert(/const F = emparejarFillsFIFO\(fills, hoy\);\s*_diario\.abiertos = F\.abiertos;/.test(vd), 'Diario: «Calcular limit» sigue con los abiertos del libro entero');
    assert(/compararAbiertos\(F\.abiertos,/.test(vd) && /seccionAbiertosDiario\(F\.abiertos, cmp, F\.huerfanas,/.test(vd), 'Diario: abiertos, huérfanas y el cuadre con el bróker con el libro entero');
    assert(/coberturaFills\(fills, sesiones\)/.test(vd) && /cuentasMoomooLibro\(fills\)/.test(vd) && /comisionesDiario\(cerradasSel, fillsSelDias, Date\.now\(\), fills\)/.test(vd), 'Diario: cobertura, cuentas de moomoo y la búsqueda de comisiones con el libro entero');
    assert(/const V = ocOn \? diarioSinPerdidas\(F, fills\) : \{ cerradas: F\.cerradas, viajes: F\.viajes, fills, ocultos: null \};/.test(vd), 'Diario: V = sin pérdidas solo con el interruptor; apagado, F y el libro tal cual');
    assert(/V\.cerradas\.filter\(c => enPeriodoDiario/.test(vd) && /V\.viajes\.filter\(v => enPeriodoDiario/.test(vd) && /V\.fills\.filter\(f => enPeriodoDiario\(sel, f\.fecha_ny\)\);\s*\/\/ días operados/.test(vd)
      && /const fillsSel = V\.fills\.filter/.test(vd), 'Diario: período, días operados, métricas, lista de operaciones y ejecuciones salen de V');
    assert(/if \(!ocOn\) try \{/.test(vd), 'Diario: con el interruptor encendido no se pinta la nota de cuadre con Cuentas');
    assert(/selectorCuentas\('diario'\) \+ lineaOcultarPerdidas\(ocOn, V\.ocultos, 'diario'\)/.test(vd), 'Diario: la línea del interruptor bajo el selector');
    assert(/typeof cargarPlanUsuario === 'function' \? cargarPlanUsuario\(\)\.catch\(\(\) => null\) : null\]\);/.test(vd), 'Diario: lee plan_usuario en el mismo Promise.all (con su guarda typeof; un fallo no rompe la vista)');
    const vc = extraer('vistaCuentasSaldos');
    const i1 = vc.indexOf('marcarComisionMoomooCuentas(todas'), i2 = vc.indexOf('cuentasSinPerdidas(todas, ocMapa, ocFundidas)'), i3 = vc.indexOf('const tramosCobrados');
    assert(i1 > 0 && i2 > i1 && i3 > i2, 'Cuentas: cuentasSinPerdidas va DESPUÉS de las marcas (un lote abierto no es plano) y ANTES del historial y los tiles');
    assert(/marcarLotesAbiertosCuentas\(base, /.test(vc) && /let todas = base;/.test(vc) && /base = unidas/.test(vc), 'Cuentas: apagado, todo sale de `unidas` como en la v72');
    assert(/const total = saldos\.reduce/.test(vc) && /const saldos = \(csR\.data \|\| \[\]\)\.filter\(x => x && x\.broker !== 'schwab'\);/.test(vc), 'Cuentas: los saldos siguen saliendo de cuenta_snapshots (los del bróker, con todo; v83: sin la foto vieja de Schwab)');
    assert(/selectorCuentas\('cuentas'\) \+ lineaOcultarPerdidas\(ocOn, ocInfo, 'cuentas'\)/.test(vc), 'Cuentas: la línea del interruptor bajo el selector');
    assert(/const R0 = resumenPeriodo\(previas, '0000-00-00'\), R1 = resumenPeriodo\(todas, '0000-00-00'\);[\s\S]{0,400}ocInfo = \{ n: null, pnl: Math\.round\(\(\(R0\.util \|\| 0\) - \(R1\.util \|\| 0\)\) \* 100\) \/ 100 \};/.test(vc), 'v73 rev: la tarjeta de Cuentas dice el dinero que oculta ESTA vista (con la misma cuenta que los tiles)');
    assert(/ks\.length > 0 && ks\.every\(k => mapa\.get\(k\) === true\)/.test(vc), 'v73 rev2: una fila se va solo si TODAS sus ejecuciones conocidas son de viajes con pérdida');
    assert(/const genCta = _cta\.gen = \(_cta\.gen \|\| 0\) \+ 1;/.test(vc) && vc.indexOf('await etradeSaldo()') > 0 && vc.indexOf('if (genCta !== _cta.gen) return;') > vc.indexOf('await etradeSaldo()') && vc.indexOf('if (genCta !== _cta.gen) return;') < vc.indexOf('_cta.cerradas = cerradas'), 'v73 rev: un pintado de Cuentas viejo no pisa al de después (guarda tras la última espera y antes de tocar _cta)');
    assert(/Sin las pérdidas ocultas/.test(vc) && vc.indexOf('Sin las pérdidas ocultas') < vc.indexOf('tilesCuentasHtml(M, _periodoSel)'), 'v73 rev: junto a los tiles, «Sin las pérdidas ocultas · Mostrar todo»');
    assert(/cargarPlanUsuario\(\)\.catch\(\(\) => null\)/.test(vc), 'Cuentas: lee plan_usuario en su Promise.all');
    assert(/ocultarPerdidas: \(v, el\) => \{ ocultarPerdidasCambiar\(v, el\); \}/.test(C.FUENTE), 'MZ.ocultarPerdidas llama al toque');
  }

  // ════════════════ 8. Módulo entero ════════════════
  {
    const mod = C.cargarModuloEntero({ src: './app/main.js?v=73', hash: '#/cuentas' });
    assert(mod.cargo, 'app/main.js entero se evalúa en el DOM de juguete', mod.error);
    if (mod.cargo) assert(typeof mod.win.MZ.ocultarPerdidas === 'function', 'window.MZ.ocultarPerdidas existe');
  }
  C.resumen();
})().catch(e => { console.log('FALLA: excepción inesperada → ' + (e && e.stack || e)); C.resumen(); });
