#!/usr/bin/env node
/* v75 · spec77 B3/B5 «Patrones»: las funciones PURAS que la pantalla solo pinta. Viajes SINTÉTICOS con valores calculados a
   mano (ningún dato real):
     1. la balanza (W, L, necesario, PF, mediana, «cada 10»), la lectura neutra y las dos formas de quedar en cero
     2. intervalos contando por días (intervaloPorDias): un caso conocido, 1 día y < 5 días sin intervalo
     3. curva: máxima caída con la fecha del pico y del fondo, rachas, y rachaMaximaEsperada contra la enumeración exacta
     4. la cola (N = max(5, n × 2,5 %), sumas)
     5. rasgos de los desgloses: DTE, franjas (9:35:00), día, prima (1,00 y 2,50), rango de la academia y su parte del día,
        tamaño, duración y compras (promedió a la baja; una orden llenada en pedazos es UNA compra)
     6. después de una pérdida (y por días: paró / siguió / sin pérdidas)
     7. con señal / sin señal / contra la señal (dentro y fuera de 60 min, misma y opuesta dirección, otro símbolo)
     8. «Tu corte» del plan y el simulador (corte, toma, ambos, tamaño fijo, comisiones)
     9. con «Ocultar pérdidas» Patrones sigue viendo las perdedoras (F.viajes entero, no lo de diarioSinPerdidas)
    10. neutralidad de los textos y pureza
    11. (v75 parte 2, B1/B2/B4) LA PANTALLA: la subvista elegida y guardada, 'patrones' no cae en la rama de Cuentas (todos los
        sitios que miran _cuentasVista), las señales paginadas por clave, la vista entera sobre un libro de fills de juguete con
        «Ocultar pérdidas» encendido (su línea fija y las perdedoras contadas), el orden de los bloques, el simulador sin red
        con su advertencia siempre, «Tu plan», «Sin operaciones…», el aviso de pocos y la curva con el tramo de la caída
   Uso: node test_patrones.js mesa-2-app/app/main.js */
'use strict';
const path = require('path');
const C = require(path.join(__dirname, 'casa_pruebas.js'))(process.argv[2], 'test_patrones.js');
const { FUENTE, assert, igual, cerca, construir, extraer, resumen } = C;

const P = construir(['patronesCalcular', 'patronesSimular', 'cortePatrones', 'limitesPlanPatrones', 'pctBrutoViaje', 'senalesPatrones',
  'despuesDePerdidaPatrones', 'desglosePatrones', 'rasgosViajePatrones', 'promedioALaBaja', 'comprasViajePatrones', 'rachaMaximaEsperada',
  'intervaloPorDias', 'grupoPatrones', 'partesNYViaje', 'sumaPnlPatrones', 'medianaPatrones', 'patronesViajesPeriodo', 'enPeriodoDiario',
  'lunesDe', 'diasEntre', 'normSimboloSenal', 'direccionSenal', 'rangoValido', 'bandaDelDia', 'diarioSinPerdidas'], {},
{ consts: ['PATRONES_MIN_N', 'PATRONES_MIN_FILA', 'PATRONES_MIN_DIAS', 'PATRONES_SENAL_MIN', 'PATRONES_COLA_PCT', 'PATRONES_CORTES',
  'PATRONES_TOMAS', 'PATRONES_FRANJAS', 'PATRONES_AVISO_SIM', 'PATRONES_NOTA_DURACION', 'PATRONES_NOTA_FILA', 'PATRONES_NOTA_POCOS',
  'PATRONES_NOTA_OCULTAS', 'PATRONES_SIN_VIAJES', 'DIAS_ES', 'RANGOS_TABLA', 'PLANES'] });
const TABLA = P.RANGOS_TABLA, P10 = P.PLANES.PLAN_10, P35 = P.PLANES.PLAN_35;

// un viaje sintético (la forma de viajeDe). En diciembre Nueva York va a UTC−5: 14:35Z = 9:35 ET.
let seq = 0;
function viaje(o) {
  o = o || {}; seq++;
  const ent = o.entrada_at !== undefined ? o.entrada_at : '2026-12-08T14:35:00.000Z';
  const sal = o.salida_at || new Date(Date.parse(ent) + 5 * 60000).toISOString();
  const costo = o.costo != null ? o.costo : 100, pnl = o.pnl != null ? o.pnl : 0, com = o.comisiones != null ? o.comisiones : 0;
  const prima = o.prima_entrada != null ? o.prima_entrada : costo / 100;
  return Object.assign({ broker: 'moomoo', symbol: 'TSLA', direccion: 'CALL', strike: 400, expiracion: '2026-12-11', contratos: 1, prima_entrada: prima,
    costo, venta: costo + pnl + com, comisiones: com, pnl, entrada_at: ent, salida_at: sal, fecha_ny: sal.slice(0, 10),
    duracion_min: (Date.parse(sal) - Date.parse(ent)) / 60000, sin_hora: false, vencido: false, compras: 1,
    tramos: [{ ids: { abre: 'c' + seq, cierra: 'v' + seq }, contratos: 1, prima_entrada: prima, entrada_at: ent }] }, o);
}
const en = (dia, hm, s) => `2026-12-${dia}T${hm}:${s || '00'}.000Z`;   // dia '08', hm '14:35' (UTC)

// ════════════════ 1. balanza, lectura y dos formas de quedar en cero ════════════════
const B6 = [['07', 100], ['08', 200], ['09', -300], ['10', 50], ['11', 0], ['14', -100]].map(([d, p]) => viaje({ pnl: p, entrada_at: en(d, '14:35') }));
{
  const R = P.patronesCalcular(B6, [], null, TABLA), b = R.balanza;
  igual([b.n, b.ganadoras, b.perdedoras, b.cero, b.acierto], [6, 3, 2, 1, 50], 'n 6: 3 ganadoras, 2 perdedoras, 1 en $0; acierto 50 % (pnl > 0 sobre todos)');
  igual([b.gan_media, b.perd_media, b.ratio, b.necesario], [116.67, -200, 0.58, 63.2], 'W = 350/3 = 116.67, L = −200, W/|L| = 0.58, necesario = 200/(116.67+200) = 63.2 %');
  igual([b.media, b.diez, b.mediana, b.pf, b.total], [-8.33, -83.33, 25, 0.88, -50], 'media −50/6 = −8.33, «cada 10» −83.33, mediana (0+50)/2 = 25, PF 350/400 = 0.88, total −50');
  igual(b.lectura[0], 'Con estas medias, el acierto que necesitas para no perder es 63.2 %; el tuyo es 50.0 %.', 'lectura neutra: el acierto necesario y el tuyo');
  assert(/todavía no se distingue de cero/.test(b.lectura[1] || ''), 'y el IC de la media cruza 0: «todavía no se distingue de cero»', b.lectura[1]);
  igual([R.pocos, R.aviso_pocos], [true, 'Con menos de 30 operaciones los números son orientativos.'], 'con n < 30: aviso de orientativo');
  // dos formas: p = ganadoras / (ganadoras + perdedoras) = 3/5 (el viaje en $0 no inclina la balanza)
  igual(R.cero, { perd_max: -175, gan_min: 133.33, p: 60 }, 'dos formas de quedar en cero: perdedora media ≤ $175 (W·p/(1−p)) o ganadora media ≥ $133.33 (|L|·(1−p)/p)');
  cerca(0.6 * 116.6667 + 0.4 * R.cero.perd_max, 0, 'comprobación: con la perdedora media −175, 0.6·W + 0.4·L = 0', 0.01);
  cerca(0.6 * R.cero.gan_min + 0.4 * -200, 0, 'y con la ganadora media 133.33, 0.6·W + 0.4·L = 0', 0.01);
  igual(P.patronesCalcular(B6.filter(v => v.pnl >= 0), [], null, TABLA).cero, null, 'sin perdedoras (p = 1): no se muestran las dos formas');
  igual(P.patronesCalcular(B6.filter(v => v.pnl <= 0), [], null, TABLA).cero, null, 'sin ganadoras (p = 0): tampoco');
  const vacio = P.patronesCalcular([], [], P10, TABLA);
  igual([vacio.n, vacio.vacio, vacio.texto], [0, true, 'Sin operaciones cerradas en este período.'], 'sin viajes: «Sin operaciones cerradas en este período.»');
  igual(P.sumaPnlPatrones([{ pnl: 0.1 }, { pnl: 0.2 }]), 0.3, 'las sumas van en centavos: 0.1 + 0.2 = 0.3 exacto');
  const sinLect = P.patronesCalcular(B6.map(v => Object.assign({}, v, { pnl: Math.abs(v.pnl) + 1 })), [], null, TABLA).balanza;
  igual(sinLect.lectura, [], 'sin pérdidas y con un IC de la media lejos de 0: sin textos de lectura');
}

