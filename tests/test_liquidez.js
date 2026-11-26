#!/usr/bin/env node
/* v69 · «Settled Cash» de moomoo y aviso de good faith violation (spec71, 2026-11-04). La cuenta de moomoo de Andrés es de
   EFECTIVO: comprar con dinero sin liquidar está permitido; VENDER esa compra antes de que se liquide el dinero con que se
   pagó es una good faith violation. El worker 0.1.13 (sql 0022) escribe la liquidez en el row moomoo de cuenta_snapshots y
   una fila por compra de hoy en compras_no_liquidadas; la app la LEE y la enseña:
     1. puras: liquidezDeFila (N/A → «no sé», nunca 0; sin la 0022 → sinColumnas), edadLiquidez (s, min, la hora en sesión,
        otro día, «dato viejo» > 30 min), nombreContratoGfv, gfvComprasHoy (abiertas / vendidas / desconocidas / por contrato)
     2. la tarjeta «Liquidez moomoo · cuenta de efectivo» (solo CASH): las tres cifras con sus frases, «se libera el jue
        5-nov», la edad, role=status, la línea roja por compra, el «no sé» de las desconocidas, la venta que pudo ser GFV,
        esc() en todo lo dinámico; la insignia, el aviso del cuadro «Vender en moomoo» y «liquidado $X» de Cuentas
     3. cargarLiquidez con un supabase de juguete: el amigo sin moomoo hace UNA consulta barata (y nada más en 10 min), sin la
        0022 no hay segunda consulta ni canales, con CASH lee las compras de HOY y abre sus canales (solo INSERT/UPDATE), un
        fallo no borra lo leído ni rechaza, una lectura forzada durante otra encadena UNA sola más
     4. Realtime → repintado EN SITIO (pintarLiquidezEnSitio, liquidezCambio): la tarjeta, sus líneas solo si cambian, las
        insignias; nunca #vista; otros brókeres de cuenta_snapshots no tocan nada
     5. el módulo ENTERO: vistaCopiloto pinta la tarjeta y la insignia (tarjetas y tabla), el amigo y la base sin 0022 no ven
        nada nuevo, un evento de Realtime repinta en sitio sin tocar #vista; Cuentas dice «liquidado $X»; el Diario y el
        cuadro «Vender en moomoo» llevan el aviso
     6. el fuente: nada escribe en las tablas nuevas, ni event «*», ni columnas nuevas nombradas en un select; CSS a 375 px
   Funciones REALES del fuente con dependencias falsas (casa_pruebas.js). Contra la v68 (main 7e3f9fd) FALLA: no existe.
   Números inventados con la forma de los reales (ninguna cifra de la cuenta de Andrés).
   Uso: node test_liquidez.js wt-v69/app/main.js */
'use strict';
const fs = require('fs');
const path = require('path');
const C = require(path.join(__dirname, 'casa_pruebas.js'))(process.argv[2], 'test_liquidez.js');
const { FUENTE, assert, igual, construir, extraer, esc, ymdNY, nodo, respirar } = C;
const tiene = (n) => { try { extraer(n); return true; } catch (_) { return false; } };

const NOMBRES = ['liquidezDeFila', 'edadLiquidez', 'nombreContratoGfv', 'gfvComprasHoy', 'lineasLiquidezHtml', 'tarjetaLiquidezHtml', 'insigniaGfvHtml',
  'avisoVentaGfvHtml', 'liquidadoCuentaHtml', 'gfvDe', 'cargarLiquidez', 'suscribirLiquidez', 'liquidezCambio', 'pintarLiquidezEnSitio'];
const faltan = NOMBRES.filter(n => !tiene(n));
if (faltan.length) { C.falla('no existe la liquidez de moomoo ni el aviso de good faith (faltan: ' + faltan.join(', ') + ')'); C.resumen(); }

const PURAS = ['liquidezDeFila', 'edadLiquidez', 'edadLiquidezHtml', 'claseEdadLiquidez', 'edadLiquidezDe', 'compraTrasLectura', 'saludLiquidez', 'nombreContratoGfv', 'comprasLibroHoy', 'gfvComprasHoy', 'gfvResumen', 'lineasLiquidezHtml',
  'tarjetaLiquidezHtml', 'montoGfv', 'motivoGfv', 'cuantosGfv', 'insigniaGfvHtml', 'avisoVentaGfvHtml', 'liquidadoCuentaHtml', 'fechaGfvHtml', 'fechaCortaAviso', 'horaNY', 'claveCartera', 'claveContrato'];
const P = construir(PURAS, { esc, ymdNY }, { consts: ['dineroD', 'LIQ_RUIDO_USD', 'LIQ_MISMA_LECTURA_MS', 'LIQ_TRAS_COMPRA_MS', 'LIQ_VIEJO_MIN', 'MOTIVO_GFV'] });

const HOY = '2026-11-04';                 // miércoles (las secciones PURAS: la hora entra como argumento)
// Las secciones que corren con el reloj de VERDAD (ctxLiquidez usa Date.now, cargarModuloEntero el día real) usan el día NY
// real y el siguiente hábil: con un HOY fijo, `hace 2x s` solo era verde el 4-nov (revisión de seguridad, fecha_falsa.js).
const HOYR = ymdNY();
const MANANA = (() => { const d = new Date(HOYR + 'T12:00:00Z'); do { d.setUTCDate(d.getUTCDate() + 1); } while (d.getUTCDay() === 0 || d.getUTCDay() === 6); return d.toISOString().slice(0, 10); })();
const MS = (iso) => Date.parse(iso);
const AHORA = MS('2026-11-04T19:52:00Z');  // 14:52 ET
// Un row moomoo de cuenta_snapshots con la 0022 (cuenta de efectivo, números inventados)
const ROW = (o) => Object.assign({ broker: 'moomoo', origen: 'vps', numero_mascara: '12***89', saldo_neto: 3871.05, efectivo: 3871.05, poder_compra: 3871.05,
  capturado_at: '2026-11-04T19:51:48Z', efectivo_liquidado: 63.42, tipo_cuenta: 'CASH', liquidado_at: '2026-11-04T19:51:48Z',
  liquidado_inicio: 3402.9, liquidado_inicio_fecha: HOY, se_libera_el: '2026-11-05' }, o || {});
// Una fila de compras_no_liquidadas (compra de hoy)
const COMPRA = (o) => Object.assign({ user_id: 'u1', broker: 'moomoo', clave_fill: 'mm-1', symbol: 'SPY', direccion: 'CALL', strike: 585, expiracion: '2026-11-07',
  contratos: 2, monto_usd: 512, liquidado_antes_usd: 312, no_liquidado_usd: 200, estado: 'no_liquidada', ejecutado_at: '2026-11-04T14:53:00Z', fecha_ny: HOY,
  libre_desde: '2026-11-05', vendida_antes_at: null }, o || {});

