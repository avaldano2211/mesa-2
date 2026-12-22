#!/usr/bin/env node
/* Pruebas de la v74 PARTE 2 (spec76) · «ORDEN LISTA» y PLATAFORMA DEL DÍA. Andrés, sábado 12-dic-2026: «lo que quiero es que
   me prepares la orden y Yo la ejecuto», «ya esta hecha con el 10% profit y 20% perdida», «en etrade en cambio se tiene que
   primero comprar y luego hacer el exit strategy», «es importante que al empezar el dia me pregunte con que plataforma voy a
   operar y asi quedan los avisos armadas con esa plataforma y si quiero cambiar de plataforma debe de haber una forma de
   hacerlo». Lo que se prueba:
     E3. los precios con la fórmula de la calculadora (calcLimitStop) y los casos fijos del worker 0.1.18 (orden_lista.py:
         1.85 → 2.06 / 1.48 · 0.52 → 0.60 / 0.42 · Plan 35% 1.85 → 2.52 sin SL), cruzados con el worker si está a mano;
         contratos por saldo; de dónde salen; el contrato; los textos de copiar, de la salida y de la tarjeta flotante
     E1. el calendario NYSE (el del worker), la fila de plan_usuario, cuándo se pregunta, la etiqueta, los botones, el cuadro,
         ⚙, elegir (optimista, en cola, el error sin la 0027), «Más tarde», la pregunta al abrir / volver / cada minuto, el
         aviso de las 9:00 (sw.js y la app: mensaje y ?plataforma=1)
     E2. la «Orden lista» de la tarjeta (moomoo / E*TRADE / Schwab, Plan 10% y 35%, caducada, sin plataforma, alternada en
         pantalla), el límite tecleado y − / + en sitio, Copiar, la orden de E*TRADE/Schwab con el límite y los contratos de la
         tarjeta, la tarjeta flotante, el «Operar en…» del Copiloto para la plataforma del día, el redibujo que no pisa el campo
   Funciones REALES del fuente (casa_pruebas.js): nada se reimplementa. Datos de juguete (nada de Andrés).
   Uso: node test_plataforma.js mesa-2-app/app/main.js */
'use strict';
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const { execFileSync } = require('child_process');
const casa = require(path.join(__dirname, 'casa_pruebas.js'));
const C = casa(process.argv[2], 'test_plataforma.js');
const { FUENTE, assert, igual, construir, extraer, esc, usd, nodo, sbFalso, respirar } = C;
const RAIZ = path.join(path.dirname(path.resolve(process.argv[2])), '..');
const INDEX = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const SW = fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8');

// Lunes 14-dic-2026 (EST, UTC−5): la CT15A de TSLA suena a las 9:32:10 ET y vale hasta las 9:47.
const DIA = '2026-12-14';
const T932 = Date.parse('2026-12-14T14:32:10Z');
const MIN = 60000;
const senal = (x) => Object.assign({ id: 101, fecha_ny: DIA, symbol: 'TSLA', estrategia_id: 'E8', direccion: 'CALL', titulo: '🐟 CT15A · COMPRAR CALL · TSLA',
  motivo: 'cambio de tendencia', creado_at: '2026-12-14T14:32:10Z', spot: 400,
  payload: { ticket: { symbol: 'TSLA', direccion: 'CALL', strike: 355, exp: '2026-12-12', ask: 1.85, spot: 400 } } }, x || {});
const CLAVE = '2026-12-14|TSLA|E8', IDC = '2026_12_14_TSLA_E8';

const PURAS = ['esDiaMercadoNY', 'minutoNY', 'plataformaNorm', 'cuentaNorm', 'plataformaDeFila', 'nombrePlataforma', 'plataformaDeHoy', 'debePreguntarPlataforma',
  'etiquetaPlataformaHtml', 'plataformaBotonesHtml', 'plataformaCuadroHtml', 'plataformaCuentaHtml', 'preciosOrdenLista', 'contratosPorSaldo', 'saldoPlataforma',
  'textoOrigenContratos', 'contratoOrdenTxt', 'askTicket', 'ordenListaCalc', 'textoCopiarTodo', 'textoSalidaMesa', 'salidaMesa', 'gtcLimite', 'corteDe', 'ordenListaCortaTxt', 'olValorCopiar', 'idDomSenal',
  'ordenListaResHtml', 'ordenListaSalidaHtml', 'ordenListaPuraHtml',
  // v75: spec77 A3 · la línea de la prima frente al rango de la academia y la parte del día
  'rangoOrdenLista', 'textoRangoOrdenLista', 'bandaDelDia', 'rangoValido',
  // las de la casa que usan (reales)
  'calcNum', 'calcArriba', 'calcLimitStop', 'fmtPrima', 'direccionSenal', 'fechaDiaMes', 'validezSenal', 'valeHastaSenal', 'horaCortaNY', 'horaNY', 'avisoCaducadaHtml'];
const P = construir(PURAS, { esc, usd }, { consts: ['CIERRES_NYSE', 'PLATAFORMAS_DIA', 'PLATAFORMA_POR_DEFECTO', 'CUENTAS_MOOMOO', 'OPCIONES_PLATAFORMA', 'PLAT_NOMBRE', 'CUENTA_TXT', 'OL_FEE', 'OL_TICK',
  'PLAT_PREGUNTA_DESDE_MIN', 'PLAT_PREGUNTA_HASTA_MIN', 'CALC_TICKS', 'PLANES', 'VALIDEZ_SENAL_MIN', 'MESES_ES_C'] });
const P10 = P.PLANES.PLAN_10, P35 = P.PLANES.PLAN_35;

// El worker 0.1.18 (para cruzar los precios y el calendario con la otra pieza), si está a mano
const WORKER = [process.env.MESA2_WORKER, path.join(RAIZ, '..', 'wt-w018'), path.join(RAIZ, '..', 'mesa2-worker')].filter(Boolean)
  .find(d => { try { return fs.existsSync(path.join(d, 'worker', 'mesa2', 'orden_lista.py')); } catch (_) { return false; } }) || null;