// ════════════════ 2. intervalos contando por días ════════════════
{
  // 5 días (n_d, k_d): (2,2) (2,0) (1,1) (1,0) (2,1) → p = 4/8; Σ(k_d − p·n_d)² = 1 + 1 + .25 + .25 + 0 = 2.5
  // se = sqrt(5/4 · 2.5) / 8 = 0.2209709; IC = 0.5 ± 1.96·se
  const dias = [['07', [1, 1]], ['08', [-1, -1]], ['09', [1]], ['10', [-1]], ['11', [1, -1]]];
  const vs = []; dias.forEach(([d, ps]) => ps.forEach((p, i) => vs.push(viaje({ pnl: p * 10, entrada_at: en(d, '14:3' + i) }))));
  const ic = P.intervaloPorDias(vs, 'acierto');
  igual([ic.n, ic.dias, ic.pocos], [8, 5, false], '8 viajes en 5 días');
  cerca(ic.est, 0.5, 'acierto por días: 0.5'); cerca(ic.se, Math.sqrt(1.25 * 2.5) / 8, 'se = sqrt(D/(D−1)·Σ(k_d − p·n_d)²)/Σn_d', 1e-9);
  cerca(ic.inf, 0.5 - 1.96 * 0.22097087, 'inferior = p − 1.96·se', 1e-6); cerca(ic.sup, 0.5 + 1.96 * 0.22097087, 'superior = p + 1.96·se', 1e-6);
  const R = P.patronesCalcular(vs, [], null, TABLA);
  igual([R.balanza.ic_acierto.inf, R.balanza.ic_acierto.sup, R.balanza.ic_acierto.dias], [6.69, 93.31, 5], 'patronesCalcular lo da en %: 6.69–93.31 (5 días)');
  // la media del pnl: días con 10, −10, 20, −20, 0 → est 0, Σ² = 1000, se = sqrt(1250)/5
  const vm = [10, -10, 20, -20, 0].map((p, i) => viaje({ pnl: p, entrada_at: en(['07', '08', '09', '10', '11'][i], '14:35') }));
  const im = P.intervaloPorDias(vm, 'pnl');
  cerca(im.est, 0, 'media del pnl por días: 0'); cerca(im.se, Math.sqrt(1250) / 5, 'su se', 1e-9); cerca(im.sup, 1.96 * Math.sqrt(1250) / 5, '±1.96·se', 1e-9);
  // los viajes del mismo día cuentan juntos: 6 viajes en 1 día → sin intervalo
  const uno = [1, -1, 1, 1, -1, 1].map((p, i) => viaje({ pnl: p, entrada_at: en('08', '14:4' + i) }));
  const i1 = P.intervaloPorDias(uno, 'acierto');
  igual([i1.dias, i1.pocos, i1.inf, i1.sup], [1, true, null, null], 'un solo día: «pocos días», sin intervalo');
  const b1 = P.patronesCalcular(uno, [], null, TABLA).balanza;
  igual([b1.ic_acierto.pocos, b1.ic_acierto.inf, b1.ic_media.inf, b1.pocos_dias], [true, null, null, true], 'y patronesCalcular tampoco lo da');
  igual(P.intervaloPorDias(vs.filter(v => v.fecha_ny !== '2026-12-11'), 'acierto').pocos, true, '4 días: todavía pocos (D < 5)');
  igual(P.intervaloPorDias([], 'pnl'), null, 'sin viajes: null');
  cerca(P.intervaloPorDias(vs, v => (v.pnl > 0 ? 1 : 0)).est, 0.5, 'el campo también puede ser una función del viaje');
}

// ════════════════ 3. curva, caída, rachas y la racha esperable ════════════════
{
  const R = P.patronesCalcular(B6, [], null, TABLA), c = R.curva;
  igual(c.puntos.map(p => p.acum), [100, 300, 0, 50, 50, -50], 'P&L acumulado por viaje en orden de salida');
  igual([c.max_caida, c.pico_fecha, c.pico_valor, c.fondo_fecha, c.fondo_valor], [350, '2026-12-08', 300, '2026-12-14', -50],
    'máxima caída $350: del pico (+300, 08-dic) al fondo (−50, 14-dic)');
  igual([c.mejor_racha, c.peor_racha], [2, 1], 'mejor racha 2 ganadoras; peor 1 perdedora (un $0 corta las dos)');
  // orden de salida, no de entrada
  const des = [viaje({ pnl: -10, entrada_at: en('08', '14:40'), salida_at: en('08', '15:00') }), viaje({ pnl: 30, entrada_at: en('08', '14:35'), salida_at: en('08', '14:50') })];
  igual(P.patronesCalcular(des, [], null, TABLA).curva.puntos.map(p => p.acum), [30, 20], 'la curva sigue el orden de SALIDA (la que salió antes va primero)');
  const pierde = P.patronesCalcular([viaje({ pnl: -5 }), viaje({ pnl: -5, entrada_at: en('09', '14:35') })], [], null, TABLA).curva;
  igual([pierde.max_caida, pierde.pico_fecha, pierde.peor_racha], [10, null, 2], 'si nunca estuvo arriba, el pico es el inicio (null) y la caída llega hasta −10');
  igual(c.esperada, P.rachaMaximaEsperada(6, 3 / 6), 'la racha esperable usa n y q = 1 − acierto');
  // rachaMaximaEsperada contra la enumeración de las 2^n secuencias
  igual(P.rachaMaximaEsperada(3, 0.5), { mediana: 1, p95: 3 }, 'n=3, q=0.5: P(racha ≤ 0,1,2,3) = 1/8, 5/8, 7/8, 1 → mediana 1, p95 3');
  const enumerar = (n, q) => {
    const dist = new Array(n + 1).fill(0);
    for (let m = 0; m < (1 << n); m++) {
      let pr = 1, r = 0, mx = 0;
      for (let i = 0; i < n; i++) { const L = (m >> i) & 1; pr *= L ? q : 1 - q; r = L ? r + 1 : 0; mx = Math.max(mx, r); }
      dist[mx] += pr;
    }
    let acc = 0, med = null, p95 = null;
    for (let k = 0; k <= n; k++) { acc += dist[k]; if (med == null && acc >= 0.5 - 1e-12) med = k; if (p95 == null && acc >= 0.95 - 1e-12) p95 = k; }
    return { mediana: med, p95 };
  };
  let todos = true, malo = '';
  for (let n = 1; n <= 12; n++) for (const q of [0.2, 0.4, 0.5, 0.6, 0.8]) {
    const a = P.rachaMaximaEsperada(n, q), b = enumerar(n, q);
    if (JSON.stringify(a) !== JSON.stringify(b)) { todos = false; malo = `n=${n} q=${q}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`; }
  }
  assert(todos, 'la DP exacta coincide con la enumeración para n = 1…12 y q = 0.2…0.8', malo);
  igual([P.rachaMaximaEsperada(10, 0), P.rachaMaximaEsperada(10, 1)], [{ mediana: 0, p95: 0 }, { mediana: 10, p95: 10 }], 'q = 0: ninguna racha; q = 1: todas');
  igual([P.rachaMaximaEsperada(0, 0.5), P.rachaMaximaEsperada(5, 1.5), P.rachaMaximaEsperada(5, 'x')], [null, null, null], 'sin viajes o q fuera de [0, 1]: null');
  const t0 = Date.now(), g = P.rachaMaximaEsperada(800, 0.4);
  assert(Date.now() - t0 < 2000 && g.mediana >= 5 && g.mediana <= 9 && g.p95 > g.mediana, '800 viajes con q = 0.4: rápido y razonable (mediana ~7)', JSON.stringify(g));
}