// ════════════════ 1. puras ════════════════
{
  const L = P.liquidezDeFila(ROW());
  igual([L.tipo, L.liquidado, L.efectivo, L.sinLiquidar, L.poder, L.liberaEl, L.inicio, L.inicioFecha, L.sinColumnas],
    ['CASH', 63.42, 3871.05, 3807.63, 3871.05, '2026-11-05', 3402.9, HOY, false], 'el row CASH: liquidado, efectivo, sin liquidar = efectivo − liquidado, poder de compra, cuándo se libera, el liquidado del inicio');
  const NA = P.liquidezDeFila(ROW({ efectivo_liquidado: null, poder_compra: 'N/A', liquidado_inicio: '', se_libera_el: null }));
  igual([NA.liquidado, NA.sinLiquidar, NA.poder, NA.inicio, NA.liberaEl], [null, null, null, null, null], 'N/A / null / vacío → null («no sé»), nunca 0; sin liquidado no hay «sin liquidar»');
  igual(P.liquidezDeFila(ROW({ efectivo: 50, efectivo_liquidado: 63.42 })).sinLiquidar, null, 'efectivo por debajo del liquidado más allá de $1: las cifras no casan → «no sé»');
  igual(P.liquidezDeFila(ROW({ efectivo: 63, efectivo_liquidado: 63.42 })).sinLiquidar, 0, '… dentro del ruido de $1 (tasas): 0');
  igual(P.liquidezDeFila({ broker: 'moomoo', saldo_neto: 1000, efectivo: 1000, poder_compra: 1000, origen: 'vps', capturado_at: '2026-11-04T19:00:00Z' }), { sinColumnas: true },
    'SIN la 0022 (el row no trae la clave tipo_cuenta): sinColumnas — la app sigue como la v68');
  igual([P.liquidezDeFila(null), P.liquidezDeFila(undefined)], [null, null], 'sin row: null');
  igual([P.liquidezDeFila(ROW({ tipo_cuenta: 'margin' })).tipo, P.liquidezDeFila(ROW({ tipo_cuenta: null })).tipo, P.liquidezDeFila(ROW({ tipo_cuenta: 'RARA' })).tipo], ['MARGIN', null, null],
    'tipo_cuenta: CASH | MARGIN (mayúsculas); null u otro = no se sabe');

  const e = (at, ahora, ses, hoy) => P.edadLiquidez(at, ahora, ses, hoy == null ? HOY : hoy);
  igual(e('2026-11-04T19:51:48Z', AHORA, true), { txt: 'hace 12 s', viejo: false }, '«hace 12 s»');
  igual(e('2026-11-04T19:49:30Z', AHORA, true), { txt: 'hace 2 min', viejo: false }, '«hace 2 min»');
  igual(e('2026-11-04T19:45:00Z', AHORA, true), { txt: 'dato de las 14:45', viejo: false }, 'EN SESIÓN, pasados 5 min: la HORA del dato (14:45 ET)');
  igual(e('2026-11-04T19:45:00Z', AHORA, false), { txt: 'hace 7 min', viejo: false }, 'fuera de sesión: «hace 7 min»');
  igual(e('2026-11-04T19:20:00Z', AHORA, true), { txt: 'dato de las 14:20', viejo: true }, 'más de 30 min: viejo (ámbar)');
  igual(e('2026-11-04T16:00:00Z', AHORA, false), { txt: 'hace 3 h', viejo: true }, 'fuera de sesión, horas: «hace 3 h», viejo');
  igual(e('2026-11-04T00:52:00Z', AHORA, false), { txt: 'dato del mar 3-nov a las 19:52', viejo: true }, 'de OTRO día NY: «dato del mar 3-nov a las 19:52» (el liquidado de ayer no es el de hoy)');
  igual(e(null, AHORA, true), { txt: 'sin la hora de la lectura', viejo: true }, 'sin hora: se dice, y viejo');
  igual(e('2026-11-04T19:53:00Z', AHORA, true), { txt: 'hace 0 s', viejo: false }, 'un reloj adelantado no da edad negativa');
  igual([P.edadLiquidezHtml({ txt: 'hace 3 h', viejo: true }), P.claseEdadLiquidez({ viejo: true }), P.claseEdadLiquidez({ viejo: false })],
    ['hace 3 h · dato viejo', 'liqedad viejo', 'liqedad'], 'viejo → «· dato viejo» y la clase ámbar');

  igual([P.nombreContratoGfv(COMPRA()), P.nombreContratoGfv(COMPRA({ direccion: 'PUT', strike: '7.50', symbol: 'sofi' })), P.nombreContratoGfv(COMPRA({ strike: null }))],
    ['SPY 585C', 'SOFI 7.5P', 'SPY'], 'nombre corto del contrato: «SPY 585C» (como el push del worker)');

  const G = P.gfvComprasHoy([
    COMPRA(),
    COMPRA({ clave_fill: 'mm-2', no_liquidado_usd: 55.5, monto_usd: 255.5, ejecutado_at: '2026-11-04T15:10:00Z' }),          // otra del mismo contrato
    COMPRA({ clave_fill: 'mm-3', symbol: 'QQQ', strike: 520, estado: 'liquidada', no_liquidado_usd: 0, libre_desde: HOY }),  // pagada con liquidado
    COMPRA({ clave_fill: 'mm-4', symbol: 'TSLA', strike: 450, vendida_antes_at: '2026-11-04T16:20:00Z' }),                   // vendida antes de liberarse
    COMPRA({ clave_fill: 'mm-5', symbol: 'NVDA', strike: 210, estado: 'desconocido', no_liquidado_usd: null }),
    COMPRA({ clave_fill: 'mm-6', fecha_ny: '2026-11-03', libre_desde: HOY }),                                                 // de ayer
    COMPRA({ clave_fill: 'mm-7', broker: 'tasty' }),                                                                           // otro bróker
    COMPRA({ clave_fill: 'mm-8', symbol: 'AAPL', strike: 270, libre_desde: HOY }),                                             // ya libre
    null,
  ], HOY);
  igual(G.abiertas.map(c => c.clave_fill), ['mm-1', 'mm-2'], 'abiertas: las «no_liquidada» de hoy aún no libres y sin vender');
  igual(G.vendidas.map(c => c.clave_fill), ['mm-4'], 'vendidas: la que se vendió HOY antes de liberarse (posible GFV)');
  igual(G.desconocidas.map(c => c.clave_fill), ['mm-5'], 'desconocidas: el worker no supo el liquidado del inicio');
  const lotesDe = (k) => (G.porContrato[k] ? G.porContrato[k].lotes.map(l => [l.clave, l.estado, l.contratos, l.usd, l.libre, l.motivo]) : null);
  igual(Object.keys(G.porContrato).sort(), ['moomoo|AAPL|CALL|270|2026-11-07', 'moomoo|NVDA|CALL|210|2026-11-07', 'moomoo|QQQ|CALL|520|2026-11-07', 'moomoo|SPY|CALL|585|2026-11-07', 'moomoo|TSLA|CALL|450|2026-11-07'],
    'por contrato: TODAS las compras de hoy de moomoo (nada de ayer ni de otro bróker)');
  igual(lotesDe('moomoo|SPY|CALL|585|2026-11-07'), [['mm-1', 'riesgo', 2, 200, '2026-11-05', null], ['mm-2', 'riesgo', 2, 55.5, '2026-11-05', null]], 'SPY: dos compras en riesgo, en orden de ejecución');
  igual([lotesDe('moomoo|QQQ|CALL|520|2026-11-07')[0][1], lotesDe('moomoo|AAPL|CALL|270|2026-11-07')[0][1], lotesDe('moomoo|NVDA|CALL|210|2026-11-07')[0][1], lotesDe('moomoo|NVDA|CALL|210|2026-11-07')[0][5], lotesDe('moomoo|TSLA|CALL|450|2026-11-07')[0][1]],
    ['libre', 'libre', 'nose', 'desconocido', 'riesgo'], 'liquidada y ya libre → libre; desconocido → «no sé» (con su motivo); la vendida sigue en riesgo (si queda parte, tampoco se vende hoy)');
  igual([G.porClave['mm-4'].estado, G.porClave['mm-6'], G.porClave['mm-7']], ['riesgo', undefined, undefined], 'por clave (el lote del Diario): la compra de hoy; ni la de ayer ni la de otro bróker');
  // el resumen de una posición: FIFO (lo más viejo sale primero)
  const R = (k, n) => P.gfvResumen(G.porContrato[k], n);
  igual(R('moomoo|SPY|CALL|585|2026-11-07', 4), { nivel: 'rojo', m: 4, todo: true, usd: 255.5, sinMonto: false, libre: '2026-11-05', motivo: null }, 'resumen SPY con ×4 (todo de hoy): rojo, «no la vendas hoy», $255.50 sin liquidar');
  igual([R('moomoo|SPY|CALL|585|2026-11-07', 5).todo, R('moomoo|SPY|CALL|585|2026-11-07', 5).m, R('moomoo|SPY|CALL|585|2026-11-07', null).todo], [false, 4, false],
    'con ×5 (uno de ANTES) no es «todo»: hoy no se venden los ×4 de hoy, el viejo sí (FIFO); sin saber cuántos tiene, tampoco se afirma «todo»');
  igual([R('moomoo|QQQ|CALL|520|2026-11-07', 1), R('moomoo|NVDA|CALL|210|2026-11-07', 2).nivel, R('moomoo|NVDA|CALL|210|2026-11-07', 2).motivo], [null, 'ambar', 'desconocido'],
    'liquidada: nada que avisar; desconocido: ámbar con su motivo (antes no salía en la insignia ni en el cuadro de venta)');
  const fifo = { lotes: [{ estado: 'libre', contratos: 1 }, { estado: 'riesgo', contratos: 1, usd: 200, libre: '2026-11-05' }, { estado: 'libre', contratos: 2 }] };
  igual([P.gfvResumen(fifo, 3).m, P.gfvResumen(fifo, 3).todo, P.gfvResumen(fifo, 4).todo], [3, true, false],
    'FIFO: la liquidada de hoy ANTES de la de riesgo se puede vender; la de DESPUÉS no (para llegar a ella hay que vender la de riesgo)');
  igual(P.gfvComprasHoy([COMPRA({ no_liquidado_usd: null }), COMPRA({ clave_fill: 'x', no_liquidado_usd: 40 })], HOY).porContrato['moomoo|SPY|CALL|585|2026-11-07'].lotes.map(l => l.usd),
    [null, 40], 'una compra sin monto se anota sin monto: nunca se inventa');
  igual(P.gfvResumen(P.gfvComprasHoy([COMPRA({ no_liquidado_usd: null }), COMPRA({ clave_fill: 'x', no_liquidado_usd: 40 })], HOY).porContrato['moomoo|SPY|CALL|585|2026-11-07'], 4),
    { nivel: 'rojo', m: 4, todo: true, usd: 40, sinMonto: true, libre: '2026-11-05', motivo: null }, '… y el resumen lo dice (sinMonto: «al menos»)');
  igual(P.gfvComprasHoy(null, HOY), { abiertas: [], vendidas: [], desconocidas: [], sinEvaluar: [], porContrato: {}, porClave: {}, ultimaCompraMs: null }, 'sin filas: nada');
  igual(P.gfvComprasHoy([COMPRA({ vendida_antes_at: '2026-11-03T16:00:00Z' })], HOY).vendidas.length, 0, 'una venta de otro día no es «de hoy»');
  igual([P.montoGfv({ usd: 122.83, sinMonto: false }), P.montoGfv({ usd: 50, sinMonto: true }), P.montoGfv({ usd: 0, sinMonto: true }), P.montoGfv(null)],
    ['$122.83', 'al menos $50.00', null, null], 'el monto de la insignia: exacto, «al menos» o null (no se sabe)');
}