(async () => {
  // ════════════════ 1. E3 · los precios: la fórmula de la calculadora y los casos fijos del worker ════════════════
  {
    igual([P.OL_FEE, P.OL_TICK], [0.02, 0.01], 'fee 0.02 (la doctrina «+$0.02») y tick 0.01, los del worker (FEE_ORDEN / TICK_ORDEN)');
    igual(P.preciosOrdenLista(1.85, P10), { limite: 1.85, tp: 2.06, sl: 1.48, pct: 10, stopPct: 20 }, 'Plan 10%, límite 1.85 → TP 2.06 · SL 1.48 (caso fijo del worker)');
    igual(P.preciosOrdenLista(0.52, P10), { limite: 0.52, tp: 0.6, sl: 0.42, pct: 10, stopPct: 20 }, 'Plan 10%, límite 0.52 → TP 0.60 · SL 0.42 (0.592 sube a 0.60, nunca a 0.61)');
    igual(P.preciosOrdenLista(1.85, P35), { limite: 1.85, tp: 2.52, sl: null, pct: 35, stopPct: null }, 'Plan 35%, límite 1.85 → TP 2.52 y SIN stop');
    igual(P.preciosOrdenLista('1,85', P10), P.preciosOrdenLista(1.85, P10), 'el límite con coma decimal (teclado del iPhone) vale igual');
    igual([P.preciosOrdenLista(0, P10), P.preciosOrdenLista(-1, P10), P.preciosOrdenLista('x', P10), P.preciosOrdenLista(null, P10), P.preciosOrdenLista('', P10)], [null, null, null, null, null], 'sin un límite > 0: null (nada inventado)');
    igual(P.preciosOrdenLista(1.85, null).tp, 2.52, 'sin plan: el 35 % doctrinal, sin stop');
    // la MISMA fórmula que la hoja de la calculadora (no una copia): para muchos límites, el resultado de calcLimitStop
    let iguales = 0, total = 0;
    for (let c = 1; c <= 800; c += 7) {
      const l = c / 100; total++;
      const r = P.calcLimitStop({ lotes: [{ n: 1, p: l }], fee: 0.02, tick: 0.01, modo: 'pct', objetivo: 10, stopPct: 20 });
      const x = P.preciosOrdenLista(l, P10);
      if (x.tp === r.limit.precio && x.sl === r.stop.precio) iguales++;
    }
    igual(iguales, total, `en ${total} límites de 0.01 a 8.00, TP y SL son los de la calculadora (calcLimitStop con fee 0.02, tick 0.01, +10 % y −20 %)`);
    const tp = extraer('preciosOrdenLista');
    assert(/calcLimitStop\(\{ lotes: \[\{ n: 1, p: l \}\], fee: OL_FEE, tick: OL_TICK, modo: 'pct', objetivo: pct, stopPct: sp \}\)/.test(tp), 'preciosOrdenLista llama a calcLimitStop (una sola fórmula en la app)');
    if (WORKER) {
      const lims = []; for (let c = 1; c <= 1000; c += 3) lims.push(c / 100);
      lims.push(1.85, 0.52, 2.4, 3.3, 0.05, 12.35, 47.1);
      let fuera = null;
      try {
        const cod = 'import sys, json\nsys.path.insert(0, sys.argv[1])\nfrom mesa2 import orden_lista as o\nout = []\nfor l in json.loads(sys.argv[2]):\n'
          + '    a = o.precios(l, 10, 20); b = o.precios(l, 35, None)\n    out.append([a["tp"], a["sl"], b["tp"], b["sl"], o.fmt_precio(a["tp"])])\nprint(json.dumps(out))\n';
        fuera = JSON.parse(execFileSync('python3', ['-I', '-c', cod, path.join(WORKER, 'worker'), JSON.stringify(lims)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 30000 }));
      } catch (e) { console.log('nota: no pude correr orden_lista.py del worker (' + String(e && e.message).slice(0, 80) + '): se omite el cruce'); }
      if (fuera) {
        const malos = lims.filter((l, i) => { const a = P.preciosOrdenLista(l, P10), b = P.preciosOrdenLista(l, P35);
          return JSON.stringify([a.tp, a.sl, b.tp, b.sl, P.fmtPrima(a.tp)]) !== JSON.stringify(fuera[i]); });
        igual(malos, [], `cruce con el worker 0.1.18 (orden_lista.precios y fmt_precio) en ${lims.length} límites: los MISMOS precios en las dos piezas`);
      }
    } else console.log('nota: sin el worker 0.1.18 a mano (MESA2_WORKER o ../wt-w018): se omite el cruce de precios');
  }

  // ════════════════ 2. E2 · contratos por saldo y de dónde salen ════════════════
  {
    igual(P.contratosPorSaldo(35, 10000, 1.85), 18, '35 % de $10,000 a 1.85 ($185 por contrato) = 18.9 → 18');
    igual(P.contratosPorSaldo(50, 3700, 1.85), 10, 'exacto ($1,850 / $185 = 10): 10, sin que la coma flotante lo baje a 9');
    igual(P.contratosPorSaldo(35, 100, 1.85), 1, 'si no alcanza para uno: mínimo 1');
    igual(P.contratosPorSaldo(35, '10000', '1,85'), 18, 'acepta texto (y coma decimal)');
    igual([P.contratosPorSaldo(35, 0, 1.85), P.contratosPorSaldo(0, 10000, 1.85), P.contratosPorSaldo(35, 10000, 0), P.contratosPorSaldo(35, null, 1.85)], [null, null, null, null], 'sin saldo, sin % o sin límite: null');
    const ahora = Date.parse('2026-12-14T15:00:00Z');
    const filas = [{ broker: 'moomoo', saldo_neto: 12345.67, capturado_at: '2026-12-14T14:50:00Z' }, { broker: 'etrade', saldo_neto: 8200, capturado_at: '2026-12-11T15:00:00Z' }, { broker: 'schwab', saldo_neto: 0, capturado_at: '2026-12-14T14:00:00Z' }];
    igual(P.saldoPlataforma(filas, 'moomoo', {}), { saldo: 12345.67, at: '2026-12-14T14:50:00Z' }, 'moomoo: la fila de cuenta_snapshots (las dos cuentas sumadas)');
    igual(P.saldoPlataforma(filas, 'etrade', { etrade: { saldo: 9000, at: '2026-12-14T14:58:00Z' } }), { saldo: 9000, at: '2026-12-14T14:58:00Z' }, 'E*TRADE: la lectura viva de este equipo si es más nueva');
    igual(P.saldoPlataforma(filas, 'etrade', { etrade: { saldo: 9000, at: '2026-12-01T14:58:00Z' } }).saldo, 8200, '…y la de la base si la local es más vieja');
    igual([P.saldoPlataforma([{ broker: 'etrade', saldo_neto: 0, capturado_at: '2026-12-14T14:00:00Z' }], 'etrade', {}), P.saldoPlataforma([], 'moomoo', {}), P.saldoPlataforma(filas, 'tasty', {}), P.saldoPlataforma(null, null, null)], [null, null, null, null], 'saldo 0, sin fila, plataforma que no es de la lista o nada: null');
    // v83 (Schwab fuera de la app): un «schwab» guardado se lee como moomoo; la fila vieja de Schwab en cuenta_snapshots no se usa
    igual(P.saldoPlataforma(filas, 'schwab', {}), { saldo: 12345.67, at: '2026-12-14T14:50:00Z' }, '(v83) «schwab» guardado = moomoo: el saldo de moomoo, nunca el de Schwab');
    igual(P.textoOrigenContratos({ pct: 35, saldo: { saldo: 12345.67, at: '2026-12-14T14:50:00Z' }, plataforma: 'moomoo', ahoraMs: ahora }), '35 % de $12,346 de moomoo, las dos cuentas', '«35 % de $12,346 de moomoo, las dos cuentas»');
    igual(P.textoOrigenContratos({ pct: 35, saldo: { saldo: 8200, at: '2026-12-11T15:00:00Z' }, plataforma: 'etrade', ahoraMs: ahora }), '35 % de $8,200 de E*TRADE · saldo de hace 3 días', 'un saldo viejo (E*TRADE desconectado): «saldo de hace 3 días»');
    igual(P.textoOrigenContratos({ pct: 40, saldo: { saldo: 8200, at: '2026-12-13T14:00:00Z' }, plataforma: 'etrade', ahoraMs: ahora }), '40 % de $8,200 de E*TRADE · saldo de hace 1 día', '«hace 1 día» (singular); el % es el del presupuesto');
    igual(P.textoOrigenContratos({ pct: 40, saldo: { saldo: 8200, at: '2026-12-13T14:00:00Z' }, plataforma: 'schwab', ahoraMs: ahora }), '40 % de $8,200 de moomoo, las dos cuentas · saldo de hace 1 día', '(v83) «schwab» se nombra moomoo');
    igual(P.textoOrigenContratos({ pct: 35, saldo: null, plataforma: 'etrade', ahoraMs: ahora }), 'sin saldo de E*TRADE en la Mesa: 1 contrato', 'sin saldo: 1 y lo dice');
    igual(P.textoOrigenContratos({ pct: 35, saldo: { saldo: 12345.67, at: '2026-12-14T14:50:00Z' }, plataforma: 'moomoo', ahoraMs: ahora, manual: true, auto: 23 }),
      'a mano · el presupuesto: 35 % de $12,346 de moomoo, las dos cuentas = 23', 'tocados con − / +: «a mano» y lo que diría el presupuesto');
  }

  // ════════════════ 3. E2 · el contrato y los textos ════════════════
  {
    igual(P.contratoOrdenTxt(senal()), 'TSLA 12-dic 355 CALL', 'el contrato como lo pide moomoo: «TSLA 12-dic 355 CALL»');
    igual(P.contratoOrdenTxt(senal({ symbol: 'SPY', direccion: 'PUT', payload: { ticket: { strike: 737.5, exp: '2026-12-14', ask: 0.52 } } })), 'SPY 14-dic 737.5 PUT', 'un PUT con medio punto');
    igual([P.contratoOrdenTxt(senal({ payload: {} })), P.contratoOrdenTxt(senal({ payload: { ticket: { strike: 355 } } })), P.contratoOrdenTxt(senal({ payload: { ticket: { strike: 0, exp: '2026-12-12' } } })),
      P.contratoOrdenTxt(senal({ payload: { ticket: { strike: true, exp: '2026-12-12' } } })), P.contratoOrdenTxt(senal({ direccion: 'X', payload: { ticket: { strike: 355, exp: '2026-12-12' } } })),
      P.contratoOrdenTxt(senal({ symbol: '<img>' })), P.contratoOrdenTxt(null)], ['', '', '', '', '', '', ''], 'sin ticket, sin vencimiento, strike 0 o raro, sin CALL/PUT, símbolo raro o nada: sin contrato (no hay orden que armar)');
    igual([P.askTicket(senal()), P.askTicket(senal({ payload: { ticket: { ask: 0 } } })), P.askTicket(senal({ payload: { ticket: { ask: true } } })), P.askTicket({})], [1.85, null, null, null], 'el ask del ticket (la foto de cuando sonó)');
    const pr = P.preciosOrdenLista(1.85, P10), pr35 = P.preciosOrdenLista(1.85, P35);
    igual(P.textoCopiarTodo('TSLA 12-dic 355 CALL', 3, pr), 'Comprar 3 TSLA 12-dic 355 CALL · Límite 1.85 · Attached Order → Bracket · Profit Taker 2.06 · Stop Loss 1.48', '«Copiar todo»: los pasos de moomoo (Comprar · Límite · Attached Order → Bracket · Profit Taker · Stop Loss)');
    igual(P.textoCopiarTodo('TSLA 12-dic 355 CALL', 1, pr35), 'Comprar 1 TSLA 12-dic 355 CALL · Límite 1.85 · Attached Order → Profit Taker · Profit Taker 2.52 · sin Stop Loss', 'Plan 35%: solo el Profit Taker');
    igual([P.textoCopiarTodo('', 1, pr), P.textoCopiarTodo('X', 1, null)], ['', ''], 'sin contrato o sin precios: nada que copiar');
    igual(P.textoSalidaMesa(pr), 'al llenarse: GTC a 2.06 (+10 %) · si baja a 1.48 (−20 %) te aviso con Cortar', 'E*TRADE: «al llenarse: GTC a 2.06 (+10 %) · si baja a 1.48 (−20 %) te aviso con Cortar»');
    igual(P.textoSalidaMesa(pr35), 'al llenarse: GTC a 2.52 (+35 %) · sin corte (tu plan no lo lleva)', 'Plan 35%: sin corte');
    igual(P.ordenListaCortaTxt('moomoo', 'MARGIN', 3, pr), 'Orden lista · moomoo · margen: 3 × límite 1.85 · Bracket TP 2.06 · SL 1.48', 'la tarjeta flotante, moomoo margen');
    igual(P.ordenListaCortaTxt('moomoo', 'CASH', 1, pr35), 'Orden lista · moomoo · efectivo: 1 × límite 1.85 · TP 2.52 · sin stop', '…efectivo y Plan 35%');
    igual(P.ordenListaCortaTxt('etrade', null, 2, pr), 'Orden lista · E*TRADE: 2 × límite 1.85 · al llenarse GTC 2.06 · corte 1.48', '…E*TRADE');
    igual(P.ordenListaCortaTxt('etrade', 'MARGIN', 2, pr35), 'Orden lista · E*TRADE: 2 × límite 1.85 · al llenarse GTC 2.52 · sin corte', '…E*TRADE (la cuenta de moomoo no le aplica)');
    igual(P.ordenListaCortaTxt('schwab', 'MARGIN', 2, pr35), 'Orden lista · moomoo · margen: 2 × límite 1.85 · TP 2.52 · sin stop', '(v83) «schwab» se arma como moomoo (Schwab salió de la app)');
    igual([P.ordenListaCortaTxt(null, null, 1, pr), P.ordenListaCortaTxt('moomoo', null, 1, null)], ['', ''], 'sin plataforma o sin precios: nada');
    // v74 rev (orquestador): en E*TRADE la salida es la que la Mesa PONE (gtcLimite y corteDe), no la de la calculadora
    const pr052 = P.preciosOrdenLista('0.52', { gtcPct: 10, stopPct: 20 });
    igual([pr052.tp, pr052.sl], [0.6, 0.42], 'moomoo (Bracket, lo teclea Andrés): 0.52 → TP 0.60 · SL 0.42, con la calculadora');
    igual(P.textoSalidaMesa(pr052), 'al llenarse: GTC a 0.59 (+10 %) · si baja a 0.416 (−20 %) te aviso con Cortar', 'E*TRADE: 0.52 → GTC 0.59 y corte 0.416, los mismos de la GTC automática y del aviso de corte');
    igual(P.ordenListaCortaTxt('etrade', null, 1, pr052), 'Orden lista · E*TRADE: 1 × límite 0.52 · al llenarse GTC 0.59 · corte 0.416', '…y en la tarjeta flotante');
    igual(P.salidaMesa(pr), { gtc: P.gtcLimite(1.85, 10), corte: P.corteDe(1.85, 20) }, 'salidaMesa = gtcLimite y corteDe sobre el límite');
    const k = { contrato: 'TSLA 12-dic 355 CALL', n: 3, pr };
    igual(['contrato', 'n', 'limite', 'tp', 'sl', 'todo', 'otro'].map(q => P.olValorCopiar(k, q)), ['TSLA 12-dic 355 CALL', '3', '1.85', '2.06', '1.48', P.textoCopiarTodo(k.contrato, 3, pr), ''], 'olValorCopiar: cada valor como se pega en moomoo');
    igual([P.olValorCopiar({ contrato: 'X', n: 1, pr: null }, 'tp'), P.olValorCopiar({ contrato: 'X', n: 1, pr: pr35 }, 'sl'), P.olValorCopiar(null, 'n')], ['', '', ''], 'sin precio, sin stop o sin nada: \'\' (nunca «undefined» al portapapeles)');
    const todos = [P.textoCopiarTodo(k.contrato, 3, pr), P.textoSalidaMesa(pr), P.ordenListaCortaTxt('moomoo', 'MARGIN', 3, pr), P.textoOrigenContratos({ pct: 35, saldo: null, plataforma: 'moomoo' })].join(' ');
    assert(!/recomiend|deberías|te conviene|mantén|aconsej/i.test(todos), 'solo HECHOS y la orden armada: nada recomienda');
  }

  // ════════════════ 4. E1 · calendario, fila, cuándo preguntar ════════════════
  {
    igual(['2026-12-14', '2026-12-12', '2026-12-13', '2026-12-25', '2026-12-24', '2026-11-26', '2026-11-27', '2027-03-26', '2026-09-07', '2026-02-30', 'x', null].map(P.esDiaMercadoNY),
      [true, false, false, false, true, false, true, false, false, false, false, false], 'día de mercado NYSE: lunes sí; sábado, domingo, Navidad, Thanksgiving, Viernes Santo 2027 y Labor Day no; los medios días (24-dic, 27-nov) sí; fechas que no existen, no');
    let cruce = null;
    const jsonW = WORKER ? path.join(WORKER, 'worker', 'mesa2', 'data', 'feriados_nyse.json') : null;
    if (jsonW && fs.existsSync(jsonW)) { try { cruce = JSON.parse(fs.readFileSync(jsonW, 'utf8')).cierres_totales; } catch (_) { cruce = null; } }
    if (cruce) igual([...P.CIERRES_NYSE].sort(), cruce.slice().sort(), 'CIERRES_NYSE es el calendario del worker (feriados_nyse.json, cierres_totales), día por día');
    else console.log('nota: sin el calendario del worker a mano: se omite el cruce de CIERRES_NYSE');
    igual([P.minutoNY(new Date('2026-12-14T14:32:10Z')), P.minutoNY(new Date('2026-10-12T13:31:00Z')), P.minutoNY(new Date('2026-12-14T21:00:00Z'))], [572, 571, 960], 'minutoNY: 9:32 en invierno, 9:31 en verano (EDT), 16:00');
    igual(P.plataformaDeFila(null), { plataforma: null, cuenta: null, fecha: null, columna: null }, 'sin fila: nada (y no se sabe si la base tiene la 0027)');
    igual(P.plataformaDeFila({ user_id: 'u1', plan: 'PLAN_10' }), { plataforma: null, cuenta: null, fecha: null, columna: false }, 'una fila SIN las columnas (base sin la 0027): columna false');
    igual(P.plataformaDeFila({ plataforma: 'moomoo', plataforma_cuenta: 'margin', plataforma_fecha: '2026-12-14' }), { plataforma: 'moomoo', cuenta: 'MARGIN', fecha: '2026-12-14', columna: true }, 'moomoo margen de hoy');
    igual(P.plataformaDeFila({ plataforma: 'ETRADE', plataforma_cuenta: 'CASH', plataforma_fecha: '2026-12-11T00:00:00' }), { plataforma: 'etrade', cuenta: null, fecha: '2026-12-11', columna: true }, 'E*TRADE no lleva cuenta; la fecha, el día');
    igual(P.plataformaDeFila({ plataforma: 'tasty', plataforma_cuenta: 'X', plataforma_fecha: null }), { plataforma: null, cuenta: null, fecha: null, columna: true }, 'algo que no es de la lista: null');
    igual([P.nombrePlataforma('moomoo', 'MARGIN'), P.nombrePlataforma('moomoo', 'CASH'), P.nombrePlataforma('moomoo', null), P.nombrePlataforma('etrade', 'MARGIN'), P.nombrePlataforma('schwab'), P.nombrePlataforma('x')],
      ['moomoo · margen', 'moomoo · efectivo', 'moomoo', 'E*TRADE', 'moomoo', ''], 'los nombres (v83: «schwab» = moomoo)');
    // v83: la plataforma del día nunca es Schwab
    igual([P.plataformaNorm('schwab'), P.plataformaNorm('SCHWAB'), P.plataformaNorm('etrade'), P.plataformaNorm('moomoo'), P.plataformaNorm('tasty')], ['moomoo', 'moomoo', 'etrade', 'moomoo', null], '(v83) plataformaNorm: «schwab» → moomoo; nunca devuelve schwab');
    igual(P.plataformaDeFila({ plataforma: 'schwab', plataforma_cuenta: null, plataforma_fecha: '2026-12-11' }), { plataforma: null, cuenta: null, fecha: null, columna: true }, '(v83) la fila de plan_usuario con «schwab» se lee «sin elegir» (vuelve la pregunta; la orden lista usa moomoo por defecto)');
    igual(P.plataformaDeFila({ plataforma: ' SCHWAB ', plataforma_cuenta: 'MARGIN', plataforma_fecha: DIA }), { plataforma: null, cuenta: null, fecha: null, columna: true }, '(v83) «schwab» de HOY tampoco cuenta como confirmada');
    igual(P.debePreguntarPlataforma({ est: P.plataformaDeFila({ plataforma: 'schwab', plataforma_cuenta: null, plataforma_fecha: DIA }), hoy: DIA, min: 545, leida: true, masTarde: false, ocupado: false }), true, '(v83) con «schwab» guardado hoy, la pregunta del día vuelve a salir');
    igual(P.etiquetaPlataformaHtml(P.plataformaDeFila({ plataforma: 'schwab', plataforma_cuenta: null, plataforma_fecha: DIA }), DIA).includes('data-plat="sin"'), true, '(v83) …y la etiqueta dice «sin elegir», no «Hoy operas en: moomoo»');
    igual([P.PLATAFORMAS_DIA, P.OPCIONES_PLATAFORMA.map(o => o.plataforma), P.PLATAFORMA_POR_DEFECTO], [['moomoo', 'etrade'], ['moomoo', 'moomoo', 'etrade'], 'moomoo'], '(v83) solo moomoo y E*TRADE; por defecto moomoo');
    const est = (fecha, x) => Object.assign({ plataforma: 'moomoo', cuenta: 'MARGIN', fecha, columna: true }, x || {});
    const D = (x) => P.debePreguntarPlataforma(Object.assign({ est: est('2026-12-11'), hoy: DIA, min: 545, leida: true, masTarde: false, ocupado: false }, x || {}));
    igual(D(), true, 'lunes de mercado a las 9:05, la última es del viernes: SE PREGUNTA');
    igual([D({ est: est(DIA) }), D({ masTarde: true }), D({ ocupado: true }), D({ leida: false }), D({ hoy: '2026-12-12' }), D({ hoy: '2026-12-25' }), D({ min: 960 }), D({ min: 0 }), D({ min: 239 }), D({ est: { plataforma: null, columna: false } })],
      [false, false, false, false, false, false, false, false, false, false], 'no se pregunta: ya confirmada hoy, «Más tarde», otro cuadro abierto o escribiendo, sin leer el plan, sábado, feriado, desde las 16:00, de madrugada (antes de las 4:00), base sin la 0027');
    igual([D({ min: 959 }), D({ min: 240 }), D({ est: { plataforma: null, cuenta: null, fecha: null, columna: null } }), D({ est: { plataforma: null, fecha: null, columna: true } }), D({ hoy: '2026-12-24' })],
      [true, true, true, true, true], 'sí: a las 15:59, desde las 4:00 (pre-apertura), sin fila (el upsert la crea), sin elegir nunca, el medio día del 24-dic');
  }

  // ════════════════ 5. E1 · la etiqueta, los botones, el cuadro y ⚙ ════════════════
  {
    const hoy = { plataforma: 'moomoo', cuenta: 'MARGIN', fecha: DIA, columna: true }, ult = Object.assign({}, hoy, { fecha: '2026-12-11' });
    igual(P.etiquetaPlataformaHtml(hoy, DIA), '<div class="platdia" data-plat="hoy">Hoy operas en: <b>moomoo · margen</b> · <a href="#" class="platcam" onclick="MZ.plataformaCambiar();return false">Cambiar</a></div>', '«Hoy operas en: moomoo · margen · Cambiar»');
    igual(P.etiquetaPlataformaHtml(ult, DIA), '<div class="platdia" data-plat="ultima">Última: <b>moomoo · margen</b> · <a href="#" class="platcam" onclick="MZ.plataformaCambiar();return false">¿hoy?</a></div>', 'sin confirmar hoy: «Última: moomoo · margen · ¿hoy?»');
    igual(P.etiquetaPlataformaHtml({}, DIA), '<div class="platdia" data-plat="sin">Plataforma del día: <b>sin elegir</b> · <a href="#" class="platcam" onclick="MZ.plataformaCambiar();return false">Elegir</a></div>', 'sin ninguna: «sin elegir · Elegir»');
    const b = P.plataformaBotonesHtml(ult, { etrade: true }, DIA);
    const botones = b.match(/<button[^>]*>[\s\S]*?<\/button>/g) || [];
    igual(botones.length, 3, 'tres botones grandes (v83: sin Schwab)');
    igual(botones.map(x => (/>([^<]+)<small>/.exec(x) || [])[1]), ['moomoo · margen', 'moomoo · efectivo', 'E*TRADE'], '«moomoo · margen», «moomoo · efectivo», «E*TRADE»');
    assert(!/schwab/i.test(b), '(v83) ningún botón de Schwab');
    assert(/class="platbtn on" onclick="MZ\.plataformaElegir\('moomoo', 'MARGIN', this\)">moomoo · margen<small>la última · la orden la pones tú en moomoo<\/small>/.test(botones[0]), 'la última elegida, marcada («la última»)', botones[0]);
    assert(/class="platbtn" onclick="MZ\.plataformaElegir\('moomoo', 'CASH', this\)"/.test(botones[1]) && /onclick="MZ\.plataformaElegir\('etrade', null, this\)">E\*TRADE<small>conectada en este equipo<\/small>/.test(botones[2]), 'las demás sin marcar');
    assert(/la de hoy/.test(P.plataformaBotonesHtml(hoy, {}, DIA)), 'confirmada hoy: «la de hoy»');
    assert(/class="platbtn on" onclick="MZ\.plataformaElegir\('etrade'[^>]*>E\*TRADE<small>la última · sin conexión<\/small>/.test(P.plataformaBotonesHtml({ plataforma: 'etrade', fecha: '2026-12-11' }, {}, DIA)), 'E*TRADE elegida y sin sesión: «la última · sin conexión»');
    const cu = P.plataformaCuadroHtml(ult, {}, DIA);
    assert(/<h3[^>]*>¿Con qué plataforma operas hoy\?<\/h3>/.test(cu) && /onclick="MZ\.plataformaMasTarde\(\)">Más tarde<\/button>/.test(cu) && cu.includes(P.plataformaBotonesHtml(ult, {}, DIA)), 'el cuadro: «¿Con qué plataforma operas hoy?», los cuatro botones y «Más tarde»');
    assert(/Hoy operas en: <b[^>]*>moomoo · margen<\/b>/.test(P.plataformaCuentaHtml(hoy, {}, DIA)) && /Última: <b[^>]*>moomoo · margen<\/b> \(aún no la confirmaste hoy\)/.test(P.plataformaCuentaHtml(ult, {}, DIA))
      && /Sin elegir todavía/.test(P.plataformaCuentaHtml({}, {}, DIA)) && /platbtns/.test(P.plataformaCuentaHtml({}, {}, DIA)), '⚙: la de hoy / la última / sin elegir, con los mismos botones');
    const ac = extraer('abrirCuenta');
    assert(/<div class="sec" style="margin-top:14px">PLATAFORMA DEL DÍA<\/div>\s*<div id="cpPlat">\$\{plataformaCuentaHtml\(plataformaDiaActual\(\), plataformasConectadas\(\), hoyNY\(\)\)\}<\/div>/.test(ac)
      && ac.indexOf('PLATAFORMA DEL DÍA') > ac.indexOf('AVISOS EN ESTE DISPOSITIVO') && ac.indexOf('PLATAFORMA DEL DÍA') < ac.indexOf('PLAN DE TRADING'), '⚙ tiene su sección «PLATAFORMA DEL DÍA» (entre los avisos y el plan)');
  }

  // ════════════════ 6. E2 · la «Orden lista» de la tarjeta (pura) ════════════════
  {
    const ahora = T932 + MIN;
    const base = (x) => Object.assign({ clave: CLAVE, s: senal(), plataforma: 'moomoo', cuenta: 'MARGIN', alt: false, plan: P10, pct: 35,
      saldo: { saldo: 10000, at: new Date(ahora - 5 * MIN).toISOString() }, ahoraMs: ahora, limiteTxt: null, n: null, donde: 'informe', boton: '' }, x || {});
    const m = P.ordenListaPuraHtml(base());
    assert(new RegExp(`^<div class="ordlista" id="ol_${IDC}" data-plat="moomoo"><div class="olcab"><b>Orden lista · moomoo · margen</b><a href="#" class="lnk olalt" onclick="MZ\\.olAlternar\\('2026-12-14\\|TSLA\\|E8'\\);return false">armar para otra plataforma</a></div>`).test(m), 'moomoo: «Orden lista · moomoo · margen» y «armar para otra plataforma»', m.slice(0, 300));
    assert(/<span class="olk">Contrato<\/span><span class="olv mono">TSLA 12-dic 355 CALL<\/span><button type="button" class="olcp" onclick="MZ\.olCopiar\('2026-12-14\|TSLA\|E8', 'contrato'\)"/.test(m), 'el contrato «TSLA 12-dic 355 CALL» con su «Copiar»');
    assert(new RegExp(`<input class="olin" id="olL_${IDC}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="1\\.85" aria-label="Límite de la compra" oninput="MZ\\.olLimite\\('2026-12-14\\|TSLA\\|E8', this\\.value\\)">`).test(m)
      && /onclick="MZ\.olCopiar\('2026-12-14\|TSLA\|E8', 'limite'\)"/.test(m), 'el límite = el ask del ticket, EDITABLE (y su «Copiar»)');
    assert(new RegExp(`<div class="olres" id="olr_${IDC}">`).test(m), 'lo calculado va aparte (#olr_…): se repinta sin tocar el campo');
    assert(/<span class="olk">Contratos<\/span><span class="olv"><button type="button" class="olpm" onclick="MZ\.olMas\('2026-12-14\|TSLA\|E8', -1\)" aria-label="Un contrato menos">−<\/button><b class="mono">18<\/b><button type="button" class="olpm" onclick="MZ\.olMas\('2026-12-14\|TSLA\|E8', 1\)" aria-label="Un contrato más">\+<\/button>/.test(m)
      && /<div class="olorig">35 % de \$10,000 de moomoo, las dos cuentas<\/div>/.test(m), 'contratos = ⌊35 % de $10,000 / $185⌋ = 18, con − / + y de dónde salen');
    assert(/<span class="olk">Profit Taker<\/span><span class="olv"><b class="mono">2\.06<\/b> <small>\+10 %<\/small><\/span><button[^>]*'tp'/.test(m) && /<span class="olk">Stop Loss<\/span><span class="olv"><b class="mono">1\.48<\/b> <small>−20 %<\/small><\/span><button[^>]*'sl'/.test(m),
      'Bracket: Profit Taker 2.06 (+10 %) y Stop Loss 1.48 (−20 %), cada uno con su «Copiar»');
    assert(/onclick="MZ\.olCopiar\('2026-12-14\|TSLA\|E8', 'todo'\)">Copiar todo<\/button>/.test(m) && /Attached Order → Bracket \(Profit Taker \+ Stop Loss\)\. Se envían cuando la compra se llena completa; el stop solo en sesión regular y sale a mercado\./.test(m),
      '«Copiar todo» y la nota del Bracket (se envían con la compra llena; el stop, solo en sesión regular y a mercado)');
    igual((m.match(/class="olcp"/g) || []).length, 5, 'un «Copiar» por valor: contrato, límite, contratos, Profit Taker y Stop Loss');
    const m35 = P.ordenListaPuraHtml(base({ plan: P35 }));
    assert(/<b class="mono">2\.52<\/b> <small>\+35 %<\/small>/.test(m35) && /sin stop: tu plan no lleva corte/.test(m35) && !/'sl'/.test(m35) && /Attached Order → Profit Taker\. Se envía cuando la compra se llena completa\./.test(m35), 'Plan 35%: Profit Taker 2.52 y SIN stop (ni su «Copiar»)');
    const m19 = P.ordenListaPuraHtml(base({ limiteTxt: '1,90' }));
    assert(/value="1,90"/.test(m19) && /<b class="mono">2\.11<\/b>/.test(m19) && /<b class="mono">1\.52<\/b>/.test(m19) && /<b class="mono">18<\/b>/.test(m19), 'con el límite tecleado (1,90): TP 2.11 · SL 1.52, contratos 3500/190 = 18');
    const mx = P.ordenListaPuraHtml(base({ limiteTxt: 'x' }));
    assert(/pon un límite para calcular la salida/.test(mx) && !/Copiar todo/.test(mx) && /<b class="mono">1<\/b>/.test(mx), 'un límite que no es un número: sin salida ni «Copiar todo», 1 contrato');
    assert(/<b class="mono">7<\/b>/.test(P.ordenListaPuraHtml(base({ n: 7 }))) && /a mano · el presupuesto: 35 % de \$10,000 de moomoo, las dos cuentas = 18/.test(P.ordenListaPuraHtml(base({ n: 7 }))), 'contratos tocados con − / +: esos, «a mano»');
    assert(/Orden lista · moomoo<\/b>/.test(P.ordenListaPuraHtml(base({ cuenta: null }))), 'moomoo sin cuenta: «moomoo»');
    assert(/<div class="olorig">sin saldo de moomoo en la Mesa: 1 contrato<\/div>/.test(P.ordenListaPuraHtml(base({ saldo: null }))) && /<b class="mono">1<\/b>/.test(P.ordenListaPuraHtml(base({ saldo: null }))), 'sin saldo: 1 y lo dice');
    // E*TRADE
    const BOTON = '<button class="pri" onclick="MZ.abrirOrden({})">Operar en E*TRADE</button>';
    const e = P.ordenListaPuraHtml(base({ plataforma: 'etrade', cuenta: null, boton: BOTON, saldo: { saldo: 8200, at: new Date(ahora - 3 * 86400000).toISOString() } }));
    assert(/Orden lista · E\*TRADE<\/b>/.test(e) && /TSLA 12-dic 355 CALL/.test(e) && /value="1\.85"/.test(e) && /<b class="mono">15<\/b>/.test(e) && /35 % de \$8,200 de E\*TRADE · saldo de hace 3 días/.test(e), 'E*TRADE: contrato, límite, contratos (⌊2870/185⌋ = 15) y su saldo viejo');
    assert(e.includes(`<div class="olbtn">${BOTON}</div><div class="olsal" id="ols_${IDC}">al llenarse: GTC a 2.06 (+10 %) · si baja a 1.48 (−20 %) te aviso con Cortar</div>`) && /Vista previa y PIN, como siempre\./.test(e),
      'E*TRADE (Informe): «Operar en…» de siempre y, DEBAJO, la salida que pondrá la Mesa');
    assert(e.indexOf('class="olres"') < e.indexOf('class="olbtn"'), 'el botón va tras el contrato, el límite y los contratos');
    assert(/<div class="olsal" id="ols_[^"]+">pon un límite para calcular la salida<\/div>/.test(P.ordenListaPuraHtml(base({ plataforma: 'etrade', cuenta: null, limiteTxt: '' }))), 'E*TRADE sin límite válido: la salida lo dice');
    assert(!/class="olcp"/.test(e) && !/Copiar todo/.test(e) && !/Bracket/.test(e), 'E*TRADE no lleva «Copiar» ni Bracket (la orden la manda la Mesa con vista previa y PIN)');
    const ec = P.ordenListaPuraHtml(base({ plataforma: 'etrade', cuenta: null, donde: 'copiloto' }));
    assert(/Orden lista · E\*TRADE<\/b>/.test(ec) && /«Operar en…» \(arriba\) abre la orden con estos contratos y este límite/.test(ec) && !/olbtn/.test(ec) && /class="olsal" id="ols_/.test(ec), 'E*TRADE en el Copiloto: el botón es el de la fila de arriba (no uno repetido) y la salida, debajo');
    // v80 (spec82 O5, jueces): la señal del índice en E*TRADE dice «SPXW» (lo que abre «Operar en…»); en moomoo, la de siempre
    const sx = senal({ symbol: 'SPX', payload: { ticket: { symbol: 'SPX', direccion: 'CALL', strike: 6990, exp: '2026-12-15', ask: 5.1, spot: 6990 } } });
    const cx = (plat) => (/<span class="olk">Contrato<\/span><span class="olv mono">([^<]*)<\/span>/.exec(P.ordenListaPuraHtml(base({ s: sx, plataforma: plat, cuenta: plat === 'moomoo' ? 'MARGIN' : null }))) || [])[1];
    igual([cx('etrade'), cx('moomoo')], ['SPXW 15-dic 6990 CALL', 'SPX 15-dic 6990 CALL'], 'índice: «SPXW» en la fila Contrato de E*TRADE (como el formulario que abre); moomoo sin cambio');
    // caducada
    const cad = P.ordenListaPuraHtml(base({ ahoraMs: T932 + 20 * MIN }));
    assert(/^<div class="ordlista cad"/.test(cad) && /<div class="sencadav">⚠ la señal caducó a las 9:47 ET<\/div><\/div>$/.test(cad) && /Copiar todo/.test(cad), 'caducada: sigue a la vista, atenuada y con «la señal caducó a las 9:47 ET»');
    const cadC = P.ordenListaPuraHtml(base({ ahoraMs: T932 + 20 * MIN, donde: 'copiloto' }));
    assert(/^<div class="ordlista cad"/.test(cadC) && !/sencadav/.test(cadC), 'en el Copiloto la advertencia ya va justo encima (junto a «Operar en…»): no se repite');
    assert(/^<div class="ordlista"/.test(m) && !/sencadav/.test(m), 'mientras vale, sin advertencia');
    // alternada, sin plataforma, sin contrato
    assert(/<b>Orden lista · E\*TRADE<\/b><span class="fresco">solo en pantalla<\/span>/.test(P.ordenListaPuraHtml(base({ plataforma: 'etrade', cuenta: null, alt: true }))), 'armada para otra plataforma: «solo en pantalla»');
    igual(P.ordenListaPuraHtml(base({ plataforma: null })), `<div class="ordlista vacia" id="ol_${IDC}"><span>Orden lista: <a href="#" class="lnk" onclick="MZ.plataformaCambiar();return false">elige con qué plataforma operas hoy</a></span><a href="#" class="lnk olalt" onclick="MZ.olAlternar('2026-12-14|TSLA|E8');return false">armar para otra plataforma</a></div>`,
      'sin plataforma elegida: «elige con qué plataforma operas hoy» (o ármala aquí para otra)');
    igual([P.ordenListaPuraHtml(base({ s: senal({ payload: {} }) })), P.ordenListaPuraHtml(base({ clave: '' })), P.ordenListaPuraHtml(null)], ['', '', ''], 'sin contrato completo o sin clave: no hay orden lista');
    igual(P.idDomSenal('2026-12-14|BRK.B|E9'), '2026_12_14_BRK_B_E9', 'el id de DOM de la clave');
    assert(!/recomiend|deberías|te conviene|mantén/i.test(m + e + cad), 'la orden lista dice hechos y valores, no recomienda');
    // v75: spec77 A3 · la prima POR CONTRATO del límite frente a la tabla de la academia y a la parte del día: una línea que
    // solo informa (sin tabla del símbolo, nada), en moomoo y en E*TRADE / Schwab, y que no cambia precios ni contratos
    const TSLA = [100, 250, 90, 250, '2026-05-19'];
    const LINEA = /<div class="olorig olrango">[^<]*<\/div>/;
    const mR = P.ordenListaPuraHtml(base({ tabla: TSLA, dia: 0 }));   // lunes: parte baja $100–$150
    assert(/<div class="olorig olrango">Prima \$185 por contrato: dentro del rango de la academia \(\$100–\$250\), fuera de la parte de hoy \(baja, \$100–\$150\)<\/div>/.test(mR),
      '(v75) moomoo, lunes, límite 1.85: «Prima $185 por contrato: dentro del rango de la academia ($100–$250), fuera de la parte de hoy (baja, $100–$150)»', (LINEA.exec(mR) || [''])[0]);
    igual(mR.replace(LINEA, ''), m, '(v75) quitando esa línea, la orden lista es idéntica: ni el límite, ni el Bracket, ni los contratos cambian');
    assert(mR.indexOf('olrango') > mR.indexOf('35 % de $10,000') && mR.indexOf('olrango') < mR.indexOf('Profit Taker'), '(v75) va bajo los contratos y antes de la salida');
    const mJ = P.ordenListaPuraHtml(base({ tabla: TSLA, dia: 3, limiteTxt: '2,10' }));   // jueves: parte alta $200–$250
    assert(/Prima \$210 por contrato: dentro del rango de la academia \(\$100–\$250\) y de la parte de hoy \(alta, \$200–\$250\)/.test(mJ), '(v75) jueves, límite tecleado 2,10: dentro del rango y de la parte de hoy (alta)');
    assert(/Prima \$300 por contrato: fuera del rango de la academia \(\$100–\$250\) y de la parte de hoy \(alta, \$200–\$250\)/.test(P.ordenListaPuraHtml(base({ tabla: TSLA, dia: 4, limiteTxt: '3' }))), '(v75) límite 3: fuera del rango (y de la parte)');
    const eR = P.ordenListaPuraHtml(base({ plataforma: 'etrade', cuenta: null, boton: BOTON, tabla: TSLA, dia: 2 }));   // miércoles: media $150–$200
    assert(/Prima \$185 por contrato: dentro del rango de la academia \(\$100–\$250\) y de la parte de hoy \(media, \$150–\$200\)/.test(eR) && eR.indexOf('olrango') < eR.indexOf('olbtn'), '(v75) E*TRADE: la misma línea, antes del botón de compra');
    assert(/la parte de la próxima sesión \(baja, \$100–\$150\)/.test(P.ordenListaPuraHtml(base({ tabla: TSLA, dia: 5 }))), '(v75) en fin de semana, la parte de la próxima sesión (la del lunes)');
    assert(!/olrango/.test(m) && !/olrango/.test(P.ordenListaPuraHtml(base({ tabla: null, dia: 3 }))) && !/olrango/.test(P.ordenListaPuraHtml(base({ tabla: TSLA, dia: 3, limiteTxt: 'x' }))),
      '(v75) sin tabla del símbolo, o sin un límite que sea número: no se pinta');
    assert(!/olrango/.test(P.ordenListaPuraHtml(base({ tabla: [250, 100, 0, 0, '2026-05-19'], dia: 3 }))), '(v75) con una fila de la tabla que no vale (invertida): tampoco');
    const kR = P.ordenListaCalc(base({ tabla: TSLA, dia: 1 })), k0 = P.ordenListaCalc(base());
    igual([kR.pr, kR.n, kR.auto, kR.limTxt], [k0.pr, k0.n, k0.auto, k0.limTxt], '(v75) ordenListaCalc con la tabla: los mismos precios, contratos y límite');
    igual(kR.rango, { prima: 185, lo: 100, hi: 250, dentro: true, parte: 'baja', banda: [100, 150], enParte: false, finde: false }, '(v75) y el dato del rango (martes: parte baja)');
    igual(k0.rango, null, '(v75) sin tabla, rango null');
  }

  // ════════════════ 7. E1 · preguntar (cuándo sale el cuadro) ════════════════
  {
    const armar = (op) => {
      const reg = { abiertos: [], lecturas: 0 };
      const st = { fila: op.fila === undefined ? { user_id: 'u1', plataforma: 'moomoo', plataforma_cuenta: 'MARGIN', plataforma_fecha: '2026-12-11' } : op.fila, ts: op.ts == null ? 1 : op.ts, modal: false, hoy: op.hoy || DIA, min: op.min == null ? 545 : op.min };
      const M = construir(['preguntarPlataformaSiToca', 'debePreguntarPlataforma', 'plataformaDiaActual', 'plataformaDeFila', 'plataformaDeHoy', 'plataformaNorm', 'cuentaNorm', 'esDiaMercadoNY', 'campoConTexto'], {
        cargarPlanUsuario: async () => { reg.lecturas++; return st.fila; }, planFilaCache: () => st.fila, hoyNY: () => st.hoy, minutoNY: () => st.min,
        $: (s) => (s === '#modalPlataforma' && st.modal ? {} : null), document: { querySelector: (s) => (s === '.modal' && st.modal ? {} : null), activeElement: null },
        abrirPlataformaDia: (o) => { reg.abiertos.push(o); return true; },
      }, { consts: ['_platDia', 'CIERRES_NYSE', 'PLATAFORMAS_DIA', 'CUENTAS_MOOMOO', 'PLAT_PREGUNTA_DESDE_MIN', 'PLAT_PREGUNTA_HASTA_MIN'],
        prefijo: 'let sesionActiva = { user: { id: "u1" } }; const _plan = { ts: 0, leidaOk: 0, vuelo: null };',
        sufijo: 'const __st = (ts) => { _plan.ts = ts; _plan.leidaOk = ts; }; const __plan = () => _plan;', extras: ['__st', '__plan'] });
      M.__st(st.ts);
      return { M, reg, st };
    };
    {
      const { M, reg } = armar({});
      igual([await M.preguntarPlataformaSiToca('abrir'), reg.abiertos], [false, []], 'antes de arrancar() con sesión (listo = false), nunca: las vistas de prueba y el login no lo sacan');
      M._platDia.listo = true;
      igual([await M.preguntarPlataformaSiToca('abrir'), reg.abiertos, reg.lecturas], [true, ['auto'], 1], 'al abrir, lunes 9:05, la última del viernes: lee plan_usuario y abre el cuadro');
    }
    {
      const { M, reg, st } = armar({}); M._platDia.listo = true;
      st.modal = true;
      igual([await M.preguntarPlataformaSiToca('ruta'), reg.abiertos], [false, []], 'con otro cuadro abierto (una orden, el panel…): no encima; vuelve a mirar al minuto');
      st.modal = false;
      M._platDia.masTarde = DIA;
      igual([await M.preguntarPlataformaSiToca('ruta'), reg.lecturas], [false, 0], '«Más tarde»: el redibujo de cada minuto no vuelve a preguntar (y sin red)');
      igual([await M.preguntarPlataformaSiToca('volver'), reg.abiertos, M._platDia.masTarde], [true, ['auto'], ''], 'volver a primer plano (≥ 30 s fuera) es otra apertura: «Más tarde» se borra y se pregunta');
      M._platDia.masTarde = '2026-12-11';
      igual(await M.preguntarPlataformaSiToca('ruta'), true, 'un «Más tarde» de AYER no vale hoy: la Mac que pasa días a la vista pregunta el día nuevo');
    }
    {
      const { M, reg } = armar({ fila: { user_id: 'u1', plataforma: 'moomoo', plataforma_cuenta: 'MARGIN', plataforma_fecha: DIA } }); M._platDia.listo = true;
      igual([await M.preguntarPlataformaSiToca('abrir'), reg.abiertos], [false, []], 'ya confirmada hoy: nada');
    }
    {
      const { M, reg } = armar({ hoy: '2026-12-12' }); M._platDia.listo = true;
      igual(await M.preguntarPlataformaSiToca('abrir'), false, 'sábado: nada');
      M._platDia.directo = true;
      igual([await M.preguntarPlataformaSiToca('abrir'), reg.abiertos, M._platDia.directo], [true, ['push'], false], 'llegó por el aviso de las 9:00 (directo): se abre sin más, una vez');
    }
    {
      const { M } = armar({ min: 961 }); M._platDia.listo = true;
      igual(await M.preguntarPlataformaSiToca('abrir'), false, 'pasadas las 16:00 ET: nada (no hay sesión que operar)');
      const Z = armar({ min: 5 }); Z.M._platDia.listo = true;
      igual(await Z.M.preguntarPlataformaSiToca('ruta'), false, 'a las 0:05 del día nuevo, la Mac a la vista no deja el cuadro abierto toda la noche (desde las 4:00)');
      const S = armar({ fila: { user_id: 'u1', plan: 'PLAN_10' } }); S.M._platDia.listo = true;
      igual(await S.M.preguntarPlataformaSiToca('abrir'), false, 'la base sin la 0027 (la fila no trae las columnas): no se pregunta, guardar fallaría');
      const N = armar({ fila: null, ts: 1 }); N.M._platDia.listo = true;
      igual(await N.M.preguntarPlataformaSiToca('abrir'), true, 'sin fila de plan (nunca guardó nada): se pregunta (el upsert la crea)');
      const L = armar({ fila: null, ts: 0 }); L.M._platDia.listo = true;
      igual(await L.M.preguntarPlataformaSiToca('ruta'), false, 'sin haber leído nunca plan_usuario: no se pregunta (un «sin elegir» que solo es «aún no leí»)');
      const K = armar({ ts: 0 }); K.M._platDia.listo = true;
      igual(await K.M.preguntarPlataformaSiToca('ruta'), false, 'con solo la caché del equipo (quizá de ayer: otro equipo pudo confirmarla hoy), el redibujo no pregunta: espera a leer plan_usuario');
    }
    // rev (jueces) · «leida» = una lectura que TERMINÓ bien en esta carga, y la que va en camino al abrir se espera
    {
      // la del primer ruta() va en camino (red lenta del arranque); el equipo tiene la fila de AYER y Andrés ya confirmó hoy en el iPhone
      const { M, reg, st } = armar({ ts: 0 }); M._platDia.listo = true;
      const pl = M.__plan(); pl.ts = Date.now();   // empezada (el tope de 20 s) pero sin respuesta
      let soltar; pl.vuelo = new Promise(r => { soltar = r; });
      const q = M.preguntarPlataformaSiToca('abrir');
      await respirar();
      igual([reg.abiertos, reg.lecturas], [[], 0], 'al abrir con la lectura de plan_usuario EN CAMINO: espera a esa (ni cuadro con la fila de ayer ni otra lectura)');
      st.fila = { user_id: 'u1', plataforma: 'moomoo', plataforma_cuenta: 'MARGIN', plataforma_fecha: DIA }; pl.leidaOk = Date.now(); soltar(st.fila);
      igual([await q, reg.abiertos], [false, []], '…llega confirmada hoy (en otro equipo): no sale el cuadro que se abría y se cerraba solo');
    }
    {
      const { M, reg } = armar({ ts: 0 }); M._platDia.listo = true;
      const pl = M.__plan(); pl.ts = Date.now();
      let soltar; pl.vuelo = new Promise(r => { soltar = r; });
      const q = M.preguntarPlataformaSiToca('volver');
      soltar(null);   // la lectura FALLA (sin red): _plan.ts quedó puesto, leidaOk no
      igual([await q, reg.abiertos, reg.lecturas], [false, [], 0], 'la lectura en camino falla: sin una lectura buena, no se pregunta con la caché del equipo (quizá de ayer)');
      igual([await M.preguntarPlataformaSiToca('ruta'), reg.abiertos], [false, []], '…ni en el redibujo de cada minuto (antes bastaba con _plan.ts > 0, que se pone ANTES del await)');
      pl.leidaOk = Date.now();
      igual([await M.preguntarPlataformaSiToca('ruta'), reg.abiertos], [true, ['auto']], 'con la primera lectura buena (la de la vista siguiente), el redibujo pregunta');
    }
    const pr = extraer('preguntarPlataformaSiToca');
    assert(/if \(motivo === 'abrir' \|\| motivo === 'volver'\) \{\s*_platDia\.masTarde = '';[\s\S]*?try \{ await \(_plan\.vuelo \|\| cargarPlanUsuario\(\)\); \}/.test(pr) && (pr.match(/await /g) || []).length === 1, 'solo «abrir» y «volver» leen la red (o esperan la lectura en camino); «ruta» decide con lo que hay');
    assert(/leida: _plan\.leidaOk > 0/.test(pr) && !/_plan\.ts > 0/.test(pr), 'leida = leidaOk (una lectura que terminó bien), no _plan.ts');
    {
      // cargarPlanUsuario anota la lectura en camino y leidaOk SOLO con una respuesta buena (la real, con un supabase de juguete)
      let soltarR; const resp = { data: { user_id: 'u1', plan: 'PLAN_10', plataforma: 'moomoo', plataforma_cuenta: 'MARGIN', plataforma_fecha: DIA }, error: null };
      const sbL = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => new Promise(r => { soltarR = r; }) }) }) }) };
      const G = construir(['cargarPlanUsuario', 'planUid', 'planGuardarCache', 'planFilaCache'], { sb: sbL, localStorage: C.localStorageFalso() },
        { consts: ['_plan', 'PLAN_K'], prefijo: 'const sesionActiva = { user: { id: "u1" } };' });
      const q1 = G.cargarPlanUsuario();
      igual([G._plan.ts > 0, G._plan.leidaOk, G._plan.vuelo === null], [true, 0, false], 'empezada: _plan.ts puesto (el tope), leidaOk aún 0 y la lectura en _plan.vuelo');
      igual(await G.cargarPlanUsuario(), null, 'otra llamada sin forzar dentro de los 20 s: la caché (sin esperar), como siempre');
      soltarR(resp); await q1;
      igual([G._plan.leidaOk > 0, G._plan.vuelo, G.planFilaCache().plataforma_fecha], [true, null, DIA], 'terminada bien: leidaOk, sin vuelo y la fila nueva');
      const G2 = construir(['cargarPlanUsuario', 'planUid', 'planGuardarCache', 'planFilaCache'], { sb: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: null, error: { message: 'sin red' } }) }) }) }) }, localStorage: C.localStorageFalso() },
        { consts: ['_plan', 'PLAN_K'], prefijo: 'const sesionActiva = { user: { id: "u1" } };' });
      await G2.cargarPlanUsuario();
      igual([G2._plan.ts > 0, G2._plan.leidaOk, G2._plan.vuelo, G2._plan.err], [true, 0, null, 'sin red'], 'una lectura que FALLA: leidaOk sigue en 0 (no cuenta como leída)');
    }
  }

  // ════════════════ 8. el módulo ENTERO (elegir, cuadro, etiqueta, orden lista, aviso de las 9:00, ⚙) ════════════════
  function cargar(op) {
    op = op || {};
    const almacen = Object.assign({}, op.almacen || {});
    const oyentesSW = {}, oyentesDoc = {}, oyentesWin = {}, historial = [], toasts = [], copias = [], cuerpo = [];
    const nodos = {};
    const N = (s) => nodos[s] || (nodos[s] = nodo({ id: s }));
    const sb = sbFalso(op.enrutar || (() => ({ data: [], error: null })));
    const canal = () => { const c = { on() { return c; }, subscribe() { return c; } }; return c; };
    const vivo = (id) => cuerpo.find(n => n && n.id === id && !n._fuera) || null;
    const qs = (s) => {
      if (s === '.modal') return cuerpo.find(n => n && n.className === 'modal' && !n._fuera) || null;
      if (/^#modal/.test(s)) return vivo(s.slice(1));
      if (s === '#vista') return N('#vista');
      return N(s);
    };
    const body = nodo({ appendChild: (n) => { if (n && n.className === 'toast') toasts.push(n.textContent); else cuerpo.push(n); } });
    const win = { MESA2: { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'k', PROXY_URL: 'https://proxy' },
      supabase: { createClient: () => ({ from: sb.from, channel: canal, auth: { onAuthStateChange() {}, getSession: () => Promise.resolve({ data: { session: null } }) } }) },
      localStorage: { getItem: (k) => (k in almacen ? almacen[k] : null), setItem: (k, v) => { almacen[k] = String(v); }, removeItem: (k) => { delete almacen[k]; } },
      addEventListener: (t, f) => { (oyentesWin[t] = oyentesWin[t] || []).push(f); }, location: { hash: op.hash || '#/informe', search: op.search || '', pathname: '/mesa-2/', reload() {} },
      history: { state: null, replaceState: (_st, _t, url) => historial.push(url) }, URLSearchParams,
      Intl, Date, Math, JSON, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, console,
      fetch: () => Promise.reject(new Error('sin red')),
      navigator: { serviceWorker: { register: () => Promise.resolve(), addEventListener: (t, f) => { oyentesSW[t] = f; } }, userAgent: 'prueba',
        clipboard: { writeText: (v) => { copias.push(v); return Promise.resolve(); } } },
      document: { querySelector: qs, querySelectorAll: () => [], createElement: () => { const n = nodo(); n.remove = () => { n._fuera = true; }; n.listeners = {}; n.addEventListener = (t, f) => { n.listeners[t] = f; }; return n; },
        addEventListener: (t, f) => { (oyentesDoc[t] = oyentesDoc[t] || []).push(f); }, removeEventListener() {}, body, currentScript: { src: './app/main.js?v=74' }, visibilityState: 'visible', activeElement: null } };
    win.window = win;
    vm.createContext(win);
    let cargo = true, error = null;
    try { vm.runInContext(FUENTE, win, { filename: 'main.js' }); } catch (e) { cargo = false; error = String(e && e.stack); }
    return { win, cargo, error, sb, almacen, oyentesSW, oyentesDoc, oyentesWin, historial, toasts, copias, cuerpo, N, nodos, vivo, ev: (t) => vm.runInContext(t, win) };
  }
  const HOY = C.ymdNY();
  const senHoy = (x) => senal(Object.assign({ fecha_ny: HOY, creado_at: new Date(Date.now() - 2 * MIN).toISOString(), payload: { ticket: { symbol: 'TSLA', direccion: 'CALL', strike: 355, exp: HOY, ask: 1.85, spot: 400 } } }, x || {}));
  const claveHoy = `${HOY}|TSLA|E8`, idHoy = claveHoy.replace(/[^A-Za-z0-9]/g, '_');
  const filaPlan = (x) => JSON.stringify(Object.assign({ user_id: 'u1', plan: 'PLAN_10', presupuesto_pct: 35, plataforma: 'moomoo', plataforma_cuenta: 'MARGIN', plataforma_fecha: HOY }, x || {}));
  {
    // a) elegir: optimista, en cola, upsert PARCIAL; E*TRADE/Schwab quedan para «Operar en…» de este equipo
    const escrituras = [];
    const R = cargar({ hash: '#/informe', enrutar: (t, cad) => {
      const up = cad.find(c => c[0] === 'upsert');
      if (t === 'plan_usuario' && up) { escrituras.push(up[1][0]); return { data: Object.assign({ plan: 'PLAN_10' }, up[1][0]), error: null }; }
      return { data: [], error: null };
    } });
    assert(R.cargo, 'main.js entero carga', R.error);
    await respirar();
    R.ev("sesionActiva = { user: { id: 'u1' } };");
    R.almacen.mz_plan_usuario = filaPlan({ plataforma_fecha: '2026-12-11' });
    igual(R.ev('pintarPlataformaDia()'), '<div class="platdia" data-plat="ultima">Última: <b>moomoo · margen</b> · <a href="#" class="platcam" onclick="MZ.plataformaCambiar();return false">¿hoy?</a></div>', 'la etiqueta con la fila del equipo: «Última: moomoo · margen · ¿hoy?»');
    igual(R.N('#platDia').innerHTML, R.ev('pintarPlataformaDia()'), 'en #platDia, encima de la vista');
    R.ev("abrirPlataformaDia('cambiar')");
    const cuadro = R.vivo('modalPlataforma');
    assert(cuadro && cuadro.className === 'modal' && /¿Con qué plataforma operas hoy\?/.test(cuadro.innerHTML) && /class="platbtn on"/.test(cuadro.innerHTML), 'el cuadro es una .modal hija de body, con la última marcada');
    const p = R.ev("plataformaElegir('etrade', 'MARGIN', null)");
    igual([R.ev('JSON.stringify(plataformaDiaActual())'), R.vivo('modalPlataforma'), R.almacen.mz_broker_orden], [JSON.stringify({ columna: true, plataforma: 'etrade', cuenta: null, fecha: HOY }), null, 'etrade'],
      'elegir: AL INSTANTE (E*TRADE, de hoy), el cuadro se cierra y E*TRADE queda como la plataforma de las órdenes de este equipo');
    assert(/Hoy operas en: <b>E\*TRADE<\/b>/.test(R.N('#platDia').innerHTML) && R.toasts.includes('Hoy operas en E*TRADE'), 'la etiqueta ya dice «Hoy operas en: E*TRADE» y un aviso lo confirma');
    await p; await respirar();
    igual(escrituras.length, 1, 'una escritura');
    igual(Object.keys(escrituras[0]).sort(), ['actualizado_at', 'plataforma', 'plataforma_cuenta', 'plataforma_fecha', 'user_id'], 'upsert PARCIAL: solo la plataforma (no pisa el plan, el presupuesto ni «Ocultar pérdidas»)');
    igual([escrituras[0].plataforma, escrituras[0].plataforma_cuenta, escrituras[0].plataforma_fecha, escrituras[0].user_id], ['etrade', null, HOY, 'u1'], '{plataforma: etrade, plataforma_cuenta: null (solo moomoo la lleva), plataforma_fecha: hoy NY}, en SU fila');
    igual([R.ev('_platDia.pend'), R.ev('plataformaDiaActual().plataforma')], [null, 'etrade'], 'guardado: manda la base (la fila devuelta)');
    const a = R.ev("plataformaElegir('moomoo', 'CASH', null)"), b = R.ev("plataformaElegir('moomoo', 'MARGIN', null)");
    igual(R.ev('plataformaDiaActual().cuenta'), 'MARGIN', 'dos toques seguidos: manda el último');
    await a; await b;
    igual(escrituras.slice(1).map(e => e.plataforma_cuenta), ['CASH', 'MARGIN'], 'y las escrituras salen en orden (en cola)');
    igual(R.ev("plataformaElegir('tasty', null, null)").constructor.name, 'Promise', 'una plataforma que no es de la lista no hace nada…');
    igual(escrituras.length, 3, '…ni escribe');
  }
  {
    // b) la escritura falla (base sin la 0027): vuelve a lo de antes, lo dice y no vuelve a preguntar hasta la próxima apertura
    const R = cargar({ hash: '#/cuentas', enrutar: (t, cad) => (t === 'plan_usuario' && cad.some(c => c[0] === 'upsert')
      ? { data: null, error: { message: "Could not find the 'plataforma' column of 'plan_usuario' in the schema cache" } } : { data: [], error: null }) });
    await respirar();
    R.ev("sesionActiva = { user: { id: 'u1' } };");
    R.almacen.mz_plan_usuario = JSON.stringify({ user_id: 'u1', plan: 'PLAN_10' });
    await R.ev("plataformaElegir('moomoo', 'MARGIN', null)");
    igual([R.ev('plataformaDiaActual().plataforma'), R.ev('_platDia.masTarde')], [null, HOY], 'falla: vuelve a lo de la base (nada) y no se vuelve a preguntar hasta la próxima apertura');
    assert(R.toasts.includes('No se pudo guardar la plataforma: falta aplicar la migración 0027 (plataforma del día) en la base'), 'el aviso nombra la migración 0027', R.toasts.join(' | '));
  }
  {
    // c) guardarPlanUsuario: el mensaje de cada columna que falta
    const msj = async (m) => {
      const sb = sbFalso(() => ({ data: null, error: { message: m } }));
      const G = construir(['guardarPlanUsuario', 'planUid', 'planGuardarCache', 'planFilaCache'], { sb, localStorage: C.localStorageFalso() }, { consts: ['_plan', 'PLAN_K'], prefijo: 'const sesionActiva = { user: { id: "u1" } };' });
      try { await G.guardarPlanUsuario({ plataforma: 'moomoo' }); return 'sin error'; } catch (e) { return e.message; }
    };
    igual(await msj("Could not find the 'plataforma_fecha' column of 'plan_usuario' in the schema cache"), 'falta aplicar la migración 0027 (plataforma del día) en la base', 'sin las columnas de la 0027: lo dice');
    igual(await msj("Could not find the 'ocultar_perdidas' column of 'plan_usuario' in the schema cache"), 'falta aplicar la migración 0026 (ocultar pérdidas) en la base', 'la 0026 sigue igual');
    assert(/0012/.test(await msj("Could not find the table 'public.plan_usuario' in the schema cache")), 'sin la tabla, la 0012 de siempre');
    igual(await msj('new row violates check constraint "plan_usuario_plataforma_check"'), 'new row violates check constraint "plan_usuario_plataforma_check"', 'otro error (el check de la 0027), tal cual');
  }
  {
    // d) la orden lista en el módulo: tarjeta del Informe, límite y − / + en sitio, Copiar, la orden de E*TRADE con lo de la tarjeta
    const R = cargar({ hash: '#/informe' });
    await respirar();
    R.ev("sesionActiva = { user: { id: 'u1' } };");
    R.almacen.mz_plan_usuario = filaPlan();
    R.ev("olUsuario('u1'); _ol.saldos.filas = [{ broker: 'moomoo', saldo_neto: 10000, capturado_at: new Date().toISOString() }]; _ol.saldos.ts = Date.now();");
    const s = senHoy();
    const inf = R.ev(`tarjetaSenalInforme(${JSON.stringify(s)}, PLANES.PLAN_10)`);
    assert(inf.includes(`<div class="ordlista" id="ol_${idHoy}" data-plat="moomoo">`) && /Orden lista · moomoo · margen/.test(inf) && /<b class="mono">18<\/b>/.test(inf) && /<b class="mono">2\.06<\/b>/.test(inf) && /<b class="mono">1\.48<\/b>/.test(inf),
      'Informe: la tarjeta de la señal con su «Orden lista» de moomoo margen (18 contratos, TP 2.06, SL 1.48)');
    assert(inf.indexOf('class="ordlista"') > inf.indexOf('gtcplan') && /<\/div>\s*<\/div>$/.test(inf), '…debajo de las líneas del plan, dentro de la tarjeta');
    igual(R.sb.llamadas.filter(l => l.tabla === 'cuenta_snapshots').length, 0, 'con los saldos frescos no se vuelve a preguntar');
    R.ev(`olLimite('${claveHoy}', '1,90')`);
    const res = R.N('#olr_' + idHoy).innerHTML;
    assert(/<b class="mono">2\.11<\/b>/.test(res) && /<b class="mono">1\.52<\/b>/.test(res) && /<b class="mono">18<\/b>/.test(res), 'teclear el límite (1,90): se repinta EN SITIO lo calculado (TP 2.11 · SL 1.52)', res);
    assert(!/olin/.test(res), '…sin tocar el campo del límite (el cursor y el teclado se quedan)');
    R.ev(`olMas('${claveHoy}', 1)`); R.ev(`olMas('${claveHoy}', 1)`); R.ev(`olMas('${claveHoy}', -1)`);
    assert(/<b class="mono">19<\/b>/.test(R.N('#olr_' + idHoy).innerHTML) && /a mano/.test(R.N('#olr_' + idHoy).innerHTML), '− / +: 18 → 19 → 20 → 19, «a mano»');
    for (let i = 0; i < 30; i++) R.ev(`olMas('${claveHoy}', -1)`);
    assert(/<b class="mono">1<\/b>/.test(R.N('#olr_' + idHoy).innerHTML), 'nunca menos de 1');
    R.ev(`olMas('${claveHoy}', 1)`);
    R.ev(`olCopiar('${claveHoy}', 'tp')`); R.ev(`olCopiar('${claveHoy}', 'todo')`); R.ev(`olCopiar('${claveHoy}', 'contrato')`);
    igual(R.copias, ['2.11', `Comprar 2 TSLA ${R.ev(`fechaDiaMes('${HOY}')`)} 355 CALL · Límite 1.90 · Attached Order → Bracket · Profit Taker 2.11 · Stop Loss 1.52`, `TSLA ${R.ev(`fechaDiaMes('${HOY}')`)} 355 CALL`],
      'Copiar: el valor de ahora (TP), «Copiar todo» con lo tecleado y el contrato');
    await respirar();
    assert(R.toasts.includes('Profit Taker copiado: 2.11'), 'y lo dice');
    R.ev(`olLimite('${claveHoy}', 'x')`); R.ev(`olCopiar('${claveHoy}', 'sl')`);
    igual([R.copias.length, R.toasts.includes('Aún no hay ese valor: pon un límite válido.')], [3, true], 'sin un límite válido no se copia nada (ni «undefined»)');
    R.ev(`olLimite('${claveHoy}', '1.9')`);
    // rev (jueces): lo tocado en la orden lista de MOOMOO no pasa a la orden de E*TRADE (el «Operar en E*TRADE» de la fila del
    // Copiloto sigue ahí con la del día en moomoo): antes abría con estos contratos (calculados con el saldo de moomoo) y el límite
    igual(R.ev(`JSON.stringify(ordenListaPre({ senal_id: 101, symbol: 'TSLA', direccion: 'CALL', proposito: 'entrada', limitPrice: '1.85', broker: 'etrade' }))`),
      JSON.stringify({ senal_id: 101, symbol: 'TSLA', direccion: 'CALL', proposito: 'entrada', limitPrice: '1.85', broker: 'etrade' }), 'orden lista de moomoo (2 contratos y 1.90 tocados) y orden de E*TRADE: intacta (el formulario prearma con el saldo de E*TRADE)');
    const intacta = { proposito: 'salida_gtc', posicion_id: 5, senal_id: 101, limitPrice: '2.06' };
    igual(R.ev(`JSON.stringify(ordenListaPre(${JSON.stringify(intacta)}))`), JSON.stringify(intacta), 'una salida (o cualquier orden que no sea la entrada de una señal) pasa intacta');
    igual(R.ev(`JSON.stringify(ordenListaPre({ proposito: 'entrada', senal_id: 999, limitPrice: '1.00' }))`), JSON.stringify({ proposito: 'entrada', senal_id: 999, limitPrice: '1.00' }), 'otra señal sin orden lista tocada: intacta (el formulario prearma como siempre)');
    assert(/^function abrirOrden\(pre\) \{\n  pre = ordenListaPre\(pre \|\| \{\}\);/.test(extraer('abrirOrden')), 'abrirOrden pasa por ordenListaPre antes de nada');
    // la tarjeta flotante lleva la línea de la orden lista (la plataforma del día)
    R.ev(`_senAv.avisos.set('${claveHoy}', { modo: 'nueva', s: ${JSON.stringify(s)}, mov: null, sinSonido: false }); senalesVistasLeer = () => ({}); senalQuitada = () => false;`);
    const fl = R.ev('pintarAvisosSenal()');
    // v75 (rev jueces, spec77 A3): + la prima del límite frente al rango de la academia, en corto (la parte depende del día de hoy)
    const rgFl = R.ev("textoRangoOrdenListaCorto(rangoOrdenLista(1.90, RANGOS_TABLA.TSLA, diaSemanaNY()))");
    assert(/^prima \$190: dentro del rango de la academia(, fuera de la parte| y de la parte) de (hoy|la próxima sesión)$/.test(rgFl), '(v75) la prima de $190 de TSLA: dentro del rango de la academia, con la parte de hoy', rgFl);
    assert(fl.includes('<span class="avsenol">Orden lista · moomoo · margen: 2 × límite 1.90 · Bracket TP 2.11 · SL 1.52 · ' + rgFl + '</span>'), 'la tarjeta flotante: «Orden lista · moomoo · margen: 2 × límite 1.90 · Bracket TP 2.11 · SL 1.52 · prima $190: …»', fl);
    // alternar SOLO en pantalla
    R.ev(`olAlternar('${claveHoy}')`);
    const alt = R.ev(`tarjetaSenalInforme(${JSON.stringify(s)}, PLANES.PLAN_10)`);
    assert(/Orden lista · E\*TRADE<\/b><span class="fresco">solo en pantalla<\/span>/.test(alt) && /Conecta E\*TRADE para operar/.test(alt), 'armar para otra plataforma: E*TRADE (sin sesión aquí: «Conecta E*TRADE para operar»), solo en pantalla');
    igual([R.ev('plataformaDiaActual().plataforma'), R.sb.llamadas.filter(l => l.cadena.some(c => ['insert', 'update', 'upsert', 'delete'].includes(c[0]))).length], ['moomoo', 0], '…no guarda nada: la del día sigue siendo moomoo');
    assert(/<span class="avsenol">Orden lista · moomoo · margen/.test(R.ev('pintarAvisosSenal()')), 'la tarjeta flotante sigue con la del día');
    assert(/<b class="mono">1<\/b>/.test(alt) && /sin saldo de E\*TRADE en la Mesa: 1 contrato/.test(alt) && !/a mano/.test(alt) && /value="1\.85"/.test(alt),
      'lo tocado en moomoo (2 contratos, 1.90) no se ve en la de E*TRADE (la suya: sin saldo, 1 contrato, el ask): lo tecleado va POR PLATAFORMA', alt);
    igual(R.ev(`JSON.stringify(ordenListaPre({ senal_id: 101, proposito: 'entrada', limitPrice: '1.85', broker: 'etrade' }))`), JSON.stringify({ senal_id: 101, proposito: 'entrada', limitPrice: '1.85', broker: 'etrade' }),
      'armada para E*TRADE pero SIN sesión aquí (el formulario abriría otro bróker): intacta');
    R.ev(`olLimite('${claveHoy}', '2.00')`);
    igual(R.N('#ols_' + idHoy).innerHTML, 'al llenarse: GTC a 2.22 (+10 %) · si baja a 1.60 (−20 %) te aviso con Cortar', 'E*TRADE: teclear el límite (2.00) repinta en sitio la salida (GTC 2.22 · corte 1.60)');
    R.ev(`olLimite('${claveHoy}', '1.9')`);
    R.ev(`olAlternar('${claveHoy}')`);   // v83: sin Schwab, el ciclo es moomoo ↔ E*TRADE
    assert(/Orden lista · moomoo · margen<\/b><a /.test(R.ev(`tarjetaSenalInforme(${JSON.stringify(s)}, PLANES.PLAN_10)`)), 'E*TRADE → moomoo: de vuelta a la del día (sin «solo en pantalla»)');
  }
  {
    // d2) rev (jueces): la orden de E*TRADE sale con lo que DICE su orden lista (la de E*TRADE): el límite y los contratos, también
    // los del presupuesto sin tocar; y el formulario REAL (abrirOrden) no los recalcula con su propia lectura del saldo
    const R = cargar({ hash: '#/informe', almacen: { mz_et_tok: 't', mz_et_sec: 's', mz_et_dia: HOY },
      enrutar: (t) => (t === 'cuenta_snapshots' ? { data: [{ broker: 'etrade', saldo_neto: 20000 }], error: null } : { data: [], error: null }) });
    await respirar();
    R.ev("sesionActiva = { user: { id: 'u1' } };");
    igual(R.ev('JSON.stringify(brokersOperables())'), '["etrade"]', 'E*TRADE con sesión en este equipo');
    R.almacen.mz_plan_usuario = filaPlan({ plataforma: 'etrade', plataforma_cuenta: null });
    R.ev("olUsuario('u1'); _ol.saldos.filas = [{ broker: 'etrade', saldo_neto: 5000, capturado_at: new Date().toISOString() }, { broker: 'moomoo', saldo_neto: 10000, capturado_at: new Date().toISOString() }]; _ol.saldos.ts = Date.now();");
    const s = senHoy();
    const inf = R.ev(`tarjetaSenalInforme(${JSON.stringify(s)}, PLANES.PLAN_10)`);
    assert(/Orden lista · E\*TRADE<\/b>/.test(inf) && /<b class="mono">9<\/b>/.test(inf) && /Operar en E\*TRADE/.test(inf), 'la del día es E*TRADE: 9 contratos (35 % de $5,000 ÷ $185) y «Operar en E*TRADE»');
    const base = { senal_id: 101, symbol: 'TSLA', direccion: 'CALL', proposito: 'entrada', limitPrice: '1.85', broker: 'etrade' };
    igual(R.ev(`JSON.stringify(ordenListaPre(${JSON.stringify(base)}))`), JSON.stringify(Object.assign({}, base, { cantidad: 9, cantidad_lista: true })),
      'sin tocar nada: la orden abre con los 9 de la tarjeta (los del presupuesto: cantidad_lista) y su límite');
    R.ev(`olMas('${claveHoy}', 1)`); R.ev(`olLimite('${claveHoy}', '1,80')`);
    igual(R.ev(`JSON.stringify(ordenListaPre(${JSON.stringify(base)}))`), JSON.stringify(Object.assign({}, base, { limitPrice: '1.80', cantidad: 10 })), 'tocados (+ y 1,80): a mano, con el límite tecleado');
    igual(R.ev(`JSON.stringify(ordenListaPre(${JSON.stringify(Object.assign({}, base, { broker: 'schwab' }))}))`), JSON.stringify(Object.assign({}, base, { broker: 'schwab' })), 'la orden de OTRO bróker (Schwab): intacta');
    // la tarjeta alternada a moomoo: lo de E*TRADE no se ve ahí ni pasa; la flotante sigue con la del día (E*TRADE, lo tocado)
    R.ev(`olAlternar('${claveHoy}')`);   // v83: E*TRADE → moomoo directo (sin Schwab en medio)
    const moo = R.ev(`tarjetaSenalInforme(${JSON.stringify(s)}, PLANES.PLAN_10)`);
    assert(/Orden lista · moomoo<\/b><span class="fresco">solo en pantalla/.test(moo) && /<b class="mono">18<\/b>/.test(moo) && /value="1\.85"/.test(moo), 'alternada a moomoo: sus 18 (35 % de $10,000) y el ask, no lo tocado para E*TRADE');
    igual(R.ev(`JSON.stringify(ordenListaPre(${JSON.stringify(base)}))`), JSON.stringify(base), 'y «Operar en E*TRADE» con la tarjeta armada para moomoo: intacta');
    R.ev(`_senAv.avisos.set('${claveHoy}', { modo: 'nueva', s: ${JSON.stringify(s)}, mov: null, sinSonido: false }); senalesVistasLeer = () => ({}); senalQuitada = () => false;`);
    const rgEt = R.ev("textoRangoOrdenListaCorto(rangoOrdenLista(1.80, RANGOS_TABLA.TSLA, diaSemanaNY()))");
    assert(R.ev('pintarAvisosSenal()').includes('<span class="avsenol">Orden lista · E*TRADE: 10 × límite 1.80 · al llenarse GTC 2.00 · corte 1.44 · ' + rgEt + '</span>') && /^prima \$180: /.test(rgEt),
      'la tarjeta flotante: la del día (E*TRADE) con lo tocado PARA ELLA (y su prima, $180, frente al rango)', R.ev('pintarAvisosSenal()'));
    R.ev(`olAlternar('${claveHoy}')`);   // moomoo → E*TRADE (la del día)
    // sin saldo de E*TRADE en la tarjeta: solo el límite (el formulario prearma con lo que lea, como siempre)
    R.ev("_ol.saldos.filas = [{ broker: 'moomoo', saldo_neto: 10000, capturado_at: new Date().toISOString() }]; _ol.est.clear();");
    igual(R.ev(`JSON.stringify(ordenListaPre(${JSON.stringify(base)}))`), JSON.stringify(base), 'sin saldo de E*TRADE en la tarjeta («…: 1 contrato»): ningún N (el formulario prearma con el que lea)');
    // el formulario REAL: abre con los 9 de la tarjeta y la lectura de cuenta_snapshots del formulario ($20,000) no los pisa
    R.ev("_ol.saldos.filas = [{ broker: 'etrade', saldo_neto: 5000, capturado_at: new Date().toISOString() }];");
    R.N('#oPt').options = []; R.N('#oPt').value = 'LIMIT'; R.N('#oTipo').value = 'CALL'; R.N('#oAcc').value = 'compra'; R.N('#oPrecio').value = '1.85'; R.N('#oQty').value = '';
    R.ev(`abrirOrden(${JSON.stringify(base)})`);
    const hoja = R.vivo('modalOrden');
    assert(hoja && /id="oQty" type="number" inputmode="numeric" min="1" step="1" value="9"/.test(hoja.innerHTML) && /id="oPrecio" type="number" inputmode="decimal" step="0\.01" value="1\.85"/.test(hoja.innerHTML),
      'abrirOrden: la hoja de E*TRADE abre con 9 contratos y el límite 1.85 de la tarjeta');
    igual([R.ev('_ord.qtyManual'), R.ev('_ord.qtyLista')], [true, true], 'los de la tarjeta sin tocar: no se prearman encima…');
    R.N('#oQty').value = '9';
    await respirar(); await respirar(); await respirar();
    igual([R.ev('!!_ord.ctx'), R.ev('_ord.ctx.saldoBroker'), R.N('#oQty').value], [true, 20000, '9'], '…ni cuando el formulario lee su saldo ($20,000): sigue diciendo 9, lo mismo que la tarjeta');
    hoja.listeners.input({ target: { id: 'oPrecio' } });
    igual([R.ev('_ord.qtyManual'), R.ev('_ord.qtyLista'), R.N('#oQty').value], [false, false, 37], 'cambiar el límite EN el formulario: se prearma como siempre (35 % de $20,000 ÷ $185 = 37)');
    R.ev('cerrarOrden()');
    R.ev(`abrirOrden(${JSON.stringify(Object.assign({}, base, { cantidad: 10 }))})`);
    igual([R.ev('_ord.qtyManual'), R.ev('_ord.qtyLista')], [true, false], 'los tocados con − / + en la tarjeta (sin cantidad_lista) son «a mano»…');
    R.vivo('modalOrden').listeners.input({ target: { id: 'oPrecio' } });
    igual(R.ev('_ord.qtyManual'), true, '…y cambiar el límite en el formulario no los toca');
    R.ev(`abrirOrden(${JSON.stringify(Object.assign({}, base, { cantidad: 9, cantidad_lista: true }))})`);
    R.vivo('modalOrden').listeners.input({ target: { id: 'oQty' } });
    R.vivo('modalOrden').listeners.input({ target: { id: 'oPrecio' } });
    igual([R.ev('_ord.qtyManual'), R.ev('_ord.qtyLista')], [true, false], 'teclear la cantidad en el formulario: a mano (ya no se suelta con el límite)');
    R.ev('cerrarOrden()');
  }
  {
    // e) el Copiloto: la orden lista debajo de «Operar en…», y ese botón para la plataforma del día con sesión aquí
    const hoyEt = HOY;
    const R = cargar({ hash: '#/copiloto', almacen: { mz_et_tok: 't', mz_et_sec: 's', mz_et_dia: hoyEt, mz_sw_tok: 't', mz_sw_ref: 'r', mz_sw_exp: String(Date.now() + 3600000), mz_sw_ref_ts: String(Date.now()) } });
    await respirar();
    R.ev("sesionActiva = { user: { id: 'u1' } };");
    // v83: el equipo aún guarda tokens viejos de Schwab (mz_sw_*) y la del día guardada es «schwab»: Schwab no se ofrece y la
    // orden lista es de moomoo (la migración schwab → moomoo)
    R.almacen.mz_plan_usuario = filaPlan({ plataforma: 'schwab', plataforma_cuenta: null });
    const ops = R.ev('brokersOperables()');
    igual(ops, ['etrade'], '(v83) con tokens viejos de Schwab en el equipo, solo E*TRADE se puede operar');
    igual(R.ev('plataformaDiaActual().plataforma'), null, '(v83) la del día guardada «schwab» se lee «sin elegir» (la orden lista usa moomoo por defecto)');
    igual(R.ev('(() => { _motor.ticket = null; const t = motorTicketActual(); _motor.ticket = null; return [t.broker, t.delDia]; })()'), ['moomoo', false], '(v83) el ticket del motor con «schwab» guardado: moomoo, sin «la del día» (como en v82)');
    const s = senHoy();
    const cop = R.ev(`tarjetaSenal(${JSON.stringify(s)}, [], { elegida: 'etrade', ops: ${JSON.stringify(ops)} })`);
    assert(/Operar en E\*TRADE<\/button><\/div>/.test(cop) && !/Schwab/.test(cop), '(v83) la fila de siempre («Operar en E*TRADE»), sin rastro de Schwab', cop.slice(0, 300));
    assert(/<\/button><\/div>(<div class="sencadav">[^<]*<\/div>)?<div class="ordlista" id="ol_[^"]+" data-plat="moomoo">/.test(cop) && /Orden lista · moomoo<\/b>/.test(cop), 'la orden lista (moomoo) va debajo de la fila (Registrar mi fill · Operar en…)');
    // rev (jueces): sin sesión de esa plataforma aquí, la nota no promete que «Operar en…» (el de otro bróker) lleve estos contratos
    const pS = R.ev(`ordenListaPuraHtml(Object.assign(olContexto('${claveHoy}', ${JSON.stringify(s)}, 'copiloto', { plataforma: 'etrade' }), { operable: false }))`);
    assert(/Sin sesión de E\*TRADE en este equipo: conéctala \(Cuentas\) para comprar aquí con estos contratos y este límite\./.test(pS) && !/«Operar en…» \(arriba\)/.test(pS), 'sin sesión de E*TRADE aquí: «conéctala», no «Operar en… abre la orden con estos contratos»');
    igual(R.ev(`olContexto('${claveHoy}', ${JSON.stringify(s)}, 'copiloto', { plataforma: 'etrade' }).operable`), true, 'olContexto dice si la plataforma de la orden lista tiene sesión aquí (E*TRADE sí)');
    igual(R.ev(`olContexto('${claveHoy}', ${JSON.stringify(s)}, 'copiloto').operable`), undefined, '…y moomoo no se opera desde la Mesa (sin «operable»)');
    igual(R.ev(`(() => { const o = olContexto('${claveHoy}', ${JSON.stringify(s)}, 'copiloto'); return [o.tabla, o.dia === diaSemanaNY()]; })()`), [[100, 250, 90, 250, '2026-05-19'], true],
      '(v75, A3) olContexto lleva la fila de TSLA de la tabla de la academia y el día NY (para la línea de la prima)');
    igual(R.ev(`olContexto('${claveHoy}', Object.assign(${JSON.stringify(s)}, { symbol: 'SPXW' }), 'copiloto').tabla`), [400, 600, 380, 620, '2026-05-19'], '(v75, A3) SPXW usa la fila de SPX');
    const reg = R.ev(`tarjetaSenal(${JSON.stringify(s)}, [{ senal_id: ${s.id} }], { elegida: 'etrade', ops: [] })`);
    assert(!/ordlista/.test(reg) && /ya registraste tu fill/.test(reg), 'con el fill ya registrado: sin orden lista');
    R.almacen.mz_plan_usuario = filaPlan({ plataforma: null, plataforma_cuenta: null, plataforma_fecha: null });
    const sin = R.ev(`tarjetaSenal(${JSON.stringify(s)}, [], { elegida: 'etrade', ops: [] })`);
    // v83 (Andrés: «la plataforma del día por defecto pasa a ser moomoo»): sin elegir, la orden lista se arma para moomoo (las dos
    // cuentas); la etiqueta sigue diciendo «sin elegir» y la pregunta diaria no cambia
    assert(!/ordlista vacia/.test(sin) && /data-plat="moomoo"/.test(sin) && /Orden lista · moomoo<\/b>/.test(sin) && /Operar en/.test(sin) && !/Schwab/.test(sin), '(v83) sin plataforma: la orden lista por defecto es moomoo, con la fila de siempre', sin.slice(0, 300));
    igual(R.ev('plataformaDiaActual().plataforma'), null, '(v83) …pero la del día sigue «sin elegir» (no se guarda nada)');
    // el redibujo no pisa el límite que se teclea
    const vista = R.N('#vista');
    const campo = { tagName: 'INPUT', classList: { contains: (c) => c === 'olin' }, id: 'olL_x' };
    vista.contains = (a) => a === campo;
    R.win.document.activeElement = campo;
    igual([R.ev('ordenListaEnUso()'), R.ev('copilotoEnUso()')], [true, true], 'con el límite de una orden lista enfocado: en uso (el Copiloto no se repinta entero)');
    R.win.document.activeElement = null;
    igual([R.ev('ordenListaEnUso()'), R.ev('copilotoEnUso()')], [false, false], 'sin foco: no');
    assert(/if \(!ordenListaEnUso\('informe'\)\) \{ \$\('#vista'\)\.innerHTML = h; vistaAnotar\('informe'\); \}/.test(extraer('vistaInforme')), 'el Informe tampoco pisa el campo (espera al siguiente redibujo) y anota que #vista es el Informe');
    assert(/pintarConservandoFoco\(\$\('#vista'\), h\); vistaAnotar\('copiloto'\);/.test(extraer('vistaCopiloto')), '…y el Copiloto, que lo es él');
    // rev (jueces) · el foco OLVIDADO en un .olin no congela nada ni frena otra pestaña
    R.win.document.activeElement = campo; R.ev('_ol.foco = null;');
    vista.dataset = { tab: 'informe' };
    igual([R.ev("ordenListaEnUso('informe')"), R.ev("ordenListaEnUso('copiloto')"), R.ev('copilotoEnUso()')], [true, false, false],
      'el .olin del INFORME enfocado: frena el Informe, no el Copiloto (el aviso tocado ya no deja el Informe con el título «Copiloto» y la señal sin abrir)');
    vista.dataset = { tab: 'copiloto' };
    igual([R.ev("ordenListaEnUso('informe')"), R.ev('copilotoEnUso()')], [false, true], 'el del COPILOTO: frena el Copiloto, no el Informe (en el iPhone ruta() no vacía #vista)');
    const gin = { tagName: 'INPUT', classList: { contains: (c) => c === 'gin' }, id: 'g_x' };
    vista.contains = (a) => a === campo || a === gin;
    R.win.document.activeElement = gin;
    igual(R.ev('copilotoEnUso()'), true, 'un .gin del gestor en el Copiloto: en uso como siempre (sin tope de tiempo)');
    vista.dataset = { tab: 'informe' };
    igual(R.ev('copilotoEnUso()'), false, '…pero no si #vista ya no es el Copiloto');
    R.win.document.activeElement = campo; vista.dataset = { tab: 'informe' };
    R.ev('_ol.foco = null;'); igual(R.ev("ordenListaEnUso('informe')"), true, 'foco recién visto: en uso');
    R.ev('_ol.tecla = Date.now() - 14000;'); igual(R.ev("ordenListaEnUso('informe')"), true, 'a los 14 s sin teclas: todavía');
    R.ev('_ol.tecla = Date.now() - 16000;'); igual(R.ev("ordenListaEnUso('informe')"), false, 'a los 16 s sin teclas (en el iPhone el teclado decimal no tiene «Listo»): el Informe se vuelve a pintar (la E5 de 9:45, «caducada», los tickers)');
    R.ev(`olLimite('${claveHoy}', '1.8')`);
    igual([R.ev("ordenListaEnUso('informe')"), R.ev('OL_EN_USO_MS')], [true, 15000], 'una tecla (olLimite) lo vuelve a frenar 15 s');
    // al CAMBIAR de pestaña, el campo enfocado de la que se deja se suelta (blur)
    let blurs = 0; campo.blur = () => { blurs++; }; gin.blur = () => { blurs++; };
    igual([R.ev('soltarCampoVista()'), blurs], [true, 1], 'soltarCampoVista: blur del .olin enfocado en #vista');
    R.win.document.activeElement = gin; igual([R.ev('soltarCampoVista()'), blurs], [true, 2], '…y del .gin del gestor');
    R.win.document.activeElement = { tagName: 'INPUT', classList: { contains: () => false }, blur: () => { blurs++; } };
    igual([R.ev('soltarCampoVista()'), blurs], [false, 2], 'otro campo (la hoja de la orden, la calculadora): no se toca');
    R.win.document.activeElement = null;
    const ru = extraer('ruta');
    assert(/const vengo = _rutaTab; _rutaTab = tab;\n  if \(vengo !== tab && typeof soltarCampoVista === 'function'\) soltarCampoVista\(\);/.test(ru) && ru.indexOf('soltarCampoVista()') < ru.indexOf('return vistaInforme'), 'ruta(): al cambiar de pestaña suelta el campo ANTES de pintar la de destino');
    {
      // de punta a punta: Informe con el .olin enfocado → el aviso tocado lleva al Copiloto → se pinta y la señal se resalta
      const R2 = cargar({ hash: '#/informe' });
      await respirar();
      R2.ev("sesionActiva = { user: { id: 'u1' } }; _rutaTab = 'informe';");
      const v2 = R2.N('#vista'); v2.dataset = { tab: 'informe' }; v2.innerHTML = '<informe>';
      const olin = { tagName: 'INPUT', classList: { contains: (c) => c === 'olin' }, id: 'olL_x', blur() { R2.win.document.activeElement = null; } };
      v2.contains = (a) => a === olin; R2.win.document.activeElement = olin;
      let resaltado = 0; R2.ev('resaltarSenalPendiente = () => {};'); R2.win.__res = () => { resaltado++; }; R2.ev('resaltarSenalPendiente = () => { __res(); };');
      R2.win.location.hash = '#/copiloto';
      await R2.ev('ruta()').catch(() => {});
      for (let i = 0; i < 6; i++) await respirar();
      igual([R2.win.document.activeElement, v2.dataset.tab, v2.innerHTML !== '<informe>', resaltado > 0], [null, 'copiloto', true, true],
        'el .olin del Informe quedó enfocado y se toca el aviso: el Copiloto SE PINTA (data-tab copiloto) y resalta la señal (B2)');
    }
  }
  {
    // f) el aviso de las 9:00: el mensaje del SW abre el cuadro; ?plataforma=1 al cargar lo deja para cuando haya sesión
    const R = cargar({ hash: '#/copiloto' });
    await respirar();
    R.ev("sesionActiva = { user: { id: 'u1' } };");
    R.oyentesSW.message({ data: { tipo: 'navegar', url: '#/informe', plataforma: true } });
    igual(R.win.location.hash, '#/informe', 'el aviso lleva al Informe…');
    assert(R.vivo('modalPlataforma') && /¿Con qué plataforma operas hoy\?/.test(R.vivo('modalPlataforma').innerHTML), '…y abre el cuadro directo');
    R.ev('plataformaMasTarde()');
    igual([R.vivo('modalPlataforma'), R.ev('_platDia.masTarde')], [null, HOY], '«Más tarde»: se cierra sin guardar');
    R.ev('sesionActiva = null;');
    R.oyentesSW.message({ data: { tipo: 'navegar', url: '#/informe', plataforma: true } });
    igual([R.vivo('modalPlataforma'), R.ev('_platDia.directo')], [null, true], 'sin sesión (en el login): no se abre encima; queda para cuando entre');
    R.oyentesSW.message({ data: { tipo: 'navegar', url: '#/informe', plataforma: 'si' } });
    R.oyentesSW.message({ data: { tipo: 'navegar', url: '#/copiloto' } });
    igual(R.cuerpo.filter(n => n.id === 'modalPlataforma').length, 1, 'otro valor o ningún «plataforma» en el mensaje: nada');
    const U = cargar({ search: '?plataforma=1', hash: '#/informe' });
    await respirar();
    igual([U.ev('_platDia.directo'), U.historial], [true, ['/mesa-2/#/informe']], '?plataforma=1 (Mesa cerrada): queda «directo» y el parámetro se limpia de la barra');
    const V = cargar({ search: '?plataforma=2&x=1', hash: '#/informe' });
    await respirar();
    igual([V.ev('_platDia.directo'), V.historial], [false, ['/mesa-2/?x=1#/informe']], 'otro valor: se limpia y se ignora (lo demás de la URL se queda)');
    const fx = extraer('arrancar');
    assert(/if \(!_platDia\.listo\) \{ _platDia\.listo = true; setTimeout\(\(\) => \{ preguntarPlataformaSiToca\('abrir'\)\.catch\(\(\) => \{\}\); \}, 1800\); \}/.test(fx), 'arrancar() con sesión: la pregunta al abrir, una vez');
    assert(/_ocultaDesde >= 30000\) setTimeout\(\(\) => \{ try \{ preguntarPlataformaSiToca\('volver'\)/.test(FUENTE), 'al volver tras ≥ 30 s fuera: otra apertura');
    const ru = extraer('ruta');
    assert(ru.indexOf("pintarPlataformaDia(); preguntarPlataformaSiToca('ruta');") > 0 && ru.indexOf('pintarPlataformaDia()') < ru.indexOf('await '), 'ruta(): la etiqueta y la pregunta de cada minuto, antes del primer await (sin red)');
    assert(/if \(typeof pintarPlataformaDia === 'function'\) pintarPlataformaDia\(\);/.test(extraer('planGuardarCache')), 'la etiqueta (y ⚙) se repinta con cada fila de plan leída o guardada');
  }
  {
    // g) la etiqueta solo en el Informe y el Copiloto, con sesión y con el plan leído
    const R = cargar({ hash: '#/cuentas' });
    await respirar();
    R.ev("sesionActiva = { user: { id: 'u1' } };");
    R.almacen.mz_plan_usuario = filaPlan();
    igual(R.ev('pintarPlataformaDia()'), '', 'en Cuentas, nada');
    R.win.location.hash = '#/copiloto';
    assert(/Hoy operas en: <b>moomoo · margen<\/b>/.test(R.ev('pintarPlataformaDia()')), 'en el Copiloto, «Hoy operas en: moomoo · margen · Cambiar»');
    delete R.almacen.mz_plan_usuario; R.ev('_plan.fila = undefined; _plan.ts = 0; _plan.leidaOk = 0;');
    igual(R.ev('pintarPlataformaDia()'), '', 'sin haber leído el plan: nada (no un «sin elegir» falso)');
    R.ev('_plan.ts = 1;');
    igual(R.ev('pintarPlataformaDia()'), '', 'rev (jueces): una lectura EMPEZADA (o fallida) tampoco cuenta como leída');
    R.ev('_plan.leidaOk = 1; _plan.fila = null;');
    assert(/sin elegir/.test(R.ev('pintarPlataformaDia()')), 'leído y sin fila: «sin elegir · Elegir»');
    // la pregunta que salió sola se va cuando la de hoy queda confirmada (en otro equipo: llega con la lectura del plan)
    R.ev("abrirPlataformaDia('auto')");
    R.ev(`planGuardarCache({ user_id: 'u1', plan: 'PLAN_10', plataforma: 'moomoo', plataforma_cuenta: 'MARGIN', plataforma_fecha: '2026-12-11' })`);
    assert(R.vivo('modalPlataforma'), 'una lectura que sigue sin la de hoy: el cuadro se queda');
    R.ev(`planGuardarCache({ user_id: 'u1', plan: 'PLAN_10', plataforma: 'moomoo', plataforma_cuenta: 'MARGIN', plataforma_fecha: hoyNY() })`);
    igual(R.vivo('modalPlataforma'), null, 'confirmada hoy en otro equipo: el cuadro que salió solo se cierra');
    R.ev("abrirPlataformaDia('cambiar')");
    R.ev(`planGuardarCache({ user_id: 'u1', plan: 'PLAN_10', plataforma: 'moomoo', plataforma_cuenta: 'MARGIN', plataforma_fecha: hoyNY() })`);
    assert(R.vivo('modalPlataforma'), '…pero el que abrió Andrés con «Cambiar» no se toca');
    R.ev('cerrarPlataformaDia()');
    // rev (jueces): la etiqueta va SIEMPRE justo encima de #vista, debajo de las franjas: #avisoPush llega después (espera su
    // consulta) y se insertaba DEBAJO de la etiqueta (con la franja fija de «versión nueva», la etiqueta quedaba primera y tapada)
    const padre = { hijos: [], insertBefore(n, ref) { this.hijos = this.hijos.filter(x => x !== n); const i = this.hijos.indexOf(ref); this.hijos.splice(i < 0 ? this.hijos.length : i, 0, n); n.parentNode = this; this.movidas = (this.movidas || 0) + 1; } };
    const pd = R.N('#platDia'), ap = R.N('#avisoPush'), vi = R.N('#vista');
    padre.hijos = [pd, ap, vi]; [pd, ap, vi].forEach(n => { n.parentNode = padre; });
    Object.defineProperty(pd, 'nextSibling', { get: () => padre.hijos[padre.hijos.indexOf(pd) + 1] || null, configurable: true });
    R.ev('pintarPlataformaDia()');
    igual(padre.hijos.map(n => n.id), ['#avisoPush', '#platDia', '#vista'], 'la franja de avisos llegó después y quedó debajo: la etiqueta se mueve justo encima de #vista');
    R.ev('pintarPlataformaDia()');
    igual(padre.movidas, 1, 'ya en su sitio: no se vuelve a tocar el DOM');
    R.win.location.hash = '#/cuentas'; padre.hijos = [pd, ap, vi];
    R.ev('pintarPlataformaDia()');
    igual([padre.hijos.map(n => n.id), padre.movidas], [['#platDia', '#avisoPush', '#vista'], 1], 'sin etiqueta (en Cuentas, vacía): no se mueve nada');
    R.win.location.hash = '#/copiloto';
  }
  {
    // h) window.MZ, doctrina (nada envía órdenes ni escribe salvo la plataforma), CSS, versión, sw.js
    const M = C.cargarModuloEntero({ src: './app/main.js?v=74' });
    assert(M.cargo, 'el módulo entero carga', M.error);
    if (M.cargo) {
      igual(['plataformaElegir', 'plataformaMasTarde', 'plataformaCambiar', 'olLimite', 'olMas', 'olAlternar', 'olCopiar'].map(k => typeof M.win.MZ[k]), Array(7).fill('function'), 'window.MZ: lo nuevo cuelga de MZ…');
      igual(['abrirCuenta', 'abrirOrden', 'abrirSenales', 'senalVer', 'quitarSenal', 'avisoPushActivar'].map(k => typeof M.win.MZ[k]), Array(6).fill('function'), '…sin pisar lo de antes');
    }
    const NUEVAS = PURAS.slice(0, PURAS.indexOf('calcNum')).concat(['olUsuario', 'plataformaDiaActual', 'plataformasConectadas', 'pintarPlataformaDia', 'pintarCuentaPlataforma', 'abrirPlataformaDia', 'cerrarPlataformaDia',
      'plataformaCambiar', 'plataformaMasTarde', 'ordenListaSalidaHtml', 'olRefrescarPlataforma', 'olRuta', 'plataformaElegir', 'preguntarPlataformaSiToca', 'cargarSaldosOL', 'olSaldosLocales', 'olVer', 'olBoton', 'olContexto', 'ordenListaHtml',
      'olCortaDeSenal', 'olRepintarRes', 'olRepintarTodo', 'olLimite', 'olMas', 'olAlternar', 'olCopiar', 'ordenListaPre', 'plOrdenLista', 'ordenListaEnUso']);
    const todo = NUEVAS.map(extraer).join('\n');
    ['ordenPreview', 'ordenPlace', 'etPost', 'swPost', 'place_order', 'unlock', 'pedirPin', 'cortarPosicion'].forEach(t => assert(!todo.includes(t), 'lo nuevo no toca «' + t + '»: nada envía órdenes'));
    igual([(todo.match(/\.(insert|update|upsert)\(/g) || []), (todo.match(/from\('[a-z_]+'\)[^;\n]*\.delete\(/g) || []), (todo.match(/\.delete\(/g) || []).length],
      [[], [], (todo.match(/_ol\.alt\.delete\(/g) || []).length], 'ni escribe en la base por su cuenta (el único .delete es el de un Map en memoria: _ol.alt)…');
    igual((todo.match(/guardarPlanUsuario\(/g) || []).length, 1, '…salvo la elección de la plataforma (guardarPlanUsuario, en plataformaElegir)');
    assert(/guardarPlanUsuario\(\{ plataforma, plataforma_cuenta: cuenta, plataforma_fecha: hoy \}\)/.test(extraer('plataformaElegir')), 'que escribe SOLO plataforma, plataforma_cuenta y plataforma_fecha');
    igual((todo.match(/sb\.from\('([a-z_]+)'\)/g) || []), ["sb.from('cuenta_snapshots')"], 'y solo LEE cuenta_snapshots (los saldos)');
    assert(!/\bconfirm\(|\bprompt\(|\balert\(/.test(todo), 'sin confirm(), prompt() ni alert()');
    assert(/navigator\.clipboard\.writeText\(v\)/.test(extraer('olCopiar')) && !/await /.test(extraer('olCopiar')), 'Copiar pide el portapapeles dentro del toque (sin await antes: iOS)');
    const css = (INDEX.match(/<style>[\s\S]*?<\/style>/) || [''])[0];
    ['.platdiaw{', '.platdiaw:empty{display:none}', '.platbtns{display:grid;grid-template-columns:1fr 1fr', '.platbtn.on{', '.ordlista{', '.ordlista.cad{opacity:.75}', '.olfila{', 'input.olin{', '.olcp{', '.olcptodo{', '.avsent .avsenol{']
      .forEach(x => assert(css.includes(x), 'CSS: ' + x));
    // v82 (juez): el aviso de «versión nueva» es una barra arriba del todo y baja la página ENTERA (body.con-vernueva): la etiqueta
    // y las franjas de encima de la vista quedan debajo sin margen propio (con él bajarían dos veces)
    assert(css.includes('body.con-vernueva{padding-top:var(--vernueva-alto,64px)}') && !/body\.con-vernueva[^{]*#platDia/.test(css),
      'rev (jueces) → v82: con el aviso de «versión nueva» baja la página entera: la etiqueta no queda tapada y no lleva margen propio');
    assert(!/body\.con-vernueva :is\(#avisoBrk,#avisoPush,#platDia\)/.test(css), '…ni las franjas de debajo (2 px, el de siempre, sin hueco repetido)');
    assert(/\.ordlista\{[^}]*overflow-wrap:anywhere/.test(css) && /\.platbtn\{[^}]*overflow-wrap:anywhere/.test(css) && /\.platdia\{[^}]*overflow-wrap:anywhere/.test(css), 'a 375 px nada desborda de lado');
    assert(/config\.js\?v=83"/.test(INDEX) && /app\/main\.js\?v=83"/.test(INDEX) && /const VER = 'mesa2-v72';/.test(SW), 'la versión es la v81 (index ?v=83, sw mesa2-v72)');
    const corr = fs.readFileSync(path.join(__dirname, 'correr_suites.sh'), 'utf8');
    assert(/ test_plataforma\.js[ ;]/.test(corr), 'correr_suites.sh corre esta suite');
  }

  // ════════════════ 9. sw.js · el aviso de las 9:00 ════════════════
  {
    const oy = {}, mostradas = [], abiertas = [], mensajes = [];
    let clientes = [];
    const ctx = { self: { addEventListener: (t, f) => { oy[t] = f; }, registration: { scope: 'https://avaldano2211.github.io/mesa-2/', showNotification: (t, op) => { mostradas.push({ t, op }); return Promise.resolve(); } },
      clients: { matchAll: () => Promise.resolve(clientes), openWindow: (u) => { abiertas.push(u); return Promise.resolve(null); } } },
      location: { origin: 'https://avaldano2211.github.io' }, URL, Promise, console, caches: {}, fetch: () => Promise.reject(new Error('x')) };
    vm.createContext(ctx); vm.runInContext(SW, ctx, { filename: 'sw.js' });
    const push = async (d) => { let p = null; oy.push({ data: { json: () => d, text: () => JSON.stringify(d) }, waitUntil: (x) => { p = x; } }); await p; return mostradas[mostradas.length - 1]; };
    const a = await push({ titulo: '¿Con qué plataforma operas hoy?', cuerpo: 'Ayer: moomoo margen. Toca para confirmar o cambiar.', tag: 'plataforma-2026-12-14', data: { tipo: 'plataforma', url: '#/informe' } });
    igual([a.t, a.op.body, a.op.data, a.op.requireInteraction], ['¿Con qué plataforma operas hoy?', 'Ayer: moomoo margen. Toca para confirmar o cambiar.', { url: '#/informe', tipo: 'plataforma' }, undefined],
      'el aviso de las 9:00 guarda su tipo (y se cierra solo: no es de entrada)');
    const cli = { url: 'https://avaldano2211.github.io/mesa-2/#/copiloto', focus() { return Promise.resolve(cli); }, postMessage: (m) => mensajes.push(m) };
    const tocar = async (data) => { let p = null; oy.notificationclick({ notification: { data, close() {} }, waitUntil: (x) => { p = x; } }); await p; };
    clientes = [cli];
    await tocar(a.op.data);
    igual(mensajes, [{ tipo: 'navegar', url: '#/informe', plataforma: true }], 'con la Mesa abierta: navegar al Informe con plataforma: true (la app abre el cuadro)');
    clientes = [];
    await tocar(a.op.data);
    igual(abiertas, ['https://avaldano2211.github.io/mesa-2/?plataforma=1#/informe'], 'con la Mesa cerrada: ./?plataforma=1#/informe');
    const CL = '2026-12-14|TSLA|E8';
    const s = await push({ titulo: '🐟 CT15A · COMPRAR CALL · TSLA', cuerpo: 'Orden lista · moomoo margen: TSLA 355C 12-dic · límite 1.85 · Bracket TP 2.06 · SL 1.48 · vale hasta 9:47 ET', tag: 'senal-' + CL,
      data: { tipo: 'senal', senal: CL, vale_hasta: '2026-12-14T09:47:10-05:00', url: '#/copiloto', plataforma: 'moomoo' } });
    igual([s.op.requireInteraction, s.op.data], [true, { url: '#/copiloto', senal: CL, tipo: 'senal' }], 'el push de señal con data.plataforma (worker parte 2): como en la parte 1');
    clientes = [cli];
    await tocar(s.op.data);
    igual(mensajes[1], { tipo: 'navegar', url: '#/copiloto', senal: CL }, 'tocarlo sigue abriendo ESA señal (sin «plataforma»)');
    const o = await push({ titulo: 'x', cuerpo: 'y', tipo: 'otra', url: '#/informe' });
    await tocar(o.op.data);
    igual([o.op.data, mensajes[2]], [{ url: '#/informe' }, { tipo: 'navegar', url: '#/informe' }], 'otro tipo: como siempre');
  }

  C.resumen();
})().catch(e => { console.log('FALLA: excepción inesperada → ' + (e && e.stack || e)); process.exit(1); });