// ════════════════ 4. la cola ════════════════
{
  const R = P.patronesCalcular(B6, [], null, TABLA);
  igual([R.cola.N, R.cola.suma, R.cola.resto, R.cola.media_sin], [5, -250, 200, 200], 'n 6 → N = max(5, round(0.15)) = 5: suman −250, el resto +200, media sin ellos +200');
  igual(R.cola.lista.map(x => x.pnl), [-300, -100, 0, 50, 100], 'la lista va de peor a mejor');
  assert(['fecha', 'symbol', 'direccion', 'strike', 'expiracion', 'contratos', 'pnl'].every(k => k in R.cola.lista[0]) && !('cuenta' in R.cola.lista[0]), 'cada fila: fecha, contrato, contratos y $ (sin la cuenta)');
  const nN = (n) => P.patronesCalcular(Array.from({ length: n }, (_, i) => viaje({ pnl: i - n / 2, entrada_at: en('08', '14:35') })), [], null, TABLA).cola.N;
  igual([nN(3), nN(200), nN(240), nN(400), nN(760)], [3, 5, 6, 10, 19], 'N = max(5, round(n × 2.5 %)) (sin pasar de n): 3, 5, 6, 10 y 19 con 760');
}

// ════════════════ 5. rasgos de los desgloses ════════════════
{
  const r = (o) => P.rasgosViajePatrones(viaje(o), TABLA);
  // franjas por el minuto NY de ENTRADA, con segundos
  igual([r({ entrada_at: en('08', '14:29', '59') }).franja, r({ entrada_at: en('08', '14:30') }).franja, r({ entrada_at: en('08', '14:34', '59') }).franja,
    r({ entrada_at: en('08', '14:35') }).franja, r({ entrada_at: en('08', '20:59', '59') }).franja, r({ entrada_at: en('08', '21:00') }).franja],
  ['antes de 9:30', '9:30–9:35', '9:30–9:35', '9:35–9:45', '15:00–16:00', 'después de 16:00'], 'franjas: 9:34:59 es «9:30–9:35», 9:35:00 ya es «9:35–9:45»; 16:00 es «después»');
  igual(r({ entrada_at: en('08', '19:00'), salida_at: en('08', '19:05') }).franja, '13:30–15:00', 'en horario de invierno 19:00Z = 14:00 ET');
  igual(P.rasgosViajePatrones(viaje({ entrada_at: '2026-07-14T13:35:00.000Z' }), TABLA).franja, '9:35–9:45', 'y en verano (UTC−4) 13:35Z = 9:35 ET');
  const sh = r({ entrada_at: '2026-12-08T00:00:00.000Z', salida_at: '2026-12-08T00:00:00.000Z', sin_hora: true, duracion_min: null });
  igual([sh.franja, sh.dia, sh.duracion], ['sin hora', 'martes', 'sin hora'], 'una entrada sin hora (medianoche exacta): «sin hora», pero su día (martes 8-dic)');
  // DTE: fecha NY de entrada contra la expiración
  igual(['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-15', '2026-12-16', '2026-12-07'].map(x => r({ expiracion: x }).dte), ['0', '1', '2–7', '2–7', '8+', '0'],
    'DTE: 0 (vence hoy), 1, 2–7 (2 y 7), 8+; una expiración pasada cuenta como 0');
  igual(r({ entrada_at: '2026-12-09T03:00:00.000Z', expiracion: '2026-12-09' }).dte, '1', 'a las 22:00 ET del 8-dic (03:00Z del 9) la fecha NY es la del 8: DTE 1');
  igual([r({ entrada_at: en('07', '14:35') }).dia, r({ entrada_at: en('11', '20:00') }).dia], ['lunes', 'viernes'], 'día de la semana NY de entrada');
  // prima por contrato de entrada
  igual([0.49, 0.5, 0.99, 1, 2.5, 2.51, 5, 5.01].map(p => r({ prima_entrada: p }).prima), ['< 0.50', '0.50–0.99', '0.50–0.99', '1.00–2.50', '1.00–2.50', '2.51–5.00', '2.51–5.00', '> 5.00'],
    'prima: 1.00 y 2.50 dentro de «1.00–2.50»; 2.51 ya no; 5.00 en «2.51–5.00»');
  // rango de la academia (TSLA $100–$250 por contrato) y la parte del día de entrada
  igual([1, 2.5, 2.51, 0.99].map(p => r({ prima_entrada: p }).rango), ['dentro', 'dentro', 'fuera', 'fuera'], 'TSLA: $100 y $250 dentro; $251 y $99 fuera');
  igual([r({ symbol: 'ZZZ' }).rango, r({ symbol: 'ZZZ' }).parte], ['sin tabla', null], 'un símbolo sin fila en la tabla: «sin tabla» (y sin parte)');
  igual(r({ symbol: 'SPXW', prima_entrada: 5 }).rango, 'dentro', 'SPXW usa la fila de SPX ($400–$600)');
  igual([r({ prima_entrada: 1.2, entrada_at: en('07', '14:35') }).parte, r({ prima_entrada: 1.2, entrada_at: en('10', '14:35') }).parte, r({ prima_entrada: 1.75, entrada_at: en('09', '14:35') }).parte],
    ['sí', 'no', 'sí'], 'parte del día de entrada: $120 el lunes (baja) sí, el jueves (alta) no; $175 el miércoles (media) sí');
  // tamaño y duración
  igual([5, 6, 20, 21].map(k => r({ contratos: k }).tamano), ['1–5', '6–20', '6–20', '21+'], 'tamaño por contratos: 1–5, 6–20, 21+');
  igual([2, 2.5, 10, 60, 61].map(m => r({ entrada_at: en('08', '14:00'), salida_at: new Date(Date.parse(en('08', '14:00')) + m * 60000).toISOString() }).duracion),
    ['≤ 2 min', '2–10 min', '2–10 min', '10–60 min', '> 60 min'], 'duración: ≤ 2, 2–10, 10–60, > 60 min');
  igual(r({ vencido: true }).duracion, 'venció', 'los vencidos sin valor, aparte');
  // compras
  const ent0 = en('08', '14:35'), t = (ms) => new Date(Date.parse(ent0) + ms).toISOString();
  const conTramos = (lotes) => viaje({ tramos: lotes.map(([id, precio, ms, k]) => ({ ids: { abre: id, cierra: 'x' }, prima_entrada: precio, entrada_at: t(ms), contratos: k || 1 })) });
  const cmp = (lotes) => P.rasgosViajePatrones(conTramos(lotes), TABLA).compras;
  igual(cmp([['a', 2, 0]]), 'una sola', 'un lote: una sola compra');
  igual(cmp([['a', 2, 0], ['a', 2, 0]]), 'una sola', 'un lote repartido en dos tramos (dos salidas): sigue siendo una compra');
  igual(cmp([['a', 2, 0], ['b', 2.2, 300000]]), 'varias', 'dos compras, la segunda más cara: «varias»');
  igual(cmp([['a', 2, 0], ['b', 1.8, 300000]]), 'promedió a la baja', 'la segunda más barata que la primera: «promedió a la baja»');
  igual(cmp([['a', 2, 0], ['b', 2.4, 60000], ['c', 2.1, 120000]]), 'varias', 'más barata que la anterior pero no que la primera: «varias»');
  igual(cmp([['a', 2, 0], ['b', 2.2, 60000], ['c', 1.9, 120000]]), 'promedió a la baja', 'la tercera bajo la primera: «promedió a la baja»');
  igual(cmp([['a', 2, 0], ['b', 1.99, 0], ['c', 2, 400]]), 'una sola', 'una orden llenada en pedazos en el mismo instante (aunque un pedazo sea un centavo más barato): UNA compra');
  igual(cmp([['a', 2, 0, 1], ['b', 1.9, 0, 1], ['c', 1.96, 300000]]), 'varias', 'el precio de una compra en pedazos es el medio ponderado (1.95): una posterior a 1.96 no es más barata');
  igual(P.comprasViajePatrones(conTramos([['a', 2, 0, 3], ['b', 1.9, 500, 1], ['c', 1.8, 300000, 2]])).map(c => [Math.round(c.precio * 1000) / 1000, c.contratos]), [[1.975, 4], [1.8, 2]],
    'comprasViajePatrones: (3 a 2.00 + 1 a 1.90) = 4 a 1.975, y luego 2 a 1.80');
  igual(P.rasgosViajePatrones(viaje({ tramos: [], compras: 3 }), TABLA).compras, 'varias', 'sin tramos: el número de compras del viaje (sin poder decir si promedió)');
  // desglosePatrones: orden y orientativo
  const muchos = Array.from({ length: 20 }, (_, i) => viaje({ pnl: i % 2 ? 10 : -5, direccion: 'PUT' })).concat([viaje({ pnl: 3 })]);
  const fil = P.desglosePatrones(muchos, v => (v.direccion === 'CALL' ? 'Call' : 'Put'), ['Call', 'Put']);
  igual(fil.map(f => [f.clave, f.n, f.aciertos, f.acierto, f.por_viaje, f.total, f.orientativo]), [['Call', 1, 1, 100, 3, 3, true], ['Put', 20, 10, 50, 2.5, 50, false]],
    'una fila con menos de 20 viajes es «orientativa»; con 20, no; en el orden pedido');
  const R = P.patronesCalcular(muchos, [], null, TABLA);
  igual(R.desgloses.map(d => d.id), ['direccion', 'simbolo', 'dte', 'franja', 'dia', 'prima', 'rango', 'parte', 'tamano', 'compras', 'duracion'], 'los once desgloses de la spec');
  igual(R.desgloses.find(d => d.id === 'duracion').nota, 'La duración depende del resultado: no sirve para decidir al entrar.', 'la duración lleva su nota');
  igual(R.nota_filas, 'Con menos de 20 viajes, orientativo.', 'y la nota de las filas grises');
}