// ════════════════ 2. la tarjeta, la insignia, el aviso del cuadro y Cuentas ════════════════
const CTX = { hoy: HOY, ahoraMs: AHORA, enSesion: false, err: null, errCompras: null };
{
  const L = P.liquidezDeFila(ROW());
  const G0 = P.gfvComprasHoy([], HOY);
  const h = P.tarjetaLiquidezHtml(L, G0, CTX);
  const txt = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
  assert(/<h3>Liquidez moomoo · cuenta de efectivo<\/h3>/.test(h), 'título «Liquidez moomoo · cuenta de efectivo»');
  assert(txt(h).includes('Liquidado $63.42 — lo que compres hasta esto lo puedes vender hoy'), '«Liquidado $63.42 — lo que compres hasta esto lo puedes vender hoy»', txt(h).slice(0, 300));
  assert(txt(h).includes('Sin liquidar $3,807.63 — se libera el jue 5-nov'), '«Sin liquidar $3,807.63 — se libera el jue 5-nov»');
  assert(txt(h).includes('Poder de compra $3,871.05'), '«Poder de compra $3,871.05»');
  assert(/<span id="liq_edad" class="liqedad">hace 12 s<\/span>/.test(h), 'la edad del dato en la cabecera: «hace 12 s»');
  assert(/<div id="liq_lineas" role="status" aria-live="polite">/.test(h), 'las líneas en una región role=status, aria-live cortés');
  assert(txt(h).includes('al empezar el día: $3,402.90 liquidado'), 'el liquidado al empezar el día (de HOY)');
  assert(!/class="liqal"/.test(h) && !/class="liqam"/.test(h), 'sin compras sin liquidar hoy: ni líneas rojas ni ámbar');
  assert(/good faith violation/.test(h) && /comprar con dinero sin liquidar está permitido/.test(h), 'una línea explica la regla (comprar sí; vender esa compra antes, no)');
  igual([P.tarjetaLiquidezHtml(null, G0, CTX), P.tarjetaLiquidezHtml({ sinColumnas: true }, G0, CTX), P.tarjetaLiquidezHtml(P.liquidezDeFila(ROW({ tipo_cuenta: 'MARGIN' })), G0, CTX),
    P.tarjetaLiquidezHtml(P.liquidezDeFila(ROW({ tipo_cuenta: null })), G0, CTX)], ['', '', '', ''], 'SIN tarjeta: sin row, sin la 0022, cuenta de margen o tipo desconocido');
  // el caso de prueba «real» (forma del 4-nov): tres compras, todas pagadas con dinero liquidado → ninguna línea roja
  const todas = [COMPRA({ estado: 'liquidada', no_liquidado_usd: 0, liquidado_antes_usd: 2100, monto_usd: 2100, libre_desde: HOY }),
    COMPRA({ clave_fill: 'mm-2', estado: 'liquidada', no_liquidado_usd: 0, monto_usd: 1150, libre_desde: HOY }),
    COMPRA({ clave_fill: 'mm-3', estado: 'liquidada', no_liquidado_usd: 0.1, monto_usd: 89.5, libre_desde: HOY })];
  const hT = P.tarjetaLiquidezHtml(L, P.gfvComprasHoy(todas, HOY), CTX);
  assert(!/class="liqal"/.test(hT) && !/No la vendas/i.test(hT), 'TODAS las compras de hoy pagadas con liquidado (el caso del 4-nov): ni una línea roja');
  // una compra pagada en parte con dinero sin liquidar
  const hP = P.tarjetaLiquidezHtml(L, P.gfvComprasHoy([COMPRA()], HOY), CTX);
  assert(txt(hP).includes('⚠ SPY 585C ×2 · 09:53 · $200.00 de $512.00 sin liquidar — no la vendas hoy: libre desde el jue 5-nov'), 'una línea ROJA por compra: contrato, cantidad, hora, cuánto sin liquidar y desde cuándo libre', txt(hP));
  assert(/<div class="liqal">⚠ <b>SPY 585C<\/b>/.test(hP), '… con la clase roja');
  // desconocidas, venta que pudo ser GFV, errores
  const hD = P.tarjetaLiquidezHtml(L, P.gfvComprasHoy([COMPRA({ estado: 'desconocido', no_liquidado_usd: null })], HOY), CTX);
  assert(txt(hD).includes('No sé si tus compras de hoy usaron dinero sin liquidar (el servidor no puede saberlo): mira Settled Cash en moomoo'), 'desconocido: «no sé si tus compras de hoy usaron dinero sin liquidar … mira Settled Cash en moomoo»');
  assert(/class="liqam"/.test(hD) && !/class="liqal"/.test(hD), '… en ámbar, sin inventar una línea roja');
  const hV = P.tarjetaLiquidezHtml(L, P.gfvComprasHoy([COMPRA({ vendida_antes_at: '2026-11-04T16:20:00Z' })], HOY), CTX);
  assert(/<div class="liqal">⚠ <b>Hoy hubo una venta que puede contar como good faith violation<\/b>: SPY 585C \(vendida a las 11:20, libre desde el <span class="liqf">jue 5-nov<\/span>\)/.test(hV), 'vendida antes de liberarse: aviso ROJO «hoy hubo una venta que puede contar como good faith violation»', hV.slice(0, 400));
  assert(hV.indexOf('Hoy hubo una venta') < hV.indexOf('Liquidado'), '… lo primero de la tarjeta');
  assert(!/\b[0-9]+ violaci/i.test(txt(hV)) && /puede limitar la cuenta 90 días/.test(hV), 'no afirma cuántas violaciones disparan la restricción (no está confirmado)');
  assert(txt(hV).includes('Si te queda parte de esa compra, tampoco la vendas antes de ese día.'), 'venta parcial (R4): la línea de la GFV dice que lo que queda de esa compra tampoco se vende hoy', txt(hV));
  const hE = P.tarjetaLiquidezHtml(L, G0, { ...CTX, errCompras: 'la tabla compras_no_liquidadas aún no está en la base (migración pendiente)', err: 'sin red' });
  assert(/No pude leer tus compras de hoy \(la tabla compras_no_liquidadas/.test(hE) && /no pude volver a leer la liquidez \(sin red\): las cifras son de la última lectura/.test(hE), 'los fallos de lectura se dicen (y lo leído antes se presenta como de antes)');
  // huecos: «no sé», jamás $0
  const hN = P.tarjetaLiquidezHtml(P.liquidezDeFila(ROW({ efectivo_liquidado: null, poder_compra: null })), G0, CTX);
  assert(txt(hN).includes('Liquidado no sé — moomoo no dio el dato (Settled Cash)') && txt(hN).includes('Sin liquidar no sé') && txt(hN).includes('Poder de compra sin dato') && !/\$0\.00/.test(hN),
    'sin liquidado (N/A): «no sé», nunca $0.00');
  assert(txt(P.tarjetaLiquidezHtml(P.liquidezDeFila(ROW({ efectivo: 63.42 })), G0, CTX)).includes('Sin liquidar $0.00 — todo tu efectivo está liquidado'), 'todo liquidado: «$0.00 — todo tu efectivo está liquidado»');
  assert(txt(P.tarjetaLiquidezHtml(P.liquidezDeFila(ROW({ se_libera_el: null })), G0, CTX)).includes('se libera el próximo día hábil'), 'sin se_libera_el: «el próximo día hábil» (sin inventar la fecha)');
  // dato viejo y de otro día
  const hOld = P.tarjetaLiquidezHtml(P.liquidezDeFila(ROW({ liquidado_at: '2026-11-04T00:52:00Z', liquidado_inicio_fecha: '2026-11-03' })), G0, CTX);
  assert(/<span id="liq_edad" class="liqedad viejo">dato del mar 3-nov a las 19:52 · dato viejo<\/span>/.test(hOld) && !/al empezar el día/.test(hOld), 'dato de ayer: ámbar «dato viejo» con su fecha y hora; el inicio de AYER no se presenta como de hoy');
  // revisión «la verdad del dato»: una lectura de OTRO día NY no se presenta como de hoy (R1 y caso_viejo de los revisores)
  {
    const ROWV = (o) => ROW(Object.assign({ efectivo: 4000, saldo_neto: 4000, poder_compra: 4000, efectivo_liquidado: 80, liquidado_inicio: null, liquidado_inicio_fecha: null }, o));
    const t = (row, hoy, ahoraIso) => txt(P.tarjetaLiquidezHtml(P.liquidezDeFila(row), P.gfvComprasHoy([], hoy), { hoy, ahoraMs: MS(ahoraIso), enSesion: false }));
    // jue 5-nov 9:00 ET con la lectura del mié 19:52 (se_libera_el = jue)
    const r1 = t(ROWV({ capturado_at: '2026-11-05T00:52:00Z', liquidado_at: '2026-11-05T00:52:00Z', se_libera_el: '2026-11-05' }), '2026-11-05', '2026-11-05T14:00:00Z');
    assert(!/próximo día hábil/.test(r1) && !/lo puedes vender hoy/.test(r1), 'lectura de AYER: ni «se libera el próximo día hábil» ni «lo puedes vender hoy» (eran de hoy y falsas)', r1);
    assert(r1.includes('Liquidado hoy no sé — la última lectura de moomoo es del mié 4-nov a las 19:52: mira Settled Cash en su app antes de vender algo comprado hoy'), '… dice «Liquidado hoy no sé» y de cuándo es la lectura', r1);
    assert(r1.includes('según esa lectura: liquidado $80.00 · sin liquidar $3,920.00, que se liberaba el jue 5-nov (ya debería estar liquidado) · poder de compra $4,000.00'), '… y las cifras como DE ESA LECTURA: lo no liquidado se liberaba hoy (ya debería estar liquidado)', r1);
    // lun 9-nov 8:40 ET con la lectura del vie 6-nov 19:50 (OpenD caído el fin de semana), se_libera_el = lun
    const cv = t(ROWV({ efectivo: 1000, saldo_neto: 1000, poder_compra: 1000, capturado_at: '2026-11-07T00:50:00Z', liquidado_at: '2026-11-07T00:50:00Z', se_libera_el: '2026-11-09' }), '2026-11-09', '2026-11-09T13:40:00Z');
    assert(cv.includes('sin liquidar $920.00, que se liberaba el lun 9-nov (ya debería estar liquidado)') && !/próximo día hábil/.test(cv), 'lunes con la lectura del viernes: «se liberaba el lun 9-nov (ya debería estar liquidado)», nunca «el próximo día hábil» (= martes)', cv);
    // sáb 7-nov con la lectura del vie: se libera el lunes (todavía no)
    const sa = t(ROWV({ capturado_at: '2026-11-07T00:50:00Z', liquidado_at: '2026-11-07T00:50:00Z', se_libera_el: '2026-11-09' }), '2026-11-07', '2026-11-07T15:00:00Z');
    assert(sa.includes('sin liquidar $3,920.00, que se libera el lun 9-nov ·'), 'sábado con la lectura del viernes: «que se libera el lun 9-nov»', sa);
    const sn = t(ROWV({ capturado_at: '2026-11-05T00:52:00Z', liquidado_at: '2026-11-05T00:52:00Z', se_libera_el: null }), '2026-11-05', '2026-11-05T14:00:00Z');
    assert(sn.includes('(no sé cuándo se libera)'), 'de otro día y sin se_libera_el: «no sé cuándo se libera»', sn);
    // una lectura de HOY con se_libera_el ≤ hoy no casa: «no sé cuándo» (y «el próximo día hábil» solo sin el dato)
    assert(txt(P.tarjetaLiquidezHtml(P.liquidezDeFila(ROW({ se_libera_el: HOY })), G0, CTX)).includes('Sin liquidar $3,807.63 — no sé cuándo se libera'), 'lectura de hoy con se_libera_el = hoy: «no sé cuándo se libera»');
  }
  // R2: el efectivo de HOY con el liquidado de AYER (LIQUIDEZ=0 o el worker 0.1.12 tras la 0022: brokers_sync escribe el
  // saldo cada 30 min sin las columnas de liquidez) → la resta sería inventada
  {
    const mez = P.liquidezDeFila(ROW({ efectivo: 3000, saldo_neto: 3000, poder_compra: 3000, efectivo_liquidado: 80, capturado_at: '2026-11-05T15:30:00Z', liquidado_at: '2026-11-04T20:00:00Z' }));
    igual([mez.mezcla, mez.sinLiquidar, mez.liquidado], [true, null, 80], 'capturado_at (efectivo) más nuevo que liquidado_at: mezcla → sin liquidar «no sé» (el liquidado se queda, con su hora)');
    const r2 = txt(P.tarjetaLiquidezHtml(mez, P.gfvComprasHoy([], '2026-11-05'), { hoy: '2026-11-05', ahoraMs: MS('2026-11-05T15:31:00Z'), enSesion: true }));
    assert(!/2,920/.test(r2) && r2.includes('sin liquidar no sé'), 'R2: ni $2,920.00 inventados ni «lo puedes vender hoy» con el liquidado de ayer', r2);
    const mezHoy = P.liquidezDeFila(ROW({ capturado_at: '2026-11-04T19:58:00Z', liquidado_at: '2026-11-04T19:51:48Z' }));
    assert(txt(P.tarjetaLiquidezHtml(mezHoy, G0, CTX)).includes('Sin liquidar no sé — el efectivo y el liquidado de esta fila son de lecturas distintas'), 'mezcla dentro del día: «son de lecturas distintas»');
    igual([P.liquidezDeFila(ROW({ capturado_at: '2026-11-04T19:30:00Z', liquidado_at: '2026-11-04T19:51:48Z' })).sinLiquidar,
      P.liquidezDeFila(ROW({ capturado_at: '2026-11-04T19:51:52Z', liquidado_at: '2026-11-04T19:51:48Z' })).sinLiquidar,
      P.liquidezDeFila(ROW({ liquidado_at: null })).sinLiquidar], [3807.63, 3807.63, null],
      'la foto del worker escribe efectivo + liquidado sin capturado_at (capturado más viejo): misma lectura; ≤ 5 s de diferencia: misma; sin liquidado_at: no se sabe');
  }
  // R5 (revisión «la verdad»): la lectura es de ANTES de la última compra y esa compra no tiene fila (en la ventana solo lee el
  // hilo de las ejecuciones; si su lectura falla no se reintenta hasta las 9:48). El libro de fills ya tiene la compra.
  {
    const FILL = (o) => Object.assign({ id: 1, broker: 'moomoo', lado: 'compra', clave_ext: 'mm-931', symbol: 'SPY', direccion: 'CALL', strike: 585, expiracion: '2026-11-07',
      contratos: 3, precio: 7.5, ejecutado_at: '2026-11-04T14:31:10+00:00', fecha_ny: HOY }, o || {});
    const lib = P.comprasLibroHoy([FILL(), FILL({ clave_ext: 'v1', lado: 'venta' }), FILL({ clave_ext: 'e1', broker: 'etrade' }), FILL({ clave_ext: 'ay', fecha_ny: '2026-11-03', ejecutado_at: '2026-11-03T15:00:00Z' }),
      FILL({ clave_ext: '' }), FILL({ clave_ext: 'c0', contratos: 0 }), FILL({ clave_ext: 'sinat', ejecutado_at: null }), FILL({ clave_ext: 'mm-920', ejecutado_at: '2026-11-04 14:20:00+00', fecha_ny: null }), null], HOY);
    igual(lib.map(f => f.clave), ['mm-920', 'mm-931'], 'comprasLibroHoy: solo compras de moomoo de HOY con clave, instante y contratos (como las lee el worker), por instante');
    igual(P.comprasLibroHoy([FILL({ clave_ext: 'px0', precio: null }), FILL({ clave_ext: 'px1', precio: '' }), FILL({ clave_ext: 'px2', precio: 'x' }), FILL({ clave_ext: 'px3', precio: '0.05' })], HOY).map(f => f.clave), ['px3'],
      'comprasLibroHoy: sin precio el worker no la evalúa → la app tampoco la cuenta como «sin evaluar» (precio en texto sí vale)');
    const L5 = P.liquidezDeFila(ROW({ efectivo: 3000, saldo_neto: 3000, poder_compra: 3000, efectivo_liquidado: 500, capturado_at: '2026-11-04T14:00:00Z', liquidado_at: '2026-11-04T14:30:31Z',
      liquidado_inicio: 500, liquidado_inicio_fecha: HOY }));
    const C5 = { hoy: HOY, ahoraMs: MS('2026-11-04T14:40:00Z'), enSesion: true };
    const G5 = P.gfvComprasHoy([], HOY, { libro: P.comprasLibroHoy([FILL()], HOY) });
    igual([G5.sinEvaluar.map(f => f.clave), G5.porClave['mm-931'].estado, G5.porClave['mm-931'].motivo, G5.ultimaCompraMs], [['mm-931'], 'nose', 'sin_evaluar', MS('2026-11-04T14:31:10Z')],
      'la compra del libro SIN fila en compras_no_liquidadas: «no sé» (sin evaluar)');
    const h5 = P.tarjetaLiquidezHtml(L5, G5, C5), t5 = txt(h5);
    assert(/<span id="liq_edad" class="liqedad viejo">dato de las 09:30 · antes de tu compra de las 09:31 · dato viejo<\/span>/.test(h5), 'la edad dice que la lectura es de ANTES de la compra, en ámbar', h5.slice(0, 300));
    assert(t5.includes('Liquidado $500.00 — de antes de tu compra de las 09:31: aún no la descuenta') && !/lo puedes vender hoy/.test(t5), 'el liquidado ya no dice «lo puedes vender hoy» con una lectura de antes de la compra', t5);
    assert(t5.includes('⚠ No sé si tu compra SPY 585C ×3 · 09:31 usó dinero sin liquidar (el servidor aún no la ha evaluado): mira Settled Cash en moomoo antes de venderla hoy.'), 'línea ámbar: la compra sin evaluar, con su «no sé»', t5);
    assert(t5.includes('⚠ Esta lectura es de las 09:30, antes de tu compra de las 09:31: las cifras de arriba aún no la descuentan.'), 'línea ámbar: la lectura es de antes de la compra');
    const g5 = P.gfvResumen(G5.porContrato['moomoo|SPY|CALL|585|2026-11-07'], 3);
    igual([g5.nivel, g5.todo, g5.motivo], ['ambar', true, 'sin_evaluar'], 'esa posición: ámbar «no sé»');
    assert(P.insigniaGfvHtml(g5).includes('No sé si la pagaste con dinero sin liquidar (el servidor aún no ha evaluado esa compra)') && /class="aviso gfvav nose"/.test(P.avisoVentaGfvHtml(g5)),
      'la insignia y el cuadro «Vender en moomoo» de ese contrato dicen el «no sé» (antes: ni una palabra)');
    // con su fila (el worker la evaluó: liquidada) ya no hay «no sé»; la lectura sigue siendo de antes de la compra
    const G6 = P.gfvComprasHoy([COMPRA({ clave_fill: 'mm-931', estado: 'liquidada', no_liquidado_usd: 0, libre_desde: HOY, ejecutado_at: '2026-11-04T14:31:10Z', contratos: 3 })], HOY, { libro: P.comprasLibroHoy([FILL()], HOY) });
    const t6 = txt(P.tarjetaLiquidezHtml(L5, G6, C5));
    assert(G6.sinEvaluar.length === 0 && !/No sé si tu compra/.test(t6) && /antes de tu compra de las 09:31/.test(t6) && P.gfvResumen(G6.porContrato['moomoo|SPY|CALL|585|2026-11-07'], 3) === null,
      'con su fila (liquidada): sin «no sé» ni insignia; solo que la lectura es de antes', t6);
    // una compra a ≤ 2 s de la lectura no es «de antes» (reloj de moomoo vs el del servidor)
    const G7 = P.gfvComprasHoy([], HOY, { libro: P.comprasLibroHoy([FILL({ ejecutado_at: '2026-11-04T14:30:32Z' })], HOY) });
    assert(!/antes de tu compra/.test(P.tarjetaLiquidezHtml(L5, G7, C5)), 'una compra a 1 s de la lectura no marca la lectura como de antes');
    // sin poder leer las compras: el motivo es ese y la línea de errCompras no se repite
    const G8 = P.gfvComprasHoy([], HOY, { libro: P.comprasLibroHoy([FILL()], HOY), motivoFalta: 'sin_leer' });
    const t8 = txt(P.tarjetaLiquidezHtml(L5, G8, { ...C5, errCompras: 'sin red' }));
    assert(G8.porClave['mm-931'].motivo === 'sin_leer' && !/No sé si tu compra/.test(t8) && /No pude leer tus compras de hoy/.test(t8), 'sin las compras leídas: motivo «no pude leer tus compras» y una sola línea');
    // la base y Realtime no escriben la zona igual: el orden es por instante
    const G9 = P.gfvComprasHoy([COMPRA({ clave_fill: 'b', ejecutado_at: '2026-11-04T10:00:00-05:00' })], HOY, { libro: [{ clave: 'a', at: '2026-11-04T14:59:00+00:00', ms: MS('2026-11-04T14:59:00Z'), contratos: 1, symbol: 'SPY', direccion: 'CALL', strike: 585, expiracion: '2026-11-07' }] });
    igual(G9.porContrato['moomoo|SPY|CALL|585|2026-11-07'].lotes.map(l => l.clave), ['a', 'b'], 'orden de ejecución por INSTANTE (09:59 antes que 10:00 aunque el texto diga otra cosa)');
  }
  // R6 (revisión «la verdad»): el latido dice que la simulación del servidor no cuadra con moomoo (compró acciones, que no
  // están en fills): las 'liquidada' de hoy no se dan por buenas
  {
    const AH = MS('2026-11-04T16:00:00Z');
    const HB = (liq, o) => Object.assign({ latido_at: '2026-11-04T15:59:30Z', detalle: { liquidez: liq } }, o || {});
    const LIQ = (o) => Object.assign({ ultima_lectura_at: '2026-11-04T15:59:00Z', efectivo_liquidado_ok: true, tipo_cuenta: 'CASH', compras_hoy: 2, no_liquidadas_hoy: 0, descuadre: false, ultimo_error: null }, o || {});
    igual([P.saludLiquidez(HB(LIQ({ descuadre: true })), HOY, AH), P.saludLiquidez(HB(LIQ()), HOY, AH), P.saludLiquidez(HB(LIQ({ ultimo_error: 'lectura push: tope de frecuencia' })), HOY, AH)],
      [{ descuadre: true, error: null }, null, { descuadre: false, error: 'lectura push: tope de frecuencia' }], 'saludLiquidez: el descuadre de hoy y el último error del latido');
    igual([P.saludLiquidez(HB(LIQ({ descuadre: true, ultima_lectura_at: '2026-11-03T20:00:00Z' })), HOY, AH), P.saludLiquidez(HB(LIQ({ descuadre: true }), { latido_at: '2026-11-04T15:40:00Z' }), HOY, AH),
      P.saludLiquidez({ latido_at: '2026-11-04T15:59:30Z', detalle: {} }, HOY, AH), P.saludLiquidez(null, HOY, AH)], [null, null, null, null],
      '… el descuadre de una lectura de AYER no vale hoy; un latido de hace > 10 min o sin detalle.liquidez: nada');
    const compras = [COMPRA({ clave_fill: 'mm-1', estado: 'liquidada', no_liquidado_usd: 0, libre_desde: HOY, contratos: 1, monto_usd: 500 }),
      COMPRA({ clave_fill: 'mm-2', symbol: 'QQQ', strike: 520, no_liquidado_usd: 80, contratos: 1 })];
    const Gd = P.gfvComprasHoy(compras, HOY, { dudoso: true });
    const gd = P.gfvResumen(Gd.porContrato['moomoo|SPY|CALL|585|2026-11-07'], 1), gq = P.gfvResumen(Gd.porContrato['moomoo|QQQ|CALL|520|2026-11-07'], 1);
    igual([gd.nivel, gd.motivo, gq.nivel, gq.sinMonto, P.gfvResumen(P.gfvComprasHoy(compras, HOY).porContrato['moomoo|SPY|CALL|585|2026-11-07'], 1)], ['ambar', 'descuadre', 'rojo', true, null],
      'con descuadre: la «liquidada» pasa a «no sé» (sin él, nada); la «no_liquidada» sigue en rojo pero sin monto (la cuenta del servidor no cuadra)');
    assert(P.insigniaGfvHtml(gd).includes('No sé si la pagaste con dinero sin liquidar (el cálculo del servidor no cuadra con moomoo)') && P.insigniaGfvHtml(gq).includes('(no sé cuánto sin liquidar)')
      && /gfvav nose/.test(P.avisoVentaGfvHtml(gd)), 'la insignia y el cuadro de venta de la «liquidada» dicen el «no sé»; la otra, «no sé cuánto»');
    const tD = txt(P.tarjetaLiquidezHtml(P.liquidezDeFila(ROW()), Gd, { ...CTX, salud: { descuadre: true, error: 'no pude escribir compras_no_liquidadas (HTTP 500)' } }));
    assert(tD.includes('⚠ El cálculo del servidor no cuadra con el liquidado de moomoo (¿compraste acciones u otra cosa que no está en el libro?): no sé qué compras de hoy usaron dinero sin liquidar — mira Settled Cash en moomoo antes de vender algo comprado hoy.')
      && tD.includes('⚠ El servidor avisa un fallo con la liquidez (no pude escribir compras_no_liquidadas (HTTP 500)): lo de aquí puede no estar al día'), 'la tarjeta dice el descuadre y el último error del servidor', tD);
    assert(!/El cálculo del servidor|avisa un fallo/.test(txt(P.tarjetaLiquidezHtml(P.liquidezDeFila(ROW()), G0, CTX))), 'sin salud del latido: ni una línea de más');
    assert(/&lt;b&gt;/.test(P.tarjetaLiquidezHtml(P.liquidezDeFila(ROW()), G0, { ...CTX, salud: { descuadre: false, error: '<b>x' } })), 'el error del latido pasa por esc()');
  }
  // escape
  const hX = P.tarjetaLiquidezHtml(L, P.gfvComprasHoy([COMPRA({ symbol: '<img src=x onerror=alert(1)>', estado: 'no_liquidada' })], HOY), CTX);
  assert(!/<img/.test(hX) && /&lt;IMG SRC=X ONERROR=ALERT\(1\)&gt;/.test(hX), 'todo texto dinámico pasa por esc()');

  // la insignia (g = gfvResumen)
  const ROJO = (o) => Object.assign({ nivel: 'rojo', m: 2, todo: true, usd: 255.5, sinMonto: false, libre: '2026-11-05', motivo: null }, o || {});
  igual(P.insigniaGfvHtml(ROJO()), '<span class="gfv">⚠ No la vendas hoy · good faith · libre desde <span class="liqf">jue 5-nov</span> ($255.50 sin liquidar)</span>',
    'la insignia: «⚠ No la vendas hoy · good faith · libre desde jue 5-nov ($X sin liquidar)»');
  igual(P.insigniaGfvHtml(ROJO({ usd: 0, sinMonto: true, libre: '2026-11-09' })), '<span class="gfv">⚠ No la vendas hoy · good faith · libre desde <span class="liqf">lun 9-nov</span> (no sé cuánto sin liquidar)</span>', 'sin monto: «no sé cuánto» (viernes → lunes)');
  igual(P.insigniaGfvHtml(ROJO({ todo: false, m: 1, usd: 200 })), '<span class="gfv">⚠ Good faith: hoy no vendas los ×1 comprados hoy · libres desde <span class="liqf">jue 5-nov</span> ($200.00 sin liquidar) · lo más viejo sale primero (FIFO)</span>',
    'una posición con contratos de ANTES: no «no la vendas», sino cuáles no se venden hoy (los de hoy; FIFO)');
  igual(P.insigniaGfvHtml({ nivel: 'ambar', m: 2, todo: true, motivo: 'desconocido' }), '<span class="gfv nose">⚠ No sé si la pagaste con dinero sin liquidar (el servidor no puede saberlo) · mira Settled Cash en moomoo antes de venderla hoy</span>',
    'una compra «desconocido»: insignia ÁMBAR con el «no sé» (antes callaba)');
  igual([P.insigniaGfvHtml(null), P.insigniaGfvHtml(ROJO({ libre: null })), P.insigniaGfvHtml({ usd: 1 })], ['', '', ''], 'sin compra (o sin día de liberación): nada');
  const av = P.avisoVentaGfvHtml(ROJO({ usd: 200 }));
  assert(/^<div class="aviso gfvav" role="alert">⚠ <b>No la vendas hoy<\/b>: la compraste hoy con \$200\.00 de dinero sin liquidar y queda libre desde el <span class="liqf">jue 5-nov<\/span>\. Venderla antes puede contar como <b>good faith violation<\/b>/.test(av), 'el aviso del cuadro «Vender en moomoo»', av);
  const avV = txt(P.avisoVentaGfvHtml(ROJO({ todo: false, m: 1, usd: 200 })));
  assert(!/la compraste hoy/.test(avV) && avV.includes('Hoy no vendas los ×1 que compraste hoy: los pagaste ($200.00) con dinero sin liquidar y quedan libres desde el jue 5-nov') && /hoy vende solo lo que tenías de antes/.test(avV),
    'con contratos de antes: el cuadro ya no dice «la compraste hoy» (era falso para esa entrada) y dice qué no vender hoy', avV);
  const avA = P.avisoVentaGfvHtml({ nivel: 'ambar', m: 1, todo: true, motivo: 'desconocido' });
  assert(/^<div class="aviso gfvav nose" role="alert">⚠ <b>No sé si la pagaste con dinero sin liquidar<\/b> \(el servidor no puede saberlo\): mira Settled Cash en moomoo antes de venderla hoy/.test(avA), 'el cuadro de venta con una compra «desconocido»: ámbar, «no sé si la pagaste…»', avA);
  igual(P.avisoVentaGfvHtml(null), '', 'sin compra sin liquidar: el cuadro de siempre');
  // Cuentas
  igual(P.liquidadoCuentaHtml(ROW(), AHORA, HOY), '<div class="fresco liqcta">liquidado <b class="mono">$63.42</b></div>', 'Cuentas: «liquidado $63.42» junto al saldo');
  assert(/liqcta viejo">liquidado <b class="mono">\$63\.42<\/b> · hace 3 h · dato viejo/.test(P.liquidadoCuentaHtml(ROW({ liquidado_at: '2026-11-04T16:00:00Z' }), AHORA, HOY)), '… viejo: con su edad y «dato viejo»');
  igual([P.liquidadoCuentaHtml(ROW({ efectivo_liquidado: null }), AHORA, HOY), P.liquidadoCuentaHtml(ROW({ tipo_cuenta: 'MARGIN' }), AHORA, HOY),
    P.liquidadoCuentaHtml({ broker: 'moomoo', saldo_neto: 10 }, AHORA, HOY), P.liquidadoCuentaHtml(null, AHORA, HOY)], ['', '', '', ''], 'sin dato, cuenta de margen o sin la 0022: nada');
}

// v69 rev: una compra de un día ANTERIOR que aún no se libera (el banco no liquida en Veterans/Columbus Day: lo de ayer
// sigue sin poder venderse hoy) y una «desconocido» vendida hoy (el worker ya avisó esa venta: la app no la calla)
{
  const AYER = '2026-11-03';
  const txt = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
  const G2 = P.gfvComprasHoy([                                                                                                 // en el orden de la consulta (ejecutado_at)
    COMPRA({ clave_fill: 'mm-a1', fecha_ny: AYER, ejecutado_at: '2026-11-03T15:00:00Z', libre_desde: '2026-11-06' }),           // de ayer, aún no libre
    COMPRA({ clave_fill: 'mm-a2', fecha_ny: AYER, ejecutado_at: '2026-11-03T15:30:00Z', libre_desde: '2026-11-06', vendida_antes_at: '2026-11-04T15:00:00Z' }), // de ayer, vendida hoy
    COMPRA({ clave_fill: 'mm-a3', fecha_ny: AYER, ejecutado_at: '2026-11-03T16:00:00Z', estado: 'liquidada', no_liquidado_usd: 0, libre_desde: '2026-11-06' }), // de ayer, pagada con liquidado
    COMPRA({ clave_fill: 'mm-a4', fecha_ny: AYER, ejecutado_at: '2026-11-03T16:30:00Z', libre_desde: HOY }),                     // de ayer, ya libre hoy
    COMPRA(),                                                                                                                  // la de hoy
    COMPRA({ clave_fill: 'mm-a5', fecha_ny: '2026-11-05', ejecutado_at: '2026-11-05T15:00:00Z', libre_desde: '2026-11-06' }),    // de un día POSTERIOR
    COMPRA({ clave_fill: 'mm-d1', symbol: 'NVDA', strike: 210, estado: 'desconocido', no_liquidado_usd: null, vendida_antes_at: '2026-11-04T17:00:00Z' }),
  ], HOY);
  igual(G2.abiertas.map(c => c.clave_fill), ['mm-a1', 'mm-1'], 'una no_liquidada de AYER con libre_desde > hoy sigue «no la vendas hoy» (feriado bancario)');
  igual(G2.vendidas.map(c => c.clave_fill), ['mm-a2', 'mm-d1'], '… la de ayer vendida hoy antes de liberarse es posible GFV; y una «desconocido» vendida hoy tampoco se calla');
  igual(G2.desconocidas.map(c => c.clave_fill), ['mm-d1'], 'la «desconocido» vendida sigue diciendo «no sé»');
  igual(G2.porContrato['moomoo|SPY|CALL|585|2026-11-07'].lotes.map(l => [l.clave, l.estado]), [['mm-a1', 'riesgo'], ['mm-a2', 'riesgo'], ['mm-1', 'riesgo']],
    'FIFO: las de ayer primero (por su instante); fuera la liquidada de ayer, la ya libre y la de un día posterior');
  igual([G2.porClave['mm-a3'], G2.porClave['mm-a4'], G2.porClave['mm-a5']], [undefined, undefined, undefined], 'ni la liquidada de ayer, ni la ya libre, ni la de mañana tienen lote');
  const h2 = P.lineasLiquidezHtml(P.liquidezDeFila(ROW()), G2, CTX), t2 = txt(h2);
  igual(t2.split('comprada el ').length - 1, 1, 'la línea roja de la compra de AYER dice «comprada el …»; la de hoy no');
  assert(t2.includes('comprada el ' + P.fechaCortaAviso(AYER)), '«comprada el ' + P.fechaCortaAviso(AYER) + '»', t2.slice(0, 400));
  assert(/good faith violation/.test(t2) && t2.includes('NVDA 210C'), 'la venta de la «desconocido» sale en el aviso de la venta', t2.slice(0, 400));
  assert(t2.includes('No sé si tus compras de hoy usaron dinero sin liquidar (el servidor no puede saberlo)'), '… y el «no sé» sigue');
}

// ════════════════ 3. cargarLiquidez con un supabase de juguete ════════════════
function armarCarga(rutas, op) {
  op = op || {};
  const reg = { pintados: 0, timers: [] };
  const sb = C.sbFalso((tabla, cadena) => {
    const r = rutas[tabla];
    if (typeof r === 'function') return r(cadena);
    return r || { data: null, error: null };
  });
  const canales = [];
  sb.channel = (nombre) => { const c = { nombre, regs: [], on(_e, cfg, cb) { c.regs.push({ event: cfg && cfg.event, table: cfg && cfg.table, cb }); return c; }, subscribe() { c.suscrito = true; return c; } }; canales.push(c); return c; };
  const reloj = { hoy: op.hoy || HOY };
  const M = construir(['cargarLiquidez', 'suscribirLiquidez', 'liquidezDeFila', 'textoErrorTabla', 'liquidezCambio', 'liquidezPorFill'], {
    sb, hoyNY: () => reloj.hoy, sesionActiva: op.sinSesion ? null : { user: { id: 'u1' } }, enCopilotoAhora: () => op.copiloto !== false,
    pintarLiquidezEnSitio: () => { reg.pintados++; return 1; }, setTimeout: (f, ms) => { reg.timers.push({ f, ms }); return reg.timers.length; }, clearTimeout: () => {},
  }, { consts: ['_liq', 'LIQ_TTL_MS', 'LIQ_TTL_SIN_MS', 'LIQ_TTL_SQL_MS', 'LIQ_TTL_ERR_MS', 'LIQ_RUIDO_USD', 'LIQ_MISMA_LECTURA_MS'] });
  return { M, sb, canales, reloj, reg, de: (t) => sb.llamadas.filter(l => l.tabla === t) };
}
(async () => {
  // a) el amigo sin moomoo: UNA consulta barata (su row moomoo por RLS) y nada más en 10 min
  {
    const A = armarCarga({ cuenta_snapshots: { data: null, error: null } });
    igual(await A.M.cargarLiquidez(), true, 'el amigo: la lectura sale bien');
    igual(A.sb.llamadas.map(l => [l.tabla, JSON.stringify(l.cadena)]), [['cuenta_snapshots', '[["select",["*"]],["eq",["broker","moomoo"]]]']],
      'UNA consulta: cuenta_snapshots select(*) del row moomoo (sin nombrar columnas: sin la 0022 no hay un 400 en la consola)');
    await A.M.cargarLiquidez(); await A.M.cargarLiquidez();
    igual([A.sb.llamadas.length, A.canales.length, A.M._liq.L, A.M._liq.ttl], [1, 0, null, 10 * 60000], 'en los 10 min siguientes ni una más; ningún canal de Realtime nuevo; sin tarjeta');
  }
  // b) sin la 0022: el row sin tipo_cuenta → ni segunda consulta ni canales
  {
    const S = armarCarga({ cuenta_snapshots: { data: { broker: 'moomoo', saldo_neto: 900, efectivo: 900, poder_compra: 900, origen: 'vps' }, error: null } });
    await S.M.cargarLiquidez();
    igual([S.de('compras_no_liquidadas').length, S.canales.length, S.M._liq.sinColumnas, S.M._liq.L, S.M._liq.ttl], [0, 0, true, null, 15 * 60000],
      'SIN la 0022: ni compras_no_liquidadas, ni canales, ni tarjeta; se vuelve a mirar en 15 min');
  }
  // c) cuenta de margen: sin compras
  {
    const Mg = armarCarga({ cuenta_snapshots: { data: ROW({ tipo_cuenta: 'MARGIN' }), error: null } });
    await Mg.M.cargarLiquidez();
    igual([Mg.de('compras_no_liquidadas').length, Mg.canales.length, Mg.M._liq.L.tipo], [0, 0, 'MARGIN'], 'cuenta MARGIN: no se leen compras ni se abren canales (la GFV es de las cuentas de efectivo)');
  }
  // d) cuenta CASH: las compras de HOY y sus canales (solo INSERT/UPDATE), una vez
  {
    const K = armarCarga({ cuenta_snapshots: { data: ROW(), error: null }, compras_no_liquidadas: { data: [COMPRA()], error: null } });
    igual(await K.M.cargarLiquidez(), true, 'CASH: lectura buena');
    igual(K.de('compras_no_liquidadas').map(l => JSON.stringify(l.cadena)), ['[["select",["*"]],["eq",["broker","moomoo"]],["or",["fecha_ny.eq.2026-11-04,and(estado.eq.no_liquidada,libre_desde.gt.2026-11-04)"]],["order",["ejecutado_at",{"ascending":true}]]]'],
      'las compras de moomoo de HOY y las de antes que aún no se liberan (fecha_ny = hoyNY() o no_liquidada con libre_desde > hoy), en orden de ejecución');
    igual([K.M._liq.L.liquidado, K.M._liq.compras.length, K.M._liq.ttl, K.M._liq.hoy], [63.42, 1, 30000, HOY], 'la caché: liquidez, compras, 30 s');
    igual(K.canales.map(c => [c.nombre, c.suscrito, c.regs.map(r => r.event + ':' + r.table)]), [
      ['mesa2-liquidez', true, ['INSERT:cuenta_snapshots', 'UPDATE:cuenta_snapshots']],
      ['mesa2-gfv', true, ['INSERT:compras_no_liquidadas', 'UPDATE:compras_no_liquidadas']]], 'Realtime en SUS canales, solo INSERT y UPDATE (nunca «*»: los DELETE no pasan por RLS)');
    await K.M.cargarLiquidez();
    igual([K.sb.llamadas.length, K.canales.length], [2, 2], 'dentro de los 30 s: de la caché, sin abrir canales dos veces');
    await K.M.cargarLiquidez(true);
    igual([K.sb.llamadas.length, K.canales.length], [4, 2], 'forzada: relee las dos (y los canales siguen siendo dos)');
    // el día cambia: se relee aunque la caché sea joven, y las compras de ayer no se arrastran
    K.reloj.hoy = '2026-11-05';
    await K.M.cargarLiquidez();
    assert(K.de('compras_no_liquidadas').slice(-1)[0].cadena.some(x => x[0] === 'or' && x[1][0] === 'fecha_ny.eq.2026-11-05,and(estado.eq.no_liquidada,libre_desde.gt.2026-11-05)'), 'al cambiar el día NY se piden las compras del día nuevo');
  }
  // e) fallos: lo leído se queda (con su hora), no rechaza, se reintenta al minuto
  {
    let falla = false;
    const F = armarCarga({ cuenta_snapshots: () => (falla ? { data: null, error: { message: 'fetch failed' } } : { data: ROW(), error: null }), compras_no_liquidadas: { data: [COMPRA()], error: null } });
    await F.M.cargarLiquidez();
    falla = true;
    igual(await F.M.cargarLiquidez(true), false, 'una lectura que falla devuelve false (no rechaza)');
    igual([F.M._liq.L && F.M._liq.L.liquidado, F.M._liq.compras.length, F.M._liq.err, F.M._liq.ttl], [63.42, 1, 'fetch failed', 60000],
      'lo leído antes se queda (su hora va a la vista) y el error se anota; reintento en 1 min');
    const F2 = armarCarga({ cuenta_snapshots: { data: ROW(), error: null }, compras_no_liquidadas: { data: null, error: { code: 'PGRST205', message: 'Could not find the table' } } });
    await F2.M.cargarLiquidez();
    igual(F2.M._liq.errCompras, 'la tabla compras_no_liquidadas aún no está en la base (migración pendiente)', 'si falta la tabla nueva, se dice (texto de la casa)');
    const F3 = armarCarga({ cuenta_snapshots: () => { throw new Error('se cortó'); } });
    igual(await F3.M.cargarLiquidez(), false, 'una excepción del cliente tampoco rechaza');
  }
  // f) una lectura forzada DURANTE otra: UNA sola más encadenada
  {
    const d = C.diferido();
    let n = 0;
    const E = armarCarga({ cuenta_snapshots: () => { n++; return n === 1 ? d.promesa : { data: ROW(), error: null }; }, compras_no_liquidadas: { data: [], error: null } });
    const p1 = E.M.cargarLiquidez();
    const p2 = E.M.cargarLiquidez(true), p3 = E.M.cargarLiquidez(true), p4 = E.M.cargarLiquidez();
    igual([p2 === p3, p4 === p1], [true, true], 'dos forzadas durante una lectura comparten UNA relectura; la no forzada espera la que va');
    d.resolver({ data: ROW(), error: null });
    await Promise.all([p1, p2, p3, p4]);
    igual(n, 2, 'dos lecturas en total (la que iba + una relectura): ningún bucle');
  }
  // g) liquidezCambio: solo moomoo; marca la caché; con el Copiloto a la vista relee forzado y repinta EN SITIO
  {
    const R = armarCarga({ cuenta_snapshots: { data: ROW(), error: null }, compras_no_liquidadas: { data: [], error: null } });
    await R.M.cargarLiquidez();
    R.M.liquidezCambio({ new: { broker: 'etrade', saldo_neto: 1 } });
    R.M.liquidezCambio({ new: { broker: 'tasty' } }); R.M.liquidezCambio(null); R.M.liquidezCambio({});
    igual([R.reg.timers.length, R.M._liq.ts > 0], [0, true], 'E*TRADE / tasty / basura en cuenta_snapshots: nada (ni relectura ni repintado)');
    R.M.liquidezCambio({ new: { broker: 'moomoo', clave_fill: 'mm-9' } });
    igual([R.reg.timers.length, R.reg.timers[0].ms, R.M._liq.ts], [1, 800, 0], 'un evento de moomoo: la caché deja de valer y se relee con 800 ms de debounce');
    const antes = R.sb.llamadas.length;
    R.reg.timers[0].f(); await respirar(); await respirar(); await respirar();
    igual([R.sb.llamadas.length - antes, R.reg.pintados], [2, 1], 'al vencer: relectura forzada (row + compras) y repintado EN SITIO');
    // un fill de moomoo por Realtime (libroFillRT) con la cuenta CASH: lo mismo (la compra sin evaluar se dice ya)
    const antesF = R.reg.timers.length;
    igual([R.M.liquidezPorFill({ broker: 'etrade', lado: 'compra' }), R.M.liquidezPorFill(null), R.reg.timers.length], [false, false, antesF], 'fill de otro bróker: nada');
    igual([R.M.liquidezPorFill({ broker: 'moomoo', lado: 'compra', clave_ext: 'mm-10' }), R.reg.timers.length, R.reg.timers[R.reg.timers.length - 1].ms], [true, antesF + 1, 800], 'fill de moomoo: relectura + repintado en sitio (800 ms)');
    const Rm = armarCarga({ cuenta_snapshots: { data: ROW({ tipo_cuenta: 'MARGIN' }), error: null } });
    await Rm.M.cargarLiquidez();
    igual([Rm.M.liquidezPorFill({ broker: 'moomoo', lado: 'compra' }), Rm.reg.timers.length], [false, 0], 'con cuenta MARGIN (o sin moomoo): un fill no toca la liquidez');
    const Q = armarCarga({ cuenta_snapshots: { data: ROW(), error: null } }, { copiloto: false });
    Q.M.liquidezCambio({ new: { broker: 'moomoo' } }); Q.reg.timers[0].f(); await respirar();
    igual([Q.sb.llamadas.length, Q.reg.pintados], [0, 0], 'fuera del Copiloto: solo se invalida la caché (la próxima visita lee fresco)');
  }

  // ════════════════ 4. pintarLiquidezEnSitio: la tarjeta, sus líneas solo si cambian, las insignias; nunca #vista ════════════════
  {
    const nodos = {};
    let vistaSets = 0;
    const $ = (s) => { if (s === '#vista') return { set innerHTML(v) { vistaSets++; }, get innerHTML() { return ''; } }; return nodos[s] || null; };
    const N = (id) => { const n = nodo(); let ih = ''; n.sets = 0; Object.defineProperty(n, 'innerHTML', { set(v) { ih = v; n.sets++; }, get() { return ih; } }); nodos['#' + id] = n; return n; };
    const _gestor = { filas: [{ id: 7, broker: 'moomoo', symbol: 'SPY', direccion: 'CALL', strike: '585.00', expiracion: '2026-11-07', contratos: 2 }, { id: 8, broker: 'etrade', symbol: 'SPY', direccion: 'CALL', strike: 585, expiracion: '2026-11-07', contratos: 2 }] };
    const _cart = { moomoo: { estado: 'ok', items: [{ broker: 'moomoo', symbol: 'TSLA', direccion: 'CALL', strike: 450, expiracion: '2026-11-07', contratos: 2, clave: 'moomoo|TSLA|CALL|450|2026-11-07' }] } };
    let enCop = true;
    const W = construir(['pintarLiquidezEnSitio', 'ctxLiquidez', 'gfvActual', 'gfvDe', 'gfvLoteDe', 'insigniaGfvDe'].concat(PURAS), {
      esc, ymdNY, $, hoyNY: () => HOYR, sesionNY: () => 'regular', _hbUltimo: null, enCopilotoAhora: () => enCop, _gestor, _cart,
      itemsCartera: (c) => (c.moomoo.items || []), claveSlug: (k) => String(k || '').replace(/[^A-Za-z0-9]/g, '_'),
    }, { consts: ['_liq', 'dineroD', 'LIQ_RUIDO_USD', 'LIQ_MISMA_LECTURA_MS', 'LIQ_TRAS_COMPRA_MS', 'LIQ_VIEJO_MIN', 'MOTIVO_GFV'] });
    Object.assign(W._liq, { L: P.liquidezDeFila(ROW({ liquidado_at: new Date(Date.now() - 20000).toISOString() })), compras: [], hoy: HOYR });
    const HOY4 = (o) => COMPRA(Object.assign({ fecha_ny: HOYR, libre_desde: MANANA }, o || {}));   // compras de HOY (el día real)
    const LIBRE4 = P.fechaCortaAviso(MANANA);
    const cont = N('liq_moomoo'); const g7 = N('g_gfv_7'); const g8 = N('g_gfv_8'); const gb = N('g_bgfv_moomoo_TSLA_CALL_450_2026_11_07');
    igual(W.pintarLiquidezEnSitio(), 3, 'sin la tarjeta pintada todavía: el contenedor y las dos insignias de moomoo (nunca las de E*TRADE)');
    assert(/Liquidez moomoo · cuenta de efectivo/.test(cont.innerHTML) && vistaSets === 0, 'la tarjeta aparece EN SITIO (en #liq_moomoo), sin tocar #vista');
    igual([g7.innerHTML, g8.sets, gb.innerHTML], ['', 0, ''], 'sin compras sin liquidar: insignias vacías');
    // ya pintada: llega una compra sin liquidar del contrato de la ficha 7 y otra del de la cartera
    const lin = N('liq_lineas'), ed = N('liq_edad');
    W._liq.pintadas = null;
    W._liq.compras = [HOY4(), HOY4({ clave_fill: 'mm-4', symbol: 'TSLA', strike: 450, no_liquidado_usd: 80 })];
    W._liq.por = null;
    const setsCont = cont.sets;
    W.pintarLiquidezEnSitio();
    igual([cont.sets, lin.sets, ed.sets], [setsCont, 1, 1], 'con la tarjeta ya en pantalla: solo sus LÍNEAS (role=status) y su edad, el contenedor no se rehace');
    assert(/SPY 585C/.test(lin.innerHTML) && /TSLA 450C/.test(lin.innerHTML) && /hace 2\d s/.test(ed.innerHTML), 'las líneas rojas nuevas y la edad al día');
    igual(g7.innerHTML, '<span class="gfv">⚠ No la vendas hoy · good faith · libre desde <span class="liqf">' + LIBRE4 + '</span> ($200.00 sin liquidar)</span>', 'la ficha de moomoo (strike «585.00» del libro) lleva su insignia');
    assert(/\$80\.00 sin liquidar/.test(gb.innerHTML) && g8.sets === 0, 'lo que el bróker tiene sin registrar también; la ficha de E*TRADE del mismo contrato, no');
    W.pintarLiquidezEnSitio();
    igual([lin.sets, ed.sets], [1, 2], 'sin cambios: las líneas NO se reescriben (el lector de pantalla no repite), la edad sí');
    // la cuenta deja de ser CASH (o se borra el row): la tarjeta se va
    W._liq.L = P.liquidezDeFila(ROW({ tipo_cuenta: 'MARGIN' })); W._liq.por = null;
    W.pintarLiquidezEnSitio();
    igual([cont.innerHTML, g7.innerHTML], ['', ''], 'sin cuenta CASH: ni tarjeta ni insignias');
    enCop = false;
    igual([W.pintarLiquidezEnSitio(), vistaSets], [0, 0], 'fuera del Copiloto no toca nada; #vista NUNCA');
    // gfvDe: solo moomoo, solo CASH, por contrato
    enCop = true;
    W._liq.L = P.liquidezDeFila(ROW()); W._liq.por = null; W._liq.compras = [HOY4()];
    igual([!!W.gfvDe({ broker: 'moomoo', symbol: 'spy', direccion: 'call', strike: 585, expiracion: '2026-11-07T00:00:00' }), W.gfvDe({ broker: 'etrade', symbol: 'SPY', direccion: 'CALL', strike: 585, expiracion: '2026-11-07' }),
      W.gfvDe({ broker: 'moomoo', symbol: 'SPY', direccion: 'PUT', strike: 585, expiracion: '2026-11-07' }), W.gfvDe(null)], [true, null, null, null], 'gfvDe: el MISMO contrato de moomoo (mayúsculas, strike, fecha); otro bróker, otro lado o nada → null');
    // R3 (revisión «la verdad»): el lunes compró 1 con dinero liquidado; hoy 1 más con $200 sin liquidar. El aviso es de la
    // COMPRA de hoy, no del contrato: la ficha del lunes no puede decir «no la vendas hoy» ni «la compraste hoy»
    W._liq.compras = [HOY4({ contratos: 1, monto_usd: 300, no_liquidado_usd: 200 })];
    const fichaLunes = { id: 9, broker: 'moomoo', symbol: 'SPY', direccion: 'CALL', strike: 585, expiracion: '2026-11-07', contratos: 1, abierta_at: '2026-11-02T15:00:00Z' };
    _cart.moomoo.items.push({ broker: 'moomoo', symbol: 'SPY', direccion: 'CALL', strike: 585, expiracion: '2026-11-07', contratos: 2, clave: 'moomoo|SPY|CALL|585|2026-11-07' });
    const gL = W.gfvDe(fichaLunes);
    igual([gL.nivel, gL.m, gL.todo], ['rojo', 1, false], 'la ficha del lunes con el bróker en ×2: los ×1 de hoy no se venden hoy, el del lunes sí (FIFO: sale primero)');
    assert(/hoy no vendas los ×1 comprados hoy/.test(W.insigniaGfvDe(fichaLunes)) && !/No la vendas hoy/.test(W.insigniaGfvDe(fichaLunes)), '… y su insignia lo dice así (no «No la vendas hoy»)', W.insigniaGfvDe(fichaLunes));
    igual(W.gfvDe(_cart.moomoo.items[1]).todo, false, 'lo mismo en el ítem de la cartera (×2): no «no la vendas»');
    // el Diario lista un lote POR COMPRA (clave_ext = clave_fill): el aviso va solo en el de hoy
    const loteLunes = { broker: 'moomoo', symbol: 'SPY', direccion: 'CALL', strike: 585, expiracion: '2026-11-07', contratos: 1, fecha_ny: '2026-11-02', clave_ext: 'D-LUNES' };
    const loteHoy = Object.assign({}, loteLunes, { fecha_ny: HOYR, clave_ext: 'mm-1' });
    igual([W.gfvLoteDe(loteLunes), W.gfvLoteDe(loteHoy) && W.gfvLoteDe(loteHoy).todo, W.gfvLoteDe(loteHoy) && W.gfvLoteDe(loteHoy).usd], [null, true, 200],
      'Diario: el lote del lunes NO lleva el aviso de la compra de hoy; el de hoy sí («no la vendas hoy», $200)');
    _cart.moomoo.items.pop();
    igual(W.gfvDe(fichaLunes).todo, true, 'sin leer la cartera, con la ficha (×1, no sabe del refuerzo de hoy): «no la vendas hoy» (lo prudente)');
  }

  // ════════════════ 5. el módulo ENTERO ════════════════
  function armarModulo(rutas, op) {
    op = op || {};
    const llamadas = [];
    const sb = C.sbFalso((tabla, cadena) => { llamadas.push({ tabla, cadena }); const r = rutas[tabla]; return typeof r === 'function' ? r(cadena) : (r || { data: [], error: null }); });
    const canales = [];
    const canal = (nombre) => { const c = { nombre, regs: [], on(_e, cfg, cb) { c.regs.push({ event: cfg && cfg.event, table: cfg && cfg.table, cb }); return c; }, subscribe() { c.suscrito = true; return c; } }; canales.push(c); return c; };
    const mod = C.cargarModuloEntero({ hash: op.hash || '#/copiloto', src: './app/main.js?v=69', supabase: { createClient: () => ({ from: sb.from, channel: canal, auth: { onAuthStateChange() {}, getSession: () => Promise.resolve({ data: { session: null } }) } }) } });
    const nodos = {};
    let vista = '', vistaSets = 0;
    const N = (s) => { if (nodos[s]) return nodos[s]; const n = nodo(); let ih = ''; n.sets = 0; Object.defineProperty(n, 'innerHTML', { set(v) { ih = v; n.sets++; }, get() { return ih; } }); nodos[s] = n; return n; };
    mod.win.document.querySelector = (s) => {
      if (s === '#vista') { const n = nodo(); Object.defineProperty(n, 'innerHTML', { set(v) { vista = v; vistaSets++; }, get() { return vista; } }); return n; }
      if (/^#(liq_|g_gfv_|g_bgfv_)/.test(s)) return (op.sinNodos ? null : N(s));
      return op.modal && s === '.modal' ? nodo() : (s === '.modal' ? null : nodo());
    };
    if (op.ancho) mod.win.innerWidth = op.ancho;
    if (mod.cargo) mod.ev("sesionActiva = { user: { id: 'u1' } }; _hbUltimo = null;");
    return { mod, llamadas, canales, nodos, N, vista: () => vista, vistaSets: () => vistaSets, de: (t) => llamadas.filter(l => l.tabla === t) };
  }
  const POSM = { id: 7, user_id: 'u1', estado: 'abierta', broker: 'moomoo', symbol: 'SPY', direccion: 'CALL', strike: 585, expiracion: MANANA, contratos: 2, prima_fill: 2.56, abierta_at: new Date(Date.now() - 3600000).toISOString(), plan_pct: 35 };
  const rutasCash = (compras) => ({
    cuenta_snapshots: (cadena) => cadena.some(c => c[0] === 'eq' && c[1][0] === 'broker') ? { data: ROW({ liquidado_at: new Date(Date.now() - 12000).toISOString(), liquidado_inicio_fecha: HOYR, se_libera_el: MANANA }), error: null } : { data: [ROW({ liquidado_at: new Date(Date.now() - 12000).toISOString() })], error: null },
    compras_no_liquidadas: () => ({ data: compras(), error: null }),
    posiciones: { data: [POSM], error: null },
  });
  let comprasHoy = [COMPRA({ expiracion: MANANA, fecha_ny: HOYR, libre_desde: MANANA, ejecutado_at: new Date().toISOString() })];
  // a) Andrés (CASH) en el iPhone: la tarjeta y la insignia en la tarjeta de la posición
  {
    const Z = armarModulo(rutasCash(() => comprasHoy));
    assert(Z.mod.cargo, 'main.js entero carga con el supabase de juguete', Z.mod.error);
    let revento = null;
    try { await Z.mod.ev('vistaCopiloto(null)'); } catch (e) { revento = String((e && e.stack) || e); }
    assert(!revento, 'vistaCopiloto corre entero en el DOM de juguete', revento);
    const v = Z.vista();
    assert(/<div id="liq_moomoo"><div class="card liq">/.test(v) && /Liquidez moomoo · cuenta de efectivo/.test(v), 'el Copiloto pinta la tarjeta de liquidez');
    assert(v.indexOf('id="liq_moomoo"') < v.indexOf('POSICIONES ABIERTAS'), '… justo encima de las posiciones');
    const libre = Z.mod.ev(`fechaCortaAviso('${MANANA}')`);
    assert(new RegExp('<div class="gfvw" id="g_gfv_7"><span class="gfv">⚠ No la vendas hoy · good faith · libre desde <span class="liqf">' + libre + '</span> \\(\\$200\\.00 sin liquidar\\)</span></div>').test(v), 'la tarjeta de la posición de moomoo lleva la insignia roja (iPhone)', (v.match(/g_gfv_7[\s\S]{0,200}/) || [''])[0]);
    igual([Z.de('cuenta_snapshots').length, Z.de('compras_no_liquidadas').length], [1, 1], 'UNA lectura del row y UNA de las compras');
    assert(Z.canales.some(c => c.nombre === 'mesa2-liquidez') && Z.canales.some(c => c.nombre === 'mesa2-gfv') && Z.canales.flatMap(c => c.regs).every(r => r.event !== '*'), 'con la cuenta CASH se abren sus canales (sin «*»)');
    // Realtime: una compra nueva → repintado EN SITIO (#liq_lineas y la insignia), #vista intacta. Antes, que termine lo
    // que vistaCopiloto dejó en marcha (la cartera leída DESPUÉS de pintar redibuja una vez si cambió: eso no es Realtime)
    for (let i = 0; i < 30; i++) await respirar();
    Z.mod.ev("sesionActiva = { user: { id: 'u1' } };");   // al cargar, getSession() de juguete (sin sesión) llamó a arrancar(null)
    Z.mod.win.setTimeout = (f) => { f(); return 1; };
    Z.N('#liq_lineas'); Z.N('#liq_edad'); Z.N('#liq_moomoo'); Z.N('#g_gfv_7');
    const sets0 = Z.vistaSets();
    comprasHoy = comprasHoy.concat([COMPRA({ clave_fill: 'mm-2', no_liquidado_usd: 100, expiracion: MANANA, fecha_ny: HOYR, libre_desde: MANANA, ejecutado_at: new Date().toISOString() })]);
    const cGfv = Z.canales.find(c => c.nombre === 'mesa2-gfv');
    cGfv.regs.find(r => r.event === 'INSERT').cb({ new: { broker: 'moomoo', clave_fill: 'mm-2' } });
    for (let i = 0; i < 30; i++) await respirar();
    igual(Z.vistaSets(), sets0, 'el evento NO repinta #vista (ni cierra un cuadro ni quita el foco)');
    assert(/\$300\.00 sin liquidar/.test(Z.nodos['#g_gfv_7'].innerHTML) && /mm-2|SPY 585C[\s\S]*SPY 585C/.test(Z.nodos['#liq_lineas'].innerHTML), 'la insignia suma la compra nueva y la tarjeta tiene su línea, en sitio', Z.nodos['#g_gfv_7'].innerHTML);
    // un fill de moomoo llega por Realtime y el servidor no escribió su fila: la tarjeta lo dice EN SITIO
    const setsF = Z.vistaSets();
    Z.mod.ev(`libroFillNuevo({ new: { id: 990, user_id: 'u1', broker: 'moomoo', lado: 'compra', clave_ext: 'mm-sinfila', symbol: 'SPY', direccion: 'CALL', strike: 585, expiracion: '${MANANA}', contratos: 1, precio: 1.5, ejecutado_at: new Date().toISOString(), fecha_ny: '${HOYR}' } })`);
    for (let i = 0; i < 30; i++) await respirar();
    assert(/No sé si tu compra <b>SPY 585C<\/b> ×1/.test(Z.nodos['#liq_lineas'].innerHTML) && Z.vistaSets() === setsF, 'un fill de moomoo por Realtime sin su fila: «no sé si tu compra… usó dinero sin liquidar», en sitio (sin tocar #vista)', Z.nodos['#liq_lineas'].innerHTML.slice(0, 900));
    // con un cuadro abierto, igual en sitio
    Z.mod.win.document.querySelector = ((q) => (s) => (s === '.modal' ? nodo() : q(s)))(Z.mod.win.document.querySelector);
    Z.canales.find(c => c.nombre === 'mesa2-liquidez').regs.find(r => r.event === 'UPDATE').cb({ new: { broker: 'moomoo' } });
    for (let i = 0; i < 30; i++) await respirar();
    igual(Z.vistaSets(), sets0, 'con un cuadro abierto tampoco se toca #vista');
    // el cuadro «Vender en moomoo» avisa
    let hojaHtml = '';
    Z.mod.win.document.createElement = () => { const n = nodo(); Object.defineProperty(n, 'innerHTML', { set(x) { hojaHtml = x; }, get() { return hojaHtml; } }); return n; };
    Z.mod.win.document.body = nodo({ appendChild() {} });
    Z.mod.ev('abrirVentaFuera(gestorFila(7), 2.9)');
    assert(/<div class="aviso gfvav" role="alert">⚠ <b>No la vendas hoy<\/b>: la compraste hoy con \$300\.00 de dinero sin liquidar/.test(hojaHtml), 'el cuadro «Vender en moomoo» dice «No la vendas hoy» antes del ticket', hojaHtml.slice(0, 500));
    // el Diario: la insignia en «abiertos según el libro»
    const hA = Z.mod.ev(`seccionAbiertosDiario([{ broker: 'moomoo', symbol: 'SPY', direccion: 'CALL', strike: 585, expiracion: '${MANANA}', contrato: 'SPY|CALL|585|${MANANA}', contratos: 1, prima: 2, costo: 200, fecha_ny: '2026-11-02', dias_abiertos: 2, vence_en: 1, clave_ext: 'D-LUNES' },
      { broker: 'moomoo', symbol: 'SPY', direccion: 'CALL', strike: 585, expiracion: '${MANANA}', contrato: 'SPY|CALL|585|${MANANA}', contratos: 2, prima: 2.56, costo: 512, fecha_ny: '${HOYR}', dias_abiertos: 0, vence_en: 1, clave_ext: 'mm-1' },
      { broker: 'etrade', symbol: 'SPY', direccion: 'CALL', strike: 585, expiracion: '${MANANA}', contrato: 'SPY|CALL|585|${MANANA}', contratos: 1, prima: 2, costo: 200, fecha_ny: '${HOYR}', dias_abiertos: 0, vence_en: 1 }], [], [])`);
    igual((hA.match(/class="gfv"/g) || []).length, 1, 'Diario: la insignia en el lote de HOY de moomoo (ni en el del lunes del mismo contrato ni en el de E*TRADE)');
    assert(hA.indexOf('class="gfv"') > hA.indexOf("entró " + Z.mod.ev(`fechaCorta('${HOYR}')`)), '… y es la del lote que entró hoy');
    // el latido trae el descuadre de hoy: la tarjeta lo dice en sitio y el cuadro de venta ya no afirma el monto
    Z.mod.ev("_hbUltimo = { latido_at: new Date().toISOString(), detalle: { liquidez: { descuadre: true, ultima_lectura_at: new Date().toISOString(), ultimo_error: null } } }");
    Z.mod.ev('pintarLiquidezEnSitio()');
    assert(/El cálculo del servidor no cuadra con el liquidado de moomoo/.test(Z.nodos['#liq_lineas'].innerHTML), 'módulo: con el descuadre del latido, la tarjeta lo dice (en sitio)');
    const avD = Z.mod.ev('avisoVentaGfv(gestorFila(7))');
    assert(/No la vendas hoy/.test(avD) && !/\$300\.00/.test(avD), 'módulo: con el descuadre, el cuadro de venta sigue avisando pero sin afirmar el monto', avD);
    Z.mod.ev('_hbUltimo = null');
  }
  // b) en la computadora (tabla del gestor): la insignia arriba del detalle de la fila
  {
    const T = armarModulo(rutasCash(() => [COMPRA({ expiracion: MANANA, fecha_ny: HOYR, libre_desde: MANANA })]), { ancho: 1400 });
    await T.mod.ev('vistaCopiloto(null)');
    assert(/<tr class="gdet"><td colspan="10"><div class="gfvw" id="g_gfv_7"><span class="gfv">⚠ No la vendas hoy/.test(T.vista()), 'tabla del Mac: la insignia encabeza la fila de detalle de la posición de moomoo');
  }
  // c) el amigo (sin moomoo) y la base sin la 0022: nada nuevo a la vista, una sola consulta, ningún canal
  for (const [nombre, fila] of [['el amigo sin moomoo', null], ['la base SIN la 0022', { broker: 'moomoo', saldo_neto: 900, efectivo: 900, poder_compra: 900, origen: 'vps', capturado_at: new Date().toISOString() }]]) {
    const A = armarModulo({ cuenta_snapshots: (cadena) => cadena.some(c => c[0] === 'eq') ? { data: fila, error: null } : { data: fila ? [fila] : [], error: null } });
    await A.mod.ev('vistaCopiloto(null)');
    await A.mod.ev('vistaCopiloto(null)');
    const v = A.vista();
    assert(/<div id="liq_moomoo"><\/div>/.test(v) && !/Liquidez moomoo|class="gfv/.test(v), nombre + ': el contenedor vacío (oculto por :empty) y ninguna tarjeta ni insignia');
    igual([A.de('cuenta_snapshots').length, A.de('compras_no_liquidadas').length, A.canales.filter(c => /liquidez|gfv/.test(c.nombre)).length], [1, 0, 0],
      nombre + ': UNA consulta barata en dos visitas, ninguna a compras_no_liquidadas, ningún canal nuevo');
  }
  // d) Cuentas: «liquidado $X» junto al saldo de moomoo
  {
    const K = armarModulo(rutasCash(() => []), { hash: '#/cuentas' });
    K.mod.ev("_cuentasVista = 'cuentas'; etradeSaldo = async () => null; schwabSaldo = async () => null;");
    let revento = null;
    try { await K.mod.ev('vistaCuentasSaldos()'); } catch (e) { revento = String((e && e.stack) || e); }
    assert(!revento, 'vistaCuentasSaldos corre entera', revento);
    assert(/\$3,871<\/span><div class="fresco liqcta">liquidado <b class="mono">\$63\.42<\/b><\/div>/.test(K.vista()), 'Cuentas: la tarjeta de moomoo dice «liquidado $63.42» debajo del saldo', (K.vista().match(/moomoo[\s\S]{0,600}/) || [''])[0].slice(0, 600));
  }

  // ════════════════ 6. el fuente y el CSS ════════════════
  {
    const codigo = NOMBRES.concat(['ctxLiquidez', 'insigniaGfvDe', 'avisoVentaGfv']).map(extraer).join('\n');
    assert(!/\.(insert|update|upsert|delete)\(/.test(codigo), 'el código de la liquidez solo LEE (ni insert, ni update, ni upsert, ni delete)');
    assert(!/fetch\(|etProxy\(|swLlamar\(/.test(codigo), '… y no habla con brókeres ni con el proxy');
    assert(!/select\('[^']*(efectivo_liquidado|tipo_cuenta|liquidado_at|se_libera_el)/.test(FUENTE), 'ninguna consulta nombra las columnas nuevas (sin la 0022 sería un 400): select(*) y se mira la clave');
    assert(!/table: 'compras_no_liquidadas' \}, [^)]*\)[\s\S]{0,5}/.test(extraer('suscribir')), 'suscribir() no abre los canales nuevos para todos (solo suscribirLiquidez, con la cuenta CASH)');
    const vc = extraer('vistaCopiloto');
    assert(/cargarLiquidez\(\),/.test(vc) && vc.indexOf('cargarLiquidez()') < vc.indexOf('libroParaUnir()'), 'vistaCopiloto lee la liquidez en el mismo Promise.all que lo demás');
    assert(/if \(copilotoEnUso\(\)\) pintarLiquidezEnSitio\(\);/.test(vc), 'con un parámetro del gestor enfocado, la liquidez va en sitio (no se repinta #vista)');
    assert(/cargarLiquidez\(\) : null[,\]]/.test(extraer('vistaDiario')) && /typeof cargarLiquidez === 'function'/.test(extraer('vistaDiario')), 'el Diario usa la misma caché (con su guarda typeof)');
    const INDEX = fs.readFileSync(path.join(path.dirname(process.argv[2]), '..', 'index.html'), 'utf8');
    assert(/#liq_moomoo:empty\{display:none\}/.test(INDEX) && /\.gfvw:empty\{display:none\}/.test(INDEX), 'CSS: contenedores vacíos ocultos (el amigo no ve ni un hueco)');
    assert(/\.gfv\{display:inline-block;max-width:100%;[^}]*white-space:normal/.test(INDEX) && /\.liqal,\.liqam,\.gfv\{overflow-wrap:anywhere/.test(INDEX), 'CSS: la insignia y las líneas se parten a 375 px (sin desborde lateral)');
    assert(/\.liqal\{[^}]*color:var\(--avrojo\)/.test(INDEX) && /\.liqam\{[^}]*color:var\(--avoro\)/.test(INDEX) && /\.gfv\{[^}]*color:var\(--avrojo\)/.test(INDEX), 'CSS: rojo y ámbar con --avrojo/--avoro (AA en tema claro y oscuro)');
    assert(/\.liqedad\.viejo\{color:var\(--avoro\)/.test(INDEX), 'CSS: «dato viejo» en ámbar');
    assert(/\.liqf\{white-space:nowrap\}/.test(INDEX), 'CSS: «jue 5-nov» no se parte en «jue 5-» / «nov»');
  }
  C.resumen();
})().catch(e => { console.log('FALLA: excepción inesperada → ' + (e && e.stack || e)); C.resumen(); });