// ════════════════ 6. después de una pérdida ════════════════
{
  const v = (d, e, s, pnl) => viaje({ pnl, entrada_at: en(d, e), salida_at: en(d, s) });
  const vs = [
    v('08', '14:35', '14:40', -100),   // A: primera del día; pierde
    v('08', '14:43', '14:50', 50),     // B: tras la pérdida de A, 3 min después
    v('08', '14:45', '15:00', 20),     // C: con B abierto; el último cerrado (A) perdió → tras una pérdida, 5 min
    v('08', '15:30', '15:35', 5),      // D: el último cerrado es C (+20) → tras una ganancia
    v('09', '14:35', '14:40', 30),     // E: primera
    v('09', '14:38', '14:45', -10),    // F: E aún abierto y nada cerrado → con otra aún abierta
    v('09', '14:50', '15:00', -40),    // G: el último cerrado es F (−10) → tras una pérdida, 5 min
    v('10', '14:35', '14:40', -50),    // H: primera; pierde y para
    v('11', '14:35', '14:40', 10),     // I: primera; día sin pérdidas
    viaje({ pnl: -999, entrada_at: '2026-12-11T00:00:00.000Z', salida_at: '2026-12-11T00:00:00.000Z' }),   // sin hora: fuera
  ];
  const d = P.despuesDePerdidaPatrones(vs);
  igual([d.primera.n, d.primera.aciertos, d.primera.total, d.primera.por_viaje], [4, 2, -110, -27.5], 'primera del día: A, E, H, I');
  igual([d.tras_perdida.n, d.tras_perdida.aciertos, d.tras_perdida.total, d.tras_perdida.por_viaje], [3, 2, 30, 10], 'tras una pérdida: B, C y G');
  igual([d.tras_perdida.espera_mediana, d.tras_perdida.en_5min], [5, 3], 'minutos hasta volver a entrar: 3, 5, 5 → mediana 5; los tres en ≤ 5 min');
  igual([d.tras_ganancia.n, d.tras_ganancia.total, d.otra_abierta.n, d.otra_abierta.total], [1, 5, 1, -10], 'tras una ganancia: D; con otra aún abierta: F');
  igual(d.dias, { paro: { dias: 1, por_dia: -50 }, siguio: { dias: 2, por_dia: -22.5 }, sin_perdidas: { dias: 1, por_dia: 10 } },
    'por días: paró tras la 1.ª pérdida (10-dic, −50), siguió (8 y 9-dic: −25 y −20), sin pérdidas (11-dic, +10)');
  const R = P.patronesCalcular(vs, [], null, TABLA);
  igual(R.despues.tras_perdida.n, 3, 'patronesCalcular lo trae en «despues»');
  igual(R.n, 10, 'el viaje sin hora sí cuenta en la balanza (solo queda fuera de lo que necesita la hora)');
}

// ════════════════ 7. con señal / sin señal / contra la señal ════════════════
{
  const s = (symbol, direccion, creado_at) => ({ id: symbol + direccion + creado_at, symbol, direccion, estrategia_id: 'E5', tipo: 'senal', creado_at });
  const senales = [s('TSLA', 'CALL', en('08', '14:30')), s('SPX', 'CALL', en('08', '14:30')), s('AAPL', 'CALL', en('08', '14:30')), s('AAPL', 'PUT', en('08', '14:40')),
    s('META', null, en('08', '14:30')), s('NVDA', 'call', en('08', '14:30'))];
  const v = (symbol, direccion, at) => viaje({ symbol, direccion, entrada_at: at, pnl: 1 });
  const casos = [
    [v('TSLA', 'CALL', en('08', '14:30')), 'con', 'entra en el mismo instante en que sonó: sigue la señal'],
    [v('TSLA', 'CALL', en('08', '15:30')), 'con', 'a los 60 min justos: todavía sigue'],
    [v('TSLA', 'CALL', en('08', '15:30', '01')), 'sin', 'a los 60 min y 1 s: ya no'],
    [v('TSLA', 'CALL', en('08', '14:29', '59')), 'sin', 'antes de que sonara: sin señal'],
    [v('TSLA', 'PUT', en('08', '14:45')), 'contra', 'la dirección opuesta en la ventana: contra la señal'],
    [v('SPY', 'CALL', en('08', '14:45')), 'sin', 'otro símbolo: sin señal'],
    [v('SPXW', 'CALL', en('08', '14:45')), 'con', 'SPXW sigue una señal de SPX'],
    [v('AAPL', 'CALL', en('08', '14:45')), 'con', 'hay una a favor y otra en contra: cuenta la que sigue'],
    [v('META', 'CALL', en('08', '14:45')), 'sin', 'una señal sin dirección clara no clasifica'],
    [v('NVDA', 'CALL', en('08', '14:45')), 'con', 'la dirección de la señal sin importar mayúsculas'],
  ];
  casos.forEach(([vj, esperado, msg]) => {
    const r = P.senalesPatrones([vj], senales), grupo = ['con', 'sin', 'contra'].find(k => r[k].n === 1);
    igual(grupo, esperado, msg);
  });
  const r = P.senalesPatrones(casos.map(c => c[0]).concat([viaje({ entrada_at: '2026-12-08T00:00:00.000Z', salida_at: '2026-12-08T00:00:00.000Z' }), viaje({ direccion: '' })]), senales);
  igual([r.con.n, r.sin.n, r.contra.n, r.sin_clasificar], [5, 4, 1, 2], 'en grupo: 5 con, 4 sin, 1 contra; sin hora o sin CALL/PUT, sin clasificar');
  igual([r.con.pequeno, r.con.acierto, r.con.por_viaje], [true, 100, 1], 'n < 30: «n pequeño»; n, acierto y $ por viaje');
  const conPayload = P.senalesPatrones([v('TSLA', 'PUT', en('08', '14:45'))], [{ symbol: 'TSLA', creado_at: en('08', '14:30'), payload: { ticket: { direccion: 'PUT' } } }]);
  igual(conPayload.con.n, 1, 'la dirección se lee con direccionSenal (también la del ticket del payload)');
  igual(P.senalesPatrones([v('TSLA', 'CALL', en('08', '14:45'))], null).sin.n, 1, 'sin señales: todo «sin señal»');
}

// ════════════════ 8. «Tu corte» y el simulador ════════════════
{
  // g = (venta − costo)/costo: v1 −50 %, v2 +30 %, v3 −15 %, v4 +10 %, v5 −20 % justo
  const S = [viaje({ costo: 100, pnl: -52, comisiones: 2, vencido: true }), viaje({ costo: 200, pnl: 58, comisiones: 2 }), viaje({ costo: 100, pnl: -16, comisiones: 1 }),
    viaje({ costo: 400, pnl: 36, comisiones: 4 }), viaje({ costo: 100, pnl: -21, comisiones: 1 })];
  igual(S.map(v => Math.round(P.pctBrutoViaje(v) * 100) / 100), [-0.5, 0.3, -0.15, 0.1, -0.2], 'el % bruto: (venta − costo)/costo, sin comisiones');
  const sim = (corte, toma, tamano) => P.patronesSimular(S, { corte, toma, tamano });
  const s0 = sim(null, null);
  igual([s0.real.total, s0.simulado.total, s0.cortados, s0.tomados], [5, 5, 0, 0], 'sin límites: igual que como operaste (+5)');
  const c20 = sim(20, null);
  igual([c20.simulado.total, c20.cortados, c20.por_viaje.map(x => x.sim)], [35, 2, [-22, 58, -16, 36, -21]],
    'corte −20 %: v1 −50 % pasa a −20 % − $2 de comisión = −22; v5 (−20 % justo) también se corta (−21); total +35');
  igual([c20.simulado.acierto, c20.simulado.gan_media, c20.simulado.perd_media], [40, 47, -19.67], 'y su acierto, ganadora y perdedora media');
  const t10 = sim(null, 10);
  igual([t10.simulado.total, t10.tomados, t10.por_viaje[1].sim, t10.por_viaje[3].sim], [-35, 2, 18, 36], 'toma +10 %: v2 +30 % pasa a +10 % − $2 = 18; v4 (+10 % justo) igual; total −35');
  const amb = sim(20, 10);
  igual([amb.simulado.total, amb.cortados, amb.tomados, amb.real.total], [-5, 2, 2, 5], 'los dos (el Plan 10%): −22 + 18 − 16 + 36 − 21 = −5');
  const fijo = sim(null, null, 'fijo');
  igual([fijo.costo_fijo, fijo.simulado.total, fijo.real.total, fijo.por_viaje.map(x => x.sim)], [100, -51, 5, [-52, 29, -16, 9, -21]],
    'tamaño fijo (la mediana del costo, $100): v2 × 0.5 = 29, v4 × 0.25 = 9 (costo, venta y comisiones escalados); «como operaste» no cambia');
  igual(sim(20, null, 'fijo').simulado.total, -21, 'tamaño fijo y corte: −22 + 29 − 16 + 9 − 21');
  assert(P.patronesSimular([], {}).simulado.total === 0 && P.patronesSimular(S, {}).tamano === 'real', 'sin viajes, 0; sin opciones, como operaste');
  igual(s0.aviso, 'Es una estimación: solo se conocen la entrada y la salida. Una ganadora que antes bajó hasta tu corte también se habría cortado, y una perdedora que antes subió hasta tu toma también se habría cerrado en ganancia. Con tus datos, el resultado del corte puede cambiar hasta de signo.',
    'el simulador lleva SIEMPRE la advertencia, con el texto exacto de la spec');
  // «Tu corte»
  const k = P.cortePatrones(S, P10);
  igual([k.stop_pct, k.n, k.suma, k.con_corte, k.diferencia], [20, 2, -73, -43, 30], 'Plan 10% (−20 %): 2 viajes en −20 % o peor sumaron −73; cortando en −20 % habrían sido −43');
  igual(k.vencidos, { n: 1, suma: -52 }, 'y los vencidos sin valor: 1, −52');
  igual(k.diferencia, Math.round((c20.simulado.total - c20.real.total) * 100) / 100, '«Tu corte» cuadra con el simulador con ese mismo corte');
  igual([P.cortePatrones(S, P35), P.cortePatrones(S, null)], [null, null], 'sin plan con corte (Plan 35%) o sin plan: se omite');
  igual([P.limitesPlanPatrones(P10), P.limitesPlanPatrones(P35), P.limitesPlanPatrones(null)], [{ corte: 20, toma: 10 }, { corte: null, toma: 35 }, { corte: null, toma: null }],
    'el botón «Tu plan»: Plan 10% = −20 % / +10 %; Plan 35% = sin corte / +35 %');
  const R = P.patronesCalcular(S, [], P10, TABLA);
  igual([R.corte.n, R.simulador.costo_mediana, R.simulador.plan, R.simulador.cortes, R.simulador.tomas], [2, 100, { corte: 20, toma: 10 }, [null, 20, 30, 40, 50], [null, 10, 20, 35, 50]],
    'patronesCalcular trae «Tu corte» y lo que el simulador necesita (costo mediano, el plan, las opciones)');
  igual(R.tamano.ganadoras, { n: 2, contratos_media: 1, contratos_mediana: 1, costo_media: 300, costo_mediana: 300 }, 'tamaño cuando ganas (v2, v4: costo medio 300)');
  igual(R.tamano.perdedoras.costo_media, 100, 'y cuando pierdes (costo medio 100)');
}

// ════════════════ 9. «Ocultar pérdidas» no toca Patrones ════════════════
{
  const vs = [viaje({ pnl: 50 }), viaje({ pnl: -80, entrada_at: en('09', '14:35') }), viaje({ pnl: 20, entrada_at: en('10', '14:35') })];
  const F = { viajes: vs, cerradas: [] };
  const oculto = P.diarioSinPerdidas(F, []);
  igual(oculto.viajes.length, 2, '(control) lo que el Diario muestra con «Ocultar pérdidas»: sin la perdedora');
  const R = P.patronesCalcular(P.patronesViajesPeriodo(F.viajes, { modo: 'meses', vals: ['2026-12'] }), [], P10, TABLA);
  igual([R.n, R.balanza.perdedoras, R.balanza.total], [3, 1, -10], 'Patrones, con F.viajes del período: ve la perdedora (3 viajes, total −10)');
  igual(P.patronesViajesPeriodo(vs, { modo: 'dias', vals: ['2026-12-09'] }).map(v => v.pnl), [-80], 'el período es el del Diario (por la fecha NY de salida)');
  igual(P.patronesViajesPeriodo(vs, null).length, 3, 'sin selección: todo');
  assert(!/diarioSinPerdidas|ocultar_perdidas|ocultarPerdidas/.test(['patronesCalcular', 'patronesViajesPeriodo', 'patronesSimular'].map(extraer).join('\n')),
    'ninguna función de Patrones filtra por «Ocultar pérdidas»');
  igual(P.PATRONES_NOTA_OCULTAS, 'Patrones cuenta todas tus operaciones, también las que el Diario oculta.', 'la línea fija para cuando está encendido');
}

// ════════════════ 10. neutralidad de los textos y PUREZA ════════════════
{
  const textos = [P.PATRONES_AVISO_SIM, P.PATRONES_NOTA_DURACION, P.PATRONES_NOTA_FILA, P.PATRONES_NOTA_POCOS, P.PATRONES_NOTA_OCULTAS, P.PATRONES_SIN_VIAJES]
    .concat(P.patronesCalcular(B6, [], P10, TABLA).balanza.lectura).join(' ');
  assert(!/recomiend|deberías|te conviene|compra |vende|Investep/i.test(textos), 'los textos describen; no dicen qué comprar o vender, ni nombran a la academia', textos);
  const cuerpos = ['patronesCalcular', 'patronesSimular', 'cortePatrones', 'senalesPatrones', 'despuesDePerdidaPatrones', 'rasgosViajePatrones', 'comprasViajePatrones',
    'intervaloPorDias', 'rachaMaximaEsperada'].map(extraer).join('\n');
  assert(!/document\.|window\.|localStorage|fetch\(|sb\.|\bF\.|Date\.now\(/.test(cuerpos), 'puras: sin DOM, red, base, estado global ni reloj');
  assert(/correr_suites|test_patrones/.test(require('fs').readFileSync(path.join(__dirname, 'correr_suites.sh'), 'utf8')) &&
    /test_patrones\.js/.test(require('fs').readFileSync(path.join(__dirname, 'correr_suites.sh'), 'utf8')), 'esta suite está en correr_suites.sh');
  assert(/\/\/ v75/.test(FUENTE.slice(FUENTE.indexOf('const PATRONES_MIN_N') - 2000, FUENTE.indexOf('const PATRONES_MIN_N'))), 'el bloque nuevo va rotulado «// v75»');
}

// ════════════════ 11. v75 (parte 2): la pantalla ════════════════
// 11a · funciones puras de la pantalla
{
  const H = construir(['selectorCuentas', 'cuentasVistaNormalizar', 'svgCurvaPatrones', 'dineroPat', 'dineroPat0', 'pctPat', 'desdeSenalesPatrones', 'partesNYViaje'],
    { esc: C.esc }, {});
  const sel = H.selectorCuentas('patrones');
  igual((sel.match(/>(Diario|Patrones|Cuentas)<\/button>/g) || []).join(' '), '>Diario</button> >Patrones</button> >Cuentas</button>', 'B1: el selector de Cuentas es «Diario · Patrones · Cuentas», en ese orden');
  assert(/perbtn on"[^>]*MZ\.cuentasVista\('patrones'\)/.test(sel) && (sel.match(/perbtn on/g) || []).length === 1, 'con Patrones a la vista, solo «Patrones» va encendido');
  assert(/perbtn on"[^>]*MZ\.cuentasVista\('diario'\)/.test(H.selectorCuentas('diario')) && /perbtn on"[^>]*MZ\.cuentasVista\('cuentas'\)/.test(H.selectorCuentas('cuentas')), 'y el Diario y Cuentas siguen igual');
  igual(['diario', 'patrones', 'cuentas', null, '', 'PATRONES', 'otra'].map(H.cuentasVistaNormalizar), ['diario', 'patrones', 'cuentas', 'diario', 'diario', 'diario', 'diario'],
    'cuentasVistaNormalizar: tres vistas; lo demás es el Diario');
  igual([H.dineroPat(1234.5), H.dineroPat(-0.5), H.dineroPat(0), H.dineroPat(null), H.dineroPat0(-8342.6), H.pctPat(60.12), H.pctPat(null)],
    ['+$1,234.50', '-$0.50', '$0.00', '—', '-$8,343', '60.1 %', '—'], 'formatos: dinero con signo y miles (sin centavos en los totales de las tablas), porcentaje con un decimal');
  igual([H.desdeSenalesPatrones([viaje({ entrada_at: en('09', '14:35') }), viaje({ entrada_at: en('08', '04:30') })]), H.desdeSenalesPatrones([]), H.desdeSenalesPatrones(null)],
    ['2026-12-06', null, null], 'B2: las señales se piden desde el día NY de la primera ENTRADA menos uno (08-dic 04:30Z = 07-dic 23:30 ET → desde el 06)');
  // la curva de B6: acumulado 100, 300, 0, 50, 50, −50 → pico en el índice 1, fondo en el 5
  const c = P.patronesCalcular(B6, [], null, TABLA).curva;
  igual([c.pico_i, c.fondo_i], [1, 5], 'la curva marca el índice del pico (1) y del fondo (5) de la máxima caída');
  const svg = H.svgCurvaPatrones(c);
  const rojo = /<polyline points="([^"]+)" style="fill:none;stroke:var\(--rojo\)/.exec(svg);
  igual(rojo ? rojo[1].split(' ').length : 0, 5, 'el tramo rojo va del pico al fondo (puntos 2 a 6 contando el $0 del inicio: 5 vértices)');
  assert(/stroke:var\(--oro\)/.test(svg) && /stroke-dasharray/.test(svg) && !/#[0-9a-f]{3,6}\b/i.test(svg), 'la curva en --oro, el cero punteado; ningún color fuera de las variables de la app');
  const sinCaida = P.patronesCalcular([viaje({ pnl: 5 }), viaje({ pnl: 7, entrada_at: en('09', '14:35') })], [], null, TABLA).curva;
  igual([sinCaida.pico_i, sinCaida.fondo_i, /--rojo/.test(H.svgCurvaPatrones(sinCaida))], [null, null, false], 'sin caída, sin tramo rojo');
  const pierde = P.patronesCalcular([viaje({ pnl: -5 }), viaje({ pnl: -5, entrada_at: en('09', '14:35') })], [], null, TABLA).curva;
  igual([pierde.pico_i, pierde.fondo_i], [-1, 1], 'si nunca estuvo arriba, el pico es el inicio (−1 → el $0) y el fondo el último');
  igual(H.svgCurvaPatrones({ puntos: [] }), '', 'sin puntos, sin dibujo');
  // pureza de lo que pinta
  const pinta = ['dineroPat', 'dineroPat0', 'pctPat', 'plPat', 'casillaPat', 'avisoSimPatrones', 'cabeceraPatrones', 'tablaGruposPatrones', 'svgCurvaPatrones', 'bloqueBalanzaPatrones',
    'bloqueCeroPatrones', 'bloqueCurvaPatrones', 'bloqueColaPatrones', 'bloqueCortePatrones', 'bloqueDespuesPatrones', 'bloqueTamanoPatrones', 'bloqueSenalPatrones',
    'bloqueDesglosesPatrones', 'bloqueSimPatrones', 'htmlVistaPatrones', 'desdeSenalesPatrones', 'cuentasVistaNormalizar'].map(extraer).join('\n');
  assert(!/document\.|window\.|localStorage|fetch\(|sb\.|_patr\b|_diario\b|Date\.now\(|location\./.test(pinta), 'B4: la pantalla son funciones PURAS (sin DOM, red, base, estado ni reloj)');
  assert(!/#[0-9a-fA-F]{3,6}\b|rgba?\(/.test(pinta), 'B4: ningún color nuevo: solo las variables de la app');
  assert(/\/\/ v75/.test(FUENTE.slice(FUENTE.indexOf('function dineroPat(') - 1500, FUENTE.indexOf('function dineroPat('))) && /\/\/ v75/.test(FUENTE.slice(FUENTE.indexOf('async function vistaPatrones') - 2500, FUENTE.indexOf('async function vistaPatrones'))),
    'la pantalla y la vista van rotuladas «// v75»');
  // B1: ningún sitio que mira _cuentasVista manda 'patrones' a la rama de Cuentas
  const usos = FUENTE.split('\n').filter(l => /_cuentasVista/.test(l) && !/^\s*\/\//.test(l));
  const malos = usos.filter(l => /_cuentasVista === 'diario'\s*\)?\s*\S*\s*vistaDiario\([^)]*\);?\s*else vistaCuentas\(\)/.test(l) && !/patrones/.test(l));
  igual(malos, [], 'B1: ningún «si es el Diario… si no, Cuentas» sin pasar antes por Patrones');
  assert(/diarioAncho\(_cuentasVista !== 'cuentas'\)/.test(extraer('vistaCuentas')) && !/diarioAncho\(_cuentasVista === 'diario'\)/.test(FUENTE), 'B1: Patrones lleva el ancho del Diario (diarioAncho de todo lo que no es Cuentas)');
}

// 11b · el módulo ENTERO con un Supabase de juguete y un libro de fills inventado
{
  const vm = require('vm');
  let fid = 0;
  const fill = (dia, hm, lado, contratos, precio, o) => Object.assign({ id: ++fid, user_id: 'u', broker: 'moomoo', clave_ext: 'm' + fid, symbol: 'TSLA', direccion: 'CALL', strike: 400,
    expiracion: '2026-12-11', lado, contratos, precio, comision: 0, ejecutado_at: en(dia, hm), fecha_ny: '2026-12-' + dia, origen: 'worker' }, o || {});
  const FILLS = [fill('08', '14:35', 'compra', 1, 1), fill('08', '14:45', 'venta', 1, 1.5),               // +50
    fill('09', '14:35', 'compra', 2, 1), fill('09', '14:50', 'venta', 2, 0.6),                            // −80
    fill('10', '14:35', 'compra', 1, 2, { strike: 405 }), fill('10', '14:40', 'venta', 1, 2.2, { strike: 405 }),   // +20
    fill('10', '15:30', 'compra', 1, 1, { strike: 410 }), fill('10', '15:40', 'venta', 1, 0.9, { strike: 410 })];  // −10
  // 2.300 señales (de MERCADO, comunes): las que importan, al principio; el resto, relleno para forzar 3 páginas de 1000
  const SEN = [{ id: 1, symbol: 'TSLA', estrategia_id: 'E1', direccion: 'CALL', fecha_ny: '2026-12-08', creado_at: en('08', '14:30') }];
  for (let i = 2; i <= 2300; i++) SEN.push({ id: i, symbol: 'SPY', estrategia_id: 'E2', direccion: 'PUT', fecha_ny: '2026-12-1' + (i % 3), creado_at: en('1' + (i % 3), '18:00') });
  const PLAN = [{ user_id: 'u', plan: 'PLAN_10', ocultar_perdidas: true }];
  const lecturas = [];
  const enrutar = (tabla, cadena) => {
    lecturas.push({ tabla, cadena });
    const arg = (m) => { const x = cadena.find(c => c[0] === m); return x ? x[1] : null; };
    if (tabla === 'fills') { const r = arg('range') || [0, 999]; return { data: FILLS.slice(r[0], r[1] + 1), error: null }; }
    if (tabla === 'plan_usuario') return { data: PLAN[0], error: null };
    if (tabla === 'senales') {
      const gte = arg('gte'), gt = arg('gt'), r = arg('range') || [0, 999];
      const d = SEN.filter(x => (!gte || x[gte[0]] >= gte[1]) && (!gt || x[gt[0]] > gt[1])).sort((a, b) => a.id - b.id);
      return { data: d.slice(r[0], r[1] + 1), error: null };
    }
    return { data: [], error: null };
  };
  const sbJ = C.sbFalso(enrutar);
  const nodos = {};
  const almacen = { mz_cuentas_vista: 'patrones', mz_diario_periodo: JSON.stringify({ modo: 'todo' }) };
  const canal = { on() { return canal; }, subscribe() { return canal; } };
  const win = { MESA2: { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'k', PROXY_URL: 'https://proxy' },
    supabase: { createClient: () => ({ from: sbJ.from, channel: () => canal, auth: { onAuthStateChange() {}, getSession: () => Promise.resolve({ data: { session: null } }) } }) },
    localStorage: { getItem: (k) => (k in almacen ? almacen[k] : null), setItem: (k, v) => { almacen[k] = String(v); }, removeItem: (k) => { delete almacen[k]; } },
    addEventListener() {}, location: { hash: '#/cuentas', reload() {} }, Intl, Date, Math, JSON, Promise,
    setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, console, fetch: () => Promise.reject(new Error('sin red')),
    navigator: { serviceWorker: { register: () => Promise.resolve(), addEventListener() {} }, userAgent: 'prueba' },
    document: { querySelector: (s) => (s === '.modal' ? null : (nodos[s] = nodos[s] || C.nodo())), querySelectorAll: () => [], createElement: () => C.nodo(),
      addEventListener() {}, body: C.nodo(), currentScript: { src: './app/main.js?v=75' }, visibilityState: 'visible' } };
  win.window = win;
  vm.createContext(win);
  let cargo = true;
  try { vm.runInContext(FUENTE, win, { filename: 'main.js' }); } catch (e) { cargo = false; C.falla('app/main.js entero se evalúa', String(e && e.message)); }
  const ev = (t) => vm.runInContext(t, win);
  const vista = () => (nodos['#vista'] || {}).innerHTML || '';
  const pasar = () => new Promise(r => setTimeout(r, 15));
  const correr = async () => {
    igual(ev('_cuentasVista'), 'patrones', 'B1: al arrancar, la subvista guardada (mz_cuentas_vista = patrones) es la que se abre');
    igual(['patronesSim', 'patronesTuPlan', 'patronesCola', 'cuentasVista'].filter(k => typeof win.MZ[k] !== 'function'), [], 'las puertas de Patrones cuelgan de window.MZ');
    await pasar();   // el arranque (getSession sin sesión) ya pasó: ahora sí, una sesión de juguete
    ev("sesionActiva = { user: { id: 'u', email: 'prueba@ejemplo.com' } }");
    // --- el enrutado, con las vistas de juguete ---
    ev(`window.__v = []; window.__real = { vistaDiario, vistaPatrones, vistaCuentasSaldos, vistaCuentas, ruta, diarioAncho };
      vistaDiario = (f) => { window.__v.push('diario:' + !!f); return Promise.resolve(); };
      vistaPatrones = (f) => { window.__v.push('patrones:' + !!f); return Promise.resolve(); };
      vistaCuentasSaldos = () => { window.__v.push('saldos'); return Promise.resolve(); };
      ruta = () => { window.__v.push('ruta'); return Promise.resolve(); };
      diarioAncho = (on) => { window.__v.push('ancho:' + !!on); };`);
    const tras = (t) => { ev('window.__v = []'); ev(t); return ev('window.__v.slice()'); };
    igual(tras("MZ.cuentasVista('patrones')"), ['ancho:true', 'patrones:true'], 'MZ.cuentasVista(\'patrones\'): el ancho del Diario y vistaPatrones(true); ni el Diario ni los saldos');
    igual(almacen.mz_cuentas_vista, 'patrones', 'y queda guardada en mz_cuentas_vista');
    igual(tras("MZ.cuentasVista('diario')"), ['ancho:true', 'diario:true'], 'al Diario, como siempre');
    tras("MZ.cuentasVista('cuentas')");
    igual([ev('_cuentasVista'), almacen.mz_cuentas_vista], ['cuentas', 'cuentas'], 'a Cuentas, como siempre');
    tras("MZ.cuentasVista('lo-que-sea')");
    igual(almacen.mz_cuentas_vista, 'diario', 'un valor raro es el Diario');
    ev("_cuentasVista = 'patrones'");
    igual(tras('vistaCuentas()'), ['ancho:true', 'patrones:false'], 'vistaCuentas con Patrones (la ruta, el timer de 60 s) → vistaPatrones, nunca vistaCuentasSaldos');
    igual(ev('vistaLibroAbierta()'), 'patrones', 'el libro vivo sabe que Patrones está a la vista (vistaLibroAbierta)');
    igual(tras('repintarVistaLibro()').length + (await pasar(), ev('window.__v.slice()')).join(','), '0patrones:false', 'y un fill nuevo repinta Patrones (repintarVistaLibro), no el Diario');
    igual(tras('rutaSalvoDiario()'), [], 'un mark de posiciones no redibuja Patrones (rutaSalvoDiario), como en el Diario');
    ev("_cuentasVista = 'cuentas'"); igual(tras('rutaSalvoDiario()'), ['ruta'], '(control) en Cuentas sí');
    ev("_cuentasVista = 'patrones'");
    igual(tras("MZ.diarioPeriodo('mes', '2026-12')"), ['patrones:true'], 'el selector de período, con Patrones a la vista, repinta Patrones');
    igual(tras("MZ.diarioPeriodoRapido('sem', '2026-12-07')"), ['patrones:true'], 'los chips rápidos también');
    nodos['#dDesde'] = C.nodo({ value: '2026-12-01' }); nodos['#dHasta'] = C.nodo({ value: '2026-12-31' });
    igual(tras('MZ.diarioRango()'), ['patrones:true'], 'y el rango a medida');
    igual(JSON.parse(almacen.mz_diario_periodo), { modo: 'rango', desde: '2026-12-01', hasta: '2026-12-31' }, '(el rango queda guardado: es el MISMO período del Diario)');
    delete nodos['#dDesde']; delete nodos['#dHasta'];
    ev("_cuentasVista = 'diario'"); igual(tras("MZ.diarioPeriodo('mes', '2026-11')"), ['diario:true'], '(control) con el Diario, el Diario');
    assert(/else if \(_cuentasVista === 'patrones'\) vistaPatrones\(true\)/.test(extraer('ocultarPerdidasCambiar')), '«Ocultar pérdidas» repinta Patrones (su línea fija) si está a la vista');
    ev("vistaDiario = window.__real.vistaDiario; vistaPatrones = window.__real.vistaPatrones; vistaCuentasSaldos = window.__real.vistaCuentasSaldos; ruta = window.__real.ruta; diarioAncho = window.__real.diarioAncho; _cuentasVista = 'patrones'");
    almacen.mz_diario_periodo = JSON.stringify({ modo: 'todo' });
    // --- la vista de verdad sobre el libro de juguete ---
    lecturas.length = 0;
    await ev('vistaPatrones(true)');
    const h = vista();
    igual([...new Set(lecturas.map(l => l.tabla))].sort(), ['fills', 'plan_usuario', 'senales'], 'B2: lee el libro de fills, el plan y las señales (nada de órdenes ni brókers)');
    const sl = lecturas.filter(l => l.tabla === 'senales');
    const sel = sl[0] && sl[0].cadena.find(c => c[0] === 'select');
    igual(sel && sel[1][0], 'id,symbol,estrategia_id,direccion,fecha_ny,creado_at', 'B2: las señales, solo las columnas que hacen falta');
    igual(sl.map(l => { const g = l.cadena.find(c => c[0] === 'gte'), t = l.cadena.find(c => c[0] === 'gt'); return [g && g[1].join('>='), t ? t[1][1] : null]; }),
      [['fecha_ny>=2026-12-07', null], ['fecha_ny>=2026-12-07', 1000], ['fecha_ny>=2026-12-07', 2000]], 'B2: paginadas POR CLAVE (id > el último) desde el día antes de la primera entrada: 3 páginas para 2.300');
    assert(/Patrones cuenta todas tus operaciones, también las que el Diario oculta\./.test(h) && /id="patrOc"/.test(h), 'con «Ocultar pérdidas» encendido sale la línea fija');
    assert(/>Patrones<\/button>/.test(h) && /perbtn on"[^>]*MZ\.cuentasVista\('patrones'\)/.test(h), 'arriba, el selector con Patrones encendido');
    assert(h.indexOf('id="selCuentas"') < h.indexOf('id="patrOc"') && h.indexOf('id="patrOc"') < h.indexOf('Período'), 'el orden de arriba: selector, la línea fija, el período');
    igual((h.match(/data-b="[a-z]+"/g) || []).map(x => x.slice(8, -1)), ['pocos', 'balanza', 'cero', 'curva', 'cola', 'corte', 'despues', 'tamano', 'senal', 'desgloses', 'simulador'],
      'B4: el aviso de pocos arriba y los bloques en el orden de la spec');
    assert(/Con menos de 30 operaciones los números son orientativos\./.test(h), 'con 4 viajes, el aviso de pocos');
    const bal = (/data-b="balanza"[\s\S]*?<\/section>/.exec(h) || [''])[0];
    assert(/2 de 4 en verde/.test(bal) && /2 perdedoras/.test(bal) && /-\$20\.00/.test(bal), 'Patrones cuenta TODO aunque el Diario oculte: 4 viajes, 2 perdedoras, total −$20');
    const sen = (/data-b="senal"[\s\S]*?<\/section>/.exec(h) || [''])[0];
    assert(/Siguiendo una señal[\s\S]*?<td>1<\/td>/.test(sen), 'la señal de las 9:30 cuenta para el viaje de las 9:35 del 08-dic');
    assert(/Tu corte/.test(h) && /Plan 10%/.test(h), '«Tu corte» con el Plan 10% del usuario');
    const sim = () => (/id="patrSim"[\s\S]*?<\/section>/.exec(vista()) || [''])[0];
    assert(sim().includes(P.PATRONES_AVISO_SIM.replace(/"/g, '&quot;')) && /Tu plan \(−20 % \/ \+10 %\)/.test(sim()), 'el simulador trae su advertencia y el botón «Tu plan»');
    assert(/chip2 on"[^>]*MZ\.patronesSim\('corte', null\)/.test(sim()) && /chip2 on"[^>]*MZ\.patronesSim\('toma', null\)/.test(sim()) && /chip2 on"[^>]*MZ\.patronesSim\('tamano', 'real'\)/.test(sim()),
      'el simulador empieza sin límites y con el tamaño como operaste');
    // --- los toques del simulador y de la cola: sin red ---
    lecturas.length = 0;
    ev("MZ.patronesSim('corte', 20)");
    assert(/chip2 on"[^>]*MZ\.patronesSim\('corte', 20\)/.test(sim()) && sim().includes(P.PATRONES_AVISO_SIM.replace(/"/g, '&quot;')), 'un toque de corte lo enciende y la advertencia sigue a la vista');
    ev("MZ.patronesSim('corte', 33); MZ.patronesSim('toma', 'x')");
    igual([ev('_patr.sim.corte'), ev('_patr.sim.toma')], [20, null], 'valores fuera de la lista no entran');
    ev('MZ.patronesTuPlan()');
    igual([ev('_patr.sim.corte'), ev('_patr.sim.toma')], [20, 10], '«Tu plan» pone −20 % / +10 % (Plan 10%)');
    assert(/chip2 on"[^>]*MZ\.patronesTuPlan\(\)/.test(sim()), 'y el botón «Tu plan» queda encendido');
    const real = /COMO OPERASTE<\/div><div class="vl"[^>]*>([^<]+)/.exec(sim()), con = /CON ESTOS LÍMITES<\/div><div class="vl"[^>]*>([^<]+)/.exec(sim());
    const sR = ev('JSON.stringify(patronesSimular(_patr.u.viajes, { corte: 20, toma: 10, tamano: "real" }))');
    const S = JSON.parse(sR);
    igual([real && real[1], con && con[1]], [ev(`dineroPat(${S.real.total})`), ev(`dineroPat(${S.simulado.total})`)], '«Como operaste» frente a «Con estos límites», con los números del simulador');
    ev("MZ.patronesSim('tamano', 'fijo')");
    assert(/chip2 on"[^>]*MZ\.patronesSim\('tamano', 'fijo'\)/.test(sim()) && /mismo costo/.test(sim()), 'el tamaño «mismo costo» (la mediana)');
    ev('MZ.patronesCola()');
    assert(/Ocultar la lista/.test(vista()) && /venció|TSLA CALL/.test((/data-b="cola"[\s\S]*?<\/section>/.exec(vista()) || [''])[0]), 'la lista de la cola se abre con un toque');
    ev('MZ.patronesCola()');
    assert(!/Ocultar la lista/.test(vista()), 'y se cierra');
    igual(lecturas.length, 0, 'el simulador y la cola repintan de lo ya calculado: ni una lectura a la base');
    // --- período sin viajes, «Ocultar pérdidas» apagado ---
    almacen.mz_diario_periodo = JSON.stringify({ modo: 'meses', vals: ['2026-10'] });
    PLAN[0] = { user_id: 'u', plan: 'PLAN_35', ocultar_perdidas: false };
    ev('_plan.ts = 0');
    await ev('vistaPatrones(true)');
    const v2 = vista();
    assert(/data-b="vacio"/.test(v2) && /Sin operaciones cerradas en este período\./.test(v2) && !/data-b="balanza"/.test(v2), 'sin viajes en el período: «Sin operaciones cerradas en este período.»');
    assert(!/patrOc|Patrones cuenta todas/.test(v2), 'con «Ocultar pérdidas» apagado no hay línea fija');
    assert(/Período/.test(v2) && /Todo el historial/.test(v2), 'y el selector de período sigue a la vista para salir de ahí');
    almacen.mz_diario_periodo = JSON.stringify({ modo: 'todo' });
    await ev('vistaPatrones(true)');
    const v3 = vista();
    assert(!/data-b="corte"/.test(v3) && /Tu plan \(sin corte \/ \+35 %\)/.test(v3), 'con el Plan 35% (sin corte) no sale «Tu corte»; «Tu plan» = sin corte / +35 %');
    assert(!/recomiend|deberías|te conviene|Investep/i.test(h + v2 + v3), 'la pantalla no recomienda ni nombra a la academia');
    // --- fuera de la vista no pinta ---
    nodos['#vista'].innerHTML = 'OTRA';
    win.location.hash = '#/informe';
    await ev('vistaPatrones(true)');
    ev("MZ.patronesSim('corte', 30)");
    igual(vista(), 'OTRA', 'si Andrés ya se fue de Patrones, ni la lectura ni el simulador pintan encima de otra pestaña');
  };
  module.exports.__espera = cargo ? correr().catch(e => C.falla('la pantalla de Patrones corre sin reventar', String(e && e.stack || e))) : Promise.resolve();
}

module.exports.__espera.then(() => resumen());
