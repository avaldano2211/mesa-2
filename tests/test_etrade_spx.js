#!/usr/bin/env node
/* Pruebas de la v80 (spec82) · E*TRADE con SPX/SPXW (§1-8: la síntesis 3.1-3.8 y O5; §9-14: rev 3 — C1, O3, C5, C6, O2, C2/C7).
   Fixtures que imitan lo comprobado en vivo el 14-dic (hechos 1-4):
   - quote/SPXW → 200 con Messages «invalid symbol»; optionexpiredate y optionchains con symbol=SPXW → 400 «The symbol entered is invalid».
   - optionchains symbol=SPX: diaria 12-15 = 14 pares TODOS SPXW (Call.symbol 'SPX', optionRootSymbol 'SPXW', osiKey 'SPXW--…');
     tercer viernes 12-18 = 7 strikes × {SPX AM, SPXW PM} con Call.symbol 'SPX' en ambos.
   - quote de opción «raíz:y:m:d:CALL:k»: 'SPXW:…' OK, 'SPX:…:12:15' invalid (200 + Messages), 'SPX:…:12:18' = AM (82.1), 'SPXW:…:12:18' = PM (87.8).
   Uso: node test_etrade_spx.js ../app/main.js */
'use strict';
const path = require('path');
const C = require(path.join(__dirname, 'casa_pruebas.js'))(process.argv[2], 'test_etrade_spx.js');
const { assert, igual, construir, extraer, esc, nodo, BROKER_NOMBRE, respirar } = C;
const FX = require(path.join(__dirname, 'datos', 'fx_etrade_spx.js'));
const tiene = (n) => { try { extraer(n); return true; } catch (_) { return false; } };
const NUEVAS = ['subyacenteEtrade', 'raizContratoEtrade'].filter(tiene);
const BASE = ['normSimboloSenal', 'simboloAccionBroker', 'desOsi', 'subyacenteSchwab', 'raizContratoSchwab'].concat(NUEVAS);
const RANGOS = { SPX: { lo: 400, hi: 600, exp: '2026-12-15', fuente: 'tabla' } };
// v80 (jueces): el bid del corte de una ficha «SPX» diaria cae al SPXW (fechaMensualAmPosible); casarCarteraLibro cruza SPX ⇄ SPXW
const V80J = ['fechaMensualAmPosible', 'claveCarteraOtraRaiz'].filter(tiene);

(async () => {
  // ════════ 1. puras ════════
  if (NUEVAS.length === 2) {
    const P = construir(NUEVAS.concat(['normSimboloSenal', 'simboloAccionBroker', 'desOsi']), {}, { consts: ['INDICES_VIVO'] });
    igual(['SPXW', 'spxw', ' SPX ', 'TSLA', 'NOW', ''].map(P.subyacenteEtrade), ['SPX', 'SPX', 'SPX', 'TSLA', 'NOW', ''], 'subyacenteEtrade: SPX y SPXW → «SPX» (sin «$»); el resto igual');
    igual([P.raizContratoEtrade({ symbol: 'SPX', optionRootSymbol: 'spxw', osiKey: 'SPX---261218C06985000' }), P.raizContratoEtrade({ symbol: 'SPX', osiKey: 'SPXW--261215C06990000' }),
      P.raizContratoEtrade({ symbol: 'SPX' }), P.raizContratoEtrade(null)], ['SPXW', 'SPXW', '', ''], 'raizContratoEtrade: optionRootSymbol manda; si no, la raíz del osiKey; NUNCA o.symbol (dice SPX en una SPXW)');
  } else C.falla('subyacenteEtrade / raizContratoEtrade no existen', 'falta el arreglo spec82');

  // ════════ 2. parsearCadena(resp, raiz) ════════
  const PC = construir(['parsearCadena'].concat(BASE), {}, { consts: ['num2', 'INDICES_VIVO'] });
  const resumen = (c) => [c.filas.length, new Set(c.filas.map(f => f.strike)).size, (c.filas.find(f => f.strike === 6985) || {}).call ? c.filas.find(f => f.strike === 6985).call.bid : null, c.otraRaiz];
  for (const orden of ['AM', 'PM']) {
    igual(resumen(PC.parsearCadena(FX.cadena('2026-12-18', orden), 'SPX')), [7, 7, 82.1, ['SPXW']], `12-18 (${orden} primero) con «SPX»: 7 strikes, cada uno UNA vez, del SPX AM (82.10); otraRaiz SPXW`);
    igual(resumen(PC.parsearCadena(FX.cadena('2026-12-18', orden), 'SPXW')), [7, 7, 87.8, ['SPX']], `12-18 (${orden} primero) con «SPXW»: los del SPXW PM (87.80)`);
  }
  igual(resumen(PC.parsearCadena(FX.cadena('2026-12-15'), 'SPXW')).slice(0, 2), [14, 14], 'diaria 12-15 con «SPXW»: los 14 strikes (Call.symbol dice SPX y da igual)');
  igual(resumen(PC.parsearCadena(FX.cadena('2026-12-15'), 'SPX')), [0, 0, null, ['SPXW']], 'diaria 12-15 con «SPX»: vacía, otraRaiz SPXW (no se pintan contratos SPXW como «SPX»)');
  igual(resumen(PC.parsearCadena(FX.cadena('2026-12-18', 'PM', 'sinRoot'), 'SPX')), [7, 7, 82.1, ['SPXW']], 'sin optionRootSymbol la raíz sale del osiKey');
  igual(resumen(PC.parsearCadena(FX.cadena('2026-12-18', 'PM', 'nada'), 'SPX')), [0, 0, null, []], 'sin raíz legible (ni optionRootSymbol ni osiKey): el índice no muestra nada (gemelo de Schwab)');
  igual(PC.parsearCadena(FX.cadena('2026-12-18', 'PM')).filas.length, 14, 'sin raíz pedida: como antes (cada par una fila)');
  {
    const r = FX.cadena('2026-12-15'); r.data.OptionChainResponse.OptionPair.push(FX.par('SPXPM', '2026-12-15', 9000, 1, 1), FX.par('SPXW1', '2026-12-15', 9005, 1, 1), FX.par('SPXW', '2026-12-15', 6990, 99, 99));
    const c = PC.parsearCadena(r, 'SPX');
    igual(c.otraRaiz, ['SPXW'], 'otraRaiz: solo raíces de letras del mismo subyacente (SPXPM y SPXW1 no)');
    const c2 = PC.parsearCadena(r, 'SPXW'), f = c2.filas.filter(x => x.strike === 6990);
    igual([f.length, f[0] && f[0].call.bid], [1, 24], 'cinturón: un strike repetido de la misma raíz sale UNA vez (el primero)');
  }
  {
    const t = { status: 200, data: { OptionChainResponse: { OptionPair: [{ Call: { symbol: 'TSLA', optionRootSymbol: 'TSLA1', strikePrice: 400, bid: 1, ask: 2 }, Put: null }, { Call: { symbol: 'TSLA', optionRootSymbol: 'TSLA', strikePrice: 400, bid: 3, ask: 4 }, Put: null }] } } };
    igual(PC.parsearCadena(t, 'TSLA').filas.map(f => f.call.bid), [1, 3], 'control: otro ticker no se filtra por raíz ni se deduplica (como antes)');
  }

  // ════════ 3. cargarCadena por E*TRADE ════════
  const V80_CAD = ['strikesCercanos'].filter(tiene);   // v80 (spec82 O2): cargarCadena la llama con el índice
  const armar = (sym, exp, opc, ordExtra) => {
    const reg = [], nodos = { '#oCadena': nodo(), '#oExp': nodo({ value: exp }), '#modalOrden': nodo(), '#oSym': nodo({ value: sym }) };
    const form = () => ({ symbol: nodos['#oSym'].value, tipo: 'CALL', accion: 'compra', strike: '6985', expiracion: nodos['#oExp'].value });
    const M = construir(['cargarCadena', 'parsearCotizacion', 'parsearVencimientos', 'parsearCadena', 'etError', 'errorCadena401', 'textoErrorCadena',
      'swMensajeError', 'parsearCotizacionSchwab', 'parsearVencimientosSchwab', 'parsearCadenaSchwab', 'rangoDeCtx', 'filaTablaRango'].concat(BASE, V80_CAD), {
      $: (s) => nodos[s] || null, leerFormOrden: form, swCreds: () => null, etCreds: () => ({ token: 't', token_secret: 's' }), swVencido: () => false, etDiaVencido: () => false,
      BROKER_NOMBRE, esc, hoyNY: () => '2026-12-14', pintarCadena: () => {}, pintarAvisosOrden: () => {}, setInterval: () => 1,
      etRead: FX.etReadFalso(reg, opc), swRead: () => Promise.reject(new Error('no Schwab')),
    }, { consts: ['CADENA_STRIKES', 'num2', 'INDICES_VIVO', 'RANGOS_TABLA'], prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
    const o = Object.assign({ pre: {}, broker: 'etrade', ctx: { rangos: RANGOS }, orden: null, cadena: null, cadenaSym: null, cadenaExp: null, cadenaClave: '', cadenaTs: 0, cadenaTimer: null, cadenaErr: null, cadenaCargando: false, cadenaGen: 0, cotiz: null, cotizTs: 0, vencs: [] }, ordExtra || {});
    M.__setOrd(o);
    return { M, o, reg, nodos };
  };
  const pedidos = (reg) => reg.map(r => (/quote\/([^.]+)\.json/.exec(r.path) || [])[1] || r.query.symbol);
  {
    const { M, o, reg, nodos } = armar('SPXW', '2026-12-15');
    await M.cargarCadena(false);
    igual(pedidos(reg), ['SPX', 'SPX', 'SPX'], '«SPXW» por E*TRADE: cotización, vencimientos y cadena se piden con «SPX» (antes «SPXW»: inválido, la cadena nunca cargaba)');
    igual([o.cadenaClave, o.cadenaErr, o.cadena && o.cadena.filas.length, nodos['#oExp'].value], ['SPXW|2026-12-15', null, 14, '2026-12-15'], 'la cadena carga, rotulada con el símbolo del formulario (SPXW)');
    igual(reg[2] && reg[2].query.strikePriceNear, 6990.12, 'strikePriceNear = el último del índice');
  }
  for (const orden of ['AM', 'PM']) {
    const a = armar('SPX', '2026-12-18', { orden }); await a.M.cargarCadena(false);
    const b = armar('SPXW', '2026-12-18', { orden }); await b.M.cargarCadena(false);
    igual([a.o.cadena.filas.find(f => f.strike === 6985).call.bid, b.o.cadena.filas.find(f => f.strike === 6985).call.bid, a.o.cadena.filas.length], [82.1, 87.8, 7],
      `tercer viernes (${orden} primero): «SPX» ve el AM (82.10) y «SPXW» el PM (87.80), un strike una vez`);
  }
  for (const [sym, fecha, txt] of [['SPXW', '2026-12-11', 'vencida'], ['SPX', '2026-12-11', 'vencida'], ['SPXW', '2026-12-19', 'sábado'], ['SPXW', '2027-01-04', 'fuera de la lista']]) {
    const { M, reg, nodos } = armar(sym, fecha); await M.cargarCadena(false);
    const q = reg[2] && reg[2].query;
    igual([nodos['#oExp'].value, q && `${q.expiryYear}-${String(q.expiryMonth).padStart(2, '0')}-${String(q.expiryDay).padStart(2, '0')}`], [fecha, fecha],
      `«${sym}» por E*TRADE con fecha ${txt}: se respeta (nunca salta a otra diaria con el strike y el límite de la vieja)`);
  }
  {
    const { M, nodos, reg } = armar('SPXW', ''); await M.cargarCadena(false);
    igual([nodos['#oExp'].value, reg[2] && reg[2].query.expiryDay], ['2026-12-15', 15], 'sin fecha: la del rango del worker (12-15) en la lista entera');
    const x = armar('SPXW', '', null, { ctx: null }); await x.M.cargarCadena(false);
    igual(x.nodos['#oExp'].value, '2026-12-14', 'sin fecha ni contexto: la primera desde hoy');
  }
  {
    const { M, o, nodos } = armar('SPX', '2026-12-11', { vencida: 'otra' }); await M.cargarCadena(false);
    igual([nodos['#oExp'].value, o.cadena && o.cadena.filas.length, o.cadenaExp], ['2026-12-11', 0, '2026-12-11'], 'cinturón SelectedED: si E*TRADE devuelve la cadena de OTRO vencimiento, no se pinta con el rótulo de la pedida');
    const s = armar('SPXW', '2026-12-11', { vencida: 'otra' }); await s.M.cargarCadena(false);
    igual(s.o.cadena && s.o.cadena.filas.length, 0, 'igual con «SPXW»');
  }
  {
    // control: TSLA con fecha vencida sigue pasando a la primera desde hoy y sin cinturón de SelectedED (fuera de alcance)
    const reg = [], nodos = { '#oCadena': nodo(), '#oExp': nodo({ value: '2026-12-11' }), '#modalOrden': nodo() };
    const M = construir(['cargarCadena', 'parsearCotizacion', 'parsearVencimientos', 'parsearCadena', 'etError', 'errorCadena401', 'textoErrorCadena',
      'swMensajeError', 'parsearCotizacionSchwab', 'parsearVencimientosSchwab', 'parsearCadenaSchwab', 'rangoDeCtx', 'filaTablaRango'].concat(BASE), {
      $: (s) => nodos[s] || null, leerFormOrden: () => ({ symbol: 'TSLA', tipo: 'CALL', accion: 'compra', strike: '400', expiracion: nodos['#oExp'].value }), swCreds: () => null, etCreds: () => ({ token: 't' }),
      swVencido: () => false, etDiaVencido: () => false, BROKER_NOMBRE, esc, hoyNY: () => '2026-12-14', pintarCadena: () => {}, pintarAvisosOrden: () => {}, setInterval: () => 1,
      etRead: (cr, p, q) => { reg.push({ p, q }); return Promise.resolve(/quote/.test(p) ? { status: 200, data: { QuoteResponse: { QuoteData: [{ All: { lastTrade: 400 }, quoteStatus: 'REALTIME' }] } } }
        : /expiredate/.test(p) ? { status: 200, data: { OptionExpireDateResponse: { ExpirationDate: [{ year: 2026, month: 12, day: 18, expiryType: 'WEEKLY' }] } } }
        : { status: 200, data: { OptionChainResponse: { OptionPair: [{ Call: { symbol: 'TSLA', strikePrice: 400, bid: 1, ask: 2 } }], SelectedED: { year: 2026, month: 12, day: 19 } } } }); },
      swRead: () => Promise.reject(new Error('x')) }, { consts: ['CADENA_STRIKES', 'num2', 'INDICES_VIVO', 'RANGOS_TABLA'], prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
    const o = { pre: {}, broker: 'etrade', ctx: null, cadena: null, cadenaSym: null, cadenaClave: '', cadenaGen: 0, vencs: [] }; M.__setOrd(o);
    await M.cargarCadena(false);
    igual([reg.map(r => (/quote\/([^.]+)\.json/.exec(r.p) || [])[1] || r.q.symbol), nodos['#oExp'].value, o.cadena && o.cadena.filas.length], [['TSLA', 'TSLA', 'TSLA'], '2026-12-18', 1], 'control: TSLA se pide «TSLA», su fecha vencida pasa a la primera desde hoy y sin cinturón de SelectedED (como antes)');
  }

  // ════════ 4. pintarCadena por E*TRADE ════════
  const pint = (sym, broker, extra) => {
    const nodos = { '#oCadena': nodo(), '#oSym': nodo({ value: sym }) };
    const M = construir(['spreadAlto', 'pintarCadena', 'enRangoCadena', 'spreadPct', 'rangoDeCtx', 'filaTablaRango', 'rangoValido', 'normSimboloSenal'], {
      $: (s) => nodos[s] || null, leerFormOrden: () => ({ symbol: sym, tipo: 'CALL', accion: 'compra', strike: '6985', expiracion: '2026-12-18' }), esc, BROKER_NOMBRE, horaNY: () => '10:31' },
    { consts: ['SPREAD_MAX_PCT', 'RANGOS_TABLA'], prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
    M.__setOrd(Object.assign({ broker, ctx: { rangos: RANGOS }, orden: null, cadenaClave: sym + '|2026-12-18', cadenaSym: sym, cadenaExp: '2026-12-18', cadenaTs: 0, cadenaErr: null, vencs: [{ ymd: '2026-12-18', tipo: 'MONTHLY' }],
      cotiz: { last: 6990, estado: 'REALTIME' }, cadena: { estado: 'REALTIME', filas: [{ strike: 6985, call: { bid: 82.1, ask: 82.9 }, put: null }], otraRaiz: ['SPXW'] } }, extra || {}));
    M.pintarCadena(); return nodos['#oCadena'].innerHTML;
  };
  const vacia = { cadenaExp: '2026-12-15', cadena: { estado: 'REALTIME', filas: [], otraRaiz: ['SPXW'] } };
  assert(/En E\*TRADE el vencimiento 2026-12-15 es de «SPXW», no de «SPX» \(otro contrato\)\. <a href="#" onclick="MZ\.cadenaRaiz\('SPXW'\);return false">Cambiar el símbolo a SPXW<\/a>/.test(pint('SPX', 'etrade', vacia)),
    'E*TRADE + «SPX» en una diaria: «En E*TRADE el vencimiento … es de «SPXW»» y el enlace', pint('SPX', 'etrade', vacia));
  assert(/Para cambiar el símbolo a SPXW, edita la orden\./.test(pint('SPX', 'etrade', Object.assign({ orden: { x: 1 } }, vacia))) && !/cadenaRaiz/.test(pint('SPX', 'etrade', Object.assign({ orden: { x: 1 } }, vacia))), 'con la orden revisada, sin enlace');
  assert(/En Charles Schwab el vencimiento 2026-12-15 es de «SPXW»/.test(pint('SPX', 'schwab', vacia)), 'control: Schwab sigue nombrando a Charles Schwab');
  const AM = /En E\*TRADE el 2026-12-18 tiene dos contratos: esta cadena y esta orden son «SPX», el MENSUAL AM/;
  const hAm = pint('SPX', 'etrade');
  assert(AM.test(hAm) && /MZ\.cadenaRaiz\('SPXW'\)/.test(hAm) && /MZ\.cadenaElegir\('CALL',6985,82\.9,82\.1\)/.test(hAm), 'tercer viernes con «SPX» por E*TRADE: la tabla del AM y el aviso «MENSUAL AM» con el enlace a SPXW', hAm);
  assert(!/cadenaRaiz/.test(pint('SPX', 'etrade', { orden: { x: 1 } })) && AM.test(pint('SPX', 'etrade', { orden: { x: 1 } })), 'con la orden revisada el aviso sigue, sin enlace');
  assert(!AM.test(pint('SPXW', 'etrade', { cadena: { estado: 'REALTIME', filas: [{ strike: 6985, call: { bid: 87.8, ask: 88.6 } }], otraRaiz: ['SPX'] } })) && !AM.test(pint('SPX', 'schwab'))
    && !AM.test(pint('SPX', 'etrade', { cadena: { estado: 'REALTIME', filas: [{ strike: 6985, call: { bid: 1, ask: 2 } }], otraRaiz: [] } })), 'sin aviso AM con SPXW, con Schwab o sin SPXW en la cadena');
  assert(/E\*TRADE no devolvió strikes de SPXW para ese vencimiento/.test(pint('SPXW', 'etrade', { cadena: { estado: 'REALTIME', filas: [], otraRaiz: [] } })), 'cadena vacía sin otra raíz: «E*TRADE no devolvió strikes de SPXW…»');

  // ════════ 5. cadenaRaiz con E*TRADE ════════
  {
    const armarR = (broker, ordExtra) => {
      const ev = []; const oSym = nodo({ value: 'SPX', disabled: false, dispatchEvent: (e) => { ev.push(e.type); return true; } });
      const R = construir(['cadenaRaiz', 'normSimboloSenal'], { $: (s) => s === '#oSym' ? oSym : null, leerFormOrden: () => ({ symbol: String(oSym.value).toUpperCase(), expiracion: '2026-12-15' }), toast: () => {},
        pintarCadena: () => {}, Event: class { constructor(t) { this.type = t; } } }, { prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
      R.__setOrd(Object.assign({ broker, orden: null, cadenaClave: 'SPX|2026-12-15', cadenaExp: '2026-12-15', cadena: { filas: [], otraRaiz: ['SPXW'] } }, ordExtra || {}));
      R.cadenaRaiz('SPXW'); return [oSym.value, ev.join(',')];
    };
    igual(armarR('etrade'), ['SPXW', 'input,change'], 'cadenaRaiz por E*TRADE: el símbolo pasa a SPXW con input y change');
    igual([armarR('etrade', { orden: { x: 1 } }), armarR('moomoo'), armarR('etrade', { cadena: { filas: [], otraRaiz: [] } })], [['SPX', ''], ['SPX', ''], ['SPX', '']], 'cinturón: no con la orden revisada, ni otro bróker, ni sin otraRaiz');
  }

  // ════════ 6. bidDeContrato (Cortar) por E*TRADE: el contrato exacto ════════
  if (tiene('parsearCotizacionesEtrade')) {
    const reg = [];
    const B = construir(['bidDeContrato', 'bidDeCadena', 'parsearCadena', 'parsearCadenaSchwab', 'etError', 'swMensajeError', 'simboloOpcionEtrade', 'claveContrato', 'parsearCotizacionesEtrade', 'markDeCotizacion'].concat(BASE, V80J),
      { etCreds: () => ({ token: 't' }), etRead: FX.etReadFalso(reg, { orden: 'PM' }), swRead: () => Promise.reject(new Error('x')), conTope: (p) => p }, { consts: ['num2', 'INDICES_VIVO'] });
    // v80 (jueces): «SPX» en una diaria (no existe: «invalid symbol») ES la SPXW de esa fecha → su bid (24), como en v79 (antes de los jueces: null)
    const casos = [['SPXW', '2026-12-15', 6990, 24], ['SPXW', '2026-12-18', 6985, 87.8], ['SPX', '2026-12-18', 6985, 82.1], ['SPX', '2026-12-15', 6990, 24]];
    const out = [];
    for (const [s, e, k] of casos) { reg.length = 0; out.push([await B.bidDeContrato({ broker: 'etrade', symbol: s, expiracion: e, strike: k, direccion: 'CALL' }), reg.map(r => r.path + '|' + r.query.detailFlag).join()]); }
    // v80 (spec82 C6): { bid, estado } (el fixture contesta CLOSING, como un sábado)
    igual(out.map(x => x[0] && x[0].bid), casos.map(c => c[3]), 'bid del corte: SPXW diaria 24 · SPXW 12-18 PM 87.80 · SPX 12-18 AM 82.10 · una ficha «SPX» en una diaria: el de la SPXW (24; el «SPX» no existe)');
    igual(out.map(x => x[0] && x[0].estado), ['CLOSING', 'CLOSING', 'CLOSING', 'CLOSING'], '…con el estado de la cotización de E*TRADE (quoteStatus)');
    igual([out[2][1], out[3][1]], ['/v1/market/quote/SPX:2026:12:18:CALL:6985.json|OPTIONS', '/v1/market/quote/SPX:2026:12:15:CALL:6990.json|OPTIONS,/v1/market/quote/SPXW:2026:12:15:CALL:6990.json|OPTIONS'],
      'el tercer viernes el «SPX» existe (el AM) y no se mira el SPXW; en la diaria, primero «SPX» (inválido) y después «SPXW»');
    igual(out[0][1], '/v1/market/quote/SPXW:2026:12:15:CALL:6990.json|OPTIONS', 'se cotiza el contrato exacto con su raíz en el primer campo (detailFlag OPTIONS)');
    const B0 = construir(['bidDeContrato', 'bidDeCadena', 'parsearCadena', 'parsearCadenaSchwab', 'etError', 'swMensajeError', 'simboloOpcionEtrade', 'claveContrato', 'parsearCotizacionesEtrade', 'markDeCotizacion'].concat(BASE, V80J),
      { etCreds: () => ({ token: 't' }), etRead: () => Promise.resolve({ status: 200, data: { QuoteResponse: { QuoteData: [{ Option: { bid: 0, ask: 0.05, osiKey: 'SPXW--261215C06990000' }, quoteStatus: 'REALTIME' }] } } }), swRead: () => Promise.reject(new Error('x')), conTope: (p) => p }, { consts: ['num2', 'INDICES_VIVO'] });
    igual(await B0.bidDeContrato({ broker: 'etrade', symbol: 'SPXW', expiracion: '2026-12-15', strike: 6990, direccion: 'CALL' }), null, 'bid 0: null (como bidDeCadena)');
  } else C.falla('parsearCotizacionesEtrade no existe', '');

  // ════════ 7. pintarPreviewOrden: el contrato que E*TRADE dice haber previsualizado ════════
  {
    const pv = (P) => { const box = nodo(); const M = construir(['pintarPreviewOrden'], { $: (s) => s === '#oPrev' ? box : null, esc, setInterval: () => 1, clearInterval: () => {}, expirarPreviewHuerfana: () => {} },
      { prefijo: 'let _ord = { caduca: Date.now() + 60000 };' }); M.pintarPreviewOrden(P); return box.innerHTML; };
    const conDesc = pv({ estimatedTotalAmount: 2460, Order: [{ Instrument: [{ symbolDescription: "SPXW Dec 15 '26 $6990 Call", Product: { symbol: 'SPX' } }] }] });
    assert(/Contrato \(según E\*TRADE\)<\/span><b class="mono">SPXW Dec 15 &#39;26 \$6990 Call<\/b>|Contrato \(según E\*TRADE\)<\/span><b class="mono">SPXW Dec 15 '26 \$6990 Call<\/b>/.test(conDesc), 'la vista previa enseña el contrato que E*TRADE entendió (symbolDescription)', conDesc);
    assert(!/Contrato \(según/.test(pv({ estimatedTotalAmount: 1, Order: [{ Instrument: [{ Product: { symbol: 'SPX', callPut: 'CALL', strikePrice: 6990 } }] }] })), 'solo con Product.symbol NO se compone nada (en E*TRADE dice SPX en una SPXW)');
    assert(!/<script/.test(pv({ estimatedTotalAmount: 1, Order: [{ Instrument: [{ symbolDescription: '<script>x</script>' }] }] })), 'el texto de E*TRADE va escapado');
    assert(!/Contrato \(según/.test(pv({ _local: true, estimatedTotalAmount: 1, Order: [{ messages: { Message: [{ description: 'Schwab' }] } }] })), 'control: la revisión local de Schwab no cambia');
  }

  // ════════ 8. v80 (spec82 O5): la señal del índice abre el formulario como «SPXW», en E*TRADE y en Schwab ════════
  {
    const O = construir(['olBoton', 'botonOrden', 'preOrdenDeSenal', 'normSimboloSenal'], { brokersOperables: () => ['etrade', 'schwab'], esc, BROKER_NOMBRE });
    const preDe = (html) => { const m = /MZ\.abrirOrden\((\{.*\})\)'>/.exec(html); return m ? JSON.parse(m[1].replace(/&#39;/g, "'")) : null; };
    const sen = (symbol, tk) => ({ id: 7, symbol, direccion: 'CALL', creado_at: '2026-12-15T14:40:00Z', payload: { ticket: Object.assign({ strike: 6990, exp: '2026-12-15', ask: 5.1 }, tk || {}) } });
    for (const b of ['etrade', 'schwab']) {
      const p = preDe(O.olBoton(b, sen('SPX')));
      igual(p && [p.symbol, p.broker, p.strike, p.expiracion, p.limitPrice, p.senal_id, p.direccion], ['SPXW', b, 6990, '2026-12-15', '5.10', 7, 'CALL'],
        `señal «SPX» → «Operar en ${BROKER_NOMBRE[b]}» abre el formulario con «SPXW» (la diaria PM): mismo strike, fecha, límite y señal`);
      const t = preDe(O.olBoton(b, sen('TSLA', { strike: 400, exp: '2026-12-18', ask: 2 })));
      igual(t && [t.symbol, t.broker, t.strike], ['TSLA', b, 400], `control: la señal de TSLA sigue abriendo «TSLA» en ${BROKER_NOMBRE[b]}`);
    }
    igual(['SPX', 'spx', 'SPXW', 'TSLA', 'QQQ', 'NVDA'].map(s => O.preOrdenDeSenal({ id: 1, symbol: s, direccion: 'PUT' }).symbol), ['SPXW', 'SPXW', 'SPXW', 'TSLA', 'QQQ', 'NVDA'],
      'preOrdenDeSenal: el índice (SPX o SPXW, en cualquier caja) → «SPXW»; los demás tickers tal cual');
    // la línea de moomoo de la «Orden lista» no pasa por preOrdenDeSenal y no cambia
    const L = construir(['contratoOrdenTxt', 'direccionSenal', 'fechaDiaMes'], {}, { consts: ['MESES_ES_C'] });
    assert(/^SPX 15-dic 6990 CALL$/.test(L.contratoOrdenTxt(sen('SPX'))), 'la «Orden lista» de moomoo sigue diciendo el contrato de la señal tal cual («SPX 15-dic 6990 CALL»)', L.contratoOrdenTxt(sen('SPX')));
    // el formulario de una SPXW sigue con el rango, el catálogo y la compañía de hoy de SPX (v76)
    const R = construir(['rangoDeCtx', 'filaTablaRango', 'simboloEnLista', 'mismoSimbolo', 'normSimboloSenal', 'rangoValido'], {}, { consts: ['RANGOS_TABLA'] });
    igual([R.rangoDeCtx(RANGOS, 'SPXW') && R.rangoDeCtx(RANGOS, 'SPXW').lo, R.simboloEnLista('SPXW', ['AAPL', 'SPX']), R.mismoSimbolo('SPXW', 'SPX'), R.simboloEnLista('TSLA', ['AAPL', 'SPX'])], [400, true, true, false],
      'con «SPXW» el formulario toma el rango de SPX, la ve en el catálogo y como compañía de hoy (v76); control: TSLA no está en ese catálogo');
  }

  // ════════ 9. v80 (spec82 C1): una ENTRADA en «SPX» sobre el mensual AM pide «Entiendo, rompo la regla» (E*TRADE y Schwab) ════════
  if (tiene('mensualAmDeOrden')) {
    const MA = construir(['mensualAmDeOrden']);
    const f = (x) => Object.assign({ symbol: 'SPX', tipo: 'CALL', accion: 'compra', expiracion: '2026-12-18' }, x || {});
    const vencsEt = [{ ymd: '2026-12-15', tipo: 'WEEKLY' }, { ymd: '2026-12-18', tipo: 'MONTHLY' }];
    const et = (x) => Object.assign({ broker: 'etrade', vencsSub: 'SPX', vencs: vencsEt, cadena: null, cadenaClave: '' }, x || {});
    igual([MA.mensualAmDeOrden(f(), et()), MA.mensualAmDeOrden(f({ expiracion: '2026-12-15' }), et()), MA.mensualAmDeOrden(f({ symbol: 'SPXW' }), et()),
      MA.mensualAmDeOrden(f({ accion: 'venta' }), et()), MA.mensualAmDeOrden(f({ tipo: 'EQ' }), et()), MA.mensualAmDeOrden(f({ expiracion: '' }), et())],
    [true, false, false, false, false, false], 'E*TRADE: «SPX» compra en el 12-18 MONTHLY → mensual AM; la diaria 12-15, SPXW, una venta, acciones o sin fecha → no');
    igual([MA.mensualAmDeOrden(f(), et({ vencsSub: 'TSLA' })), MA.mensualAmDeOrden(f(), et({ vencs: [] })), MA.mensualAmDeOrden(f(), {}), MA.mensualAmDeOrden(f(), et({ broker: 'moomoo' }))],
      [false, false, false, false], 'sin la lista del índice (la de otro símbolo o vacía) ni cadena, u otro bróker: NO se bloquea con suposiciones');
    const filasAm = { filas: [{ strike: 6985, call: { bid: 82.1, ask: 82.9 }, put: null }], otraRaiz: ['SPXW'] };
    igual([MA.mensualAmDeOrden(f(), et({ vencs: [], cadenaClave: 'SPX|2026-12-18', cadena: filasAm })),
      MA.mensualAmDeOrden(f(), et({ vencs: [], cadenaClave: 'SPX|2026-12-18', cadena: Object.assign({}, filasAm, { otraRaiz: [] }) })),
      MA.mensualAmDeOrden(f(), et({ vencs: [], cadenaClave: 'SPX|2026-12-18', cadena: { filas: [], otraRaiz: ['SPXW'] } })),
      MA.mensualAmDeOrden(f(), et({ vencs: [], cadenaClave: 'SPXW|2026-12-18', cadena: filasAm })), MA.mensualAmDeOrden(f(), et({ vencs: [], cadenaClave: 'SPX|2026-12-15', cadena: filasAm }))],
    [true, true, false, false, false], 'E*TRADE sin lista: la cadena de «SPX» de ESA fecha con contratos (solo quedan los de la raíz SPX) lo prueba; vacía, de otro símbolo o de otra fecha, no');
    const sw = (x) => Object.assign({ broker: 'schwab', cadenaSym: 'SPX', vencsOtraRaiz: 2, vencs: [{ ymd: '2026-12-18', tipo: 'S' }], cadena: null, cadenaClave: '' }, x || {});
    igual([MA.mensualAmDeOrden(f(), sw()), MA.mensualAmDeOrden(f({ expiracion: '2026-12-15' }), sw()), MA.mensualAmDeOrden(f(), sw({ vencsOtraRaiz: 0 })), MA.mensualAmDeOrden(f(), sw({ cadenaSym: 'SPXW' })),
      MA.mensualAmDeOrden(f(), sw({ vencsOtraRaiz: 0, cadenaClave: 'SPX|2026-12-18', cadena: filasAm })), MA.mensualAmDeOrden(f({ accion: 'venta' }), sw()), MA.mensualAmDeOrden(f({ symbol: 'SPXW' }), sw())],
    [true, false, false, false, true, false, false], 'Schwab: «SPX» con la fecha en la lista filtrada de la raíz SPX → mensual AM; sin optionRoots (nada filtrado) o con la lista de SPXW, solo si la cadena de «SPX» trae contratos; venta o SPXW no');

    // avisosOrden: el aviso y el override
    const A = construir(['spreadAlto', 'avisosOrden', 'semaforoRango', 'requiereOverride', 'normSimboloSenal', 'rangoValido', 'componerRango', 'simboloEnLista', 'mismoSimbolo'],
      { usd: C.usd, TICKERS: ['AAPL', 'TSLA', 'SPX'] }, { consts: ['PLANES', 'OPS_SEMANA', 'TAMANO_PCT', 'SPREAD_MAX_PCT'] });
    const P35 = A.PLANES.PLAN_35;
    const fo = (x) => Object.assign({ symbol: 'SPX', tipo: 'CALL', accion: 'compra', strike: '6985', expiracion: '2026-12-18', cantidad: '1', priceType: 'LIMIT', limitPrice: '5.00' }, x || {});
    const avAm = A.avisosOrden(fo(), { plan: P35, mensualAm: true });
    igual(avAm, ['«SPX» 2026-12-18 es el contrato MENSUAL AM: se negocia hasta el cierre del día hábil anterior y liquida con la apertura de ese día. Las señales y las diarias son «SPXW» (PM): escribe SPXW en el símbolo'],
      'avisosOrden: entrada «SPX» en el mensual AM → el aviso de doctrina (contrato MENSUAL AM, deja de negociarse el día hábil anterior, liquida con la apertura; las señales y diarias son SPXW)');
    igual(A.requiereOverride(avAm), true, '…y pide «Entiendo, rompo la regla»');
    igual([A.avisosOrden(fo({ symbol: 'SPXW' }), { plan: P35, mensualAm: true }), A.avisosOrden(fo({ accion: 'venta' }), { plan: P35, mensualAm: true, posicionId: 5 }),
      A.avisosOrden(fo(), { plan: P35, mensualAm: false }), A.avisosOrden(fo({ tipo: 'EQ' }), { plan: P35, mensualAm: true })], [[], [], [], []],
    'sin aviso: SPXW (aunque llegue mensualAm), una venta (GTC, Cortar, Vender), sin mensualAm, o acciones');

    // de punta a punta: pintarAvisosOrden + ordenPreview reales, E*TRADE y Schwab
    const PV = construir(['parsearVencimientos', 'parsearVencimientosSchwab', 'normSimboloSenal'], {}, { consts: ['INDICES_VIVO'] });
    const armarPrev = (E) => {
      E = Object.assign({ sym: 'SPX', broker: 'etrade', acc: 'compra', exp: '2026-12-18', override: false, ord: {}, pre: { proposito: 'entrada' } }, E || {});
      const reg = { posts: [], inserts: [], schwab: [] };
      const campos = { oSym: E.sym, oTipo: 'CALL', oAcc: E.acc, oStrike: '6985', oExp: E.exp, oQty: '1', oTerm: 'DAY', oPt: 'LIMIT', oPrecio: '5.00' };
      const nodos = { '#oAvisos': nodo(), '#oContra': nodo(), '#oErr': nodo(), '#oBtnPrev': nodo({ tagName: 'BUTTON' }), '#oOverride': { checked: E.override }, '#oGtcAuto': { checked: false } };
      Object.keys(campos).forEach(k => { nodos['#' + k] = nodo({ value: campos[k] }); });
      const sb = C.sbFalso((tabla, cadena) => {
        if (cadena[0][0] === 'insert') { reg.inserts.push(cadena[0][1][0]); return { data: { id: 500 + reg.inserts.length }, error: null }; }
        return { data: [], error: null };
      });
      const M = construir(['spreadAlto', 'ordenPreview', 'pintarAvisosOrden', 'avisosOrden', 'mensualAmDeOrden', 'leerFormOrden', 'validarOrden', 'requiereOverride', 'propositoDe', 'construirOrden', 'clientOrderIdNuevo',
        'semaforoRango', 'mensajeError', 'etError', 'filaOrdenDe', 'recortarJson', 'textoBotonPreview', 'rangoDeCtx', 'filaTablaRango', 'simboloEnLista', 'mismoSimbolo', 'normSimboloSenal', 'rangoValido', 'componerRango'],
      { $: (q) => nodos[q] || null, esc, usd: C.usd, BROKER_NOMBRE, TICKERS: ['AAPL', 'TSLA', 'SPX'], pintarContraOrden: () => {}, spreadDeForm: () => null, fueraVentanaNY: () => false,
        ordenPreviewSchwab: async (fm, av) => { reg.schwab.push({ symbol: fm.symbol, av }); }, etCreds: () => ({ token: 't', token_secret: 's' }), etDiaVencido: () => false,
        sesionActiva: { user: { id: 'u1' } }, pintarArmadoOrden: () => {}, planActivo: () => ({ id: 'PLAN_35' }), etCuentaKey: async () => 'KEY',
        etPost: async (cr, p, body) => { reg.posts.push([p, body]); return { status: 200, data: { PreviewOrderResponse: { PreviewIds: [{ previewId: 88 }] } } }; },
        texto401Ordenes: (m) => m, sb, pintarPreviewOrden: () => {}, bloquearFormOrden: () => {} },
      { consts: ['PREVIEW_SEG', 'PRICE_TYPES', 'PLANES', 'OPS_SEMANA', 'TAMANO_PCT', 'SPREAD_MAX_PCT', 'RANGOS_TABLA'], prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
      const o = Object.assign({ pre: E.pre, broker: E.broker, avisos: [], orden: null, previewIds: null,
        ctx: { rangos: RANGOS, opsSemana: 0, opsHoy: 0, saldo: 0, saldoBroker: null, antes1030: false, plan: M.PLANES.PLAN_35, focoHoy: null, expHoyTras1030: null } }, E.ord);
      M.__setOrd(o);
      return { M, reg, nodos, o };
    };
    const FRENO = 'Hay avisos de doctrina: marca «Entiendo, rompo la regla» para seguir, o corrige la orden.';
    const ordEt = { cadenaSym: 'SPX', vencsSub: 'SPX', vencs: PV.parsearVencimientos(FX.vencsSPX) };
    {
      const X = armarPrev({ ord: ordEt });
      await X.M.ordenPreview();
      igual([X.nodos['#oErr'].textContent, X.reg.posts.length, X.reg.inserts.length], [FRENO, 0, 0], 'E*TRADE: «SPX» 12-18 (MONTHLY en su lista) sin marcar el override → se frena antes de la vista previa (nada a E*TRADE ni a la bitácora)');
      assert(/contrato MENSUAL AM/.test(X.nodos['#oAvisos'].innerHTML) && /Entiendo, rompo la regla/.test(X.nodos['#oAvisos'].innerHTML), 'y la caja de avisos de doctrina lo dice, con su casilla', X.nodos['#oAvisos'].innerHTML);
      const Y = armarPrev({ ord: ordEt, override: true });
      await Y.M.ordenPreview();
      igual([Y.nodos['#oErr'].textContent, Y.reg.posts.length, (Y.reg.inserts[0] || {}).overrides && Y.reg.inserts[0].overrides.some(t => /MENSUAL AM/.test(t))], ['', 1, true], 'con «Entiendo, rompo la regla» marcado sigue a la vista previa y queda anotado en ordenes.overrides');
      const Z = armarPrev({ sym: 'SPXW', ord: ordEt });
      await Z.M.ordenPreview();
      igual([Z.nodos['#oErr'].textContent, Z.reg.posts.length, (Z.reg.inserts[0] || {}).overrides], ['', 1, []], '«SPXW» 12-18 (la PM): sin aviso, la vista previa sale sin override');
      const V = armarPrev({ acc: 'venta', ord: ordEt, pre: { proposito: 'salida_corte', posicion_id: 5, broker: 'etrade' } });
      await V.M.ordenPreview();
      igual([V.nodos['#oErr'].textContent, V.reg.posts.length, V.o.avisos], ['', 1, []], 'la VENTA de una «SPX» 12-18 (salida: GTC, Cortar, Vender) no pide override');
      const T = armarPrev({ sym: 'TSLA', ord: { cadenaSym: 'TSLA', vencsSub: 'TSLA', vencs: [{ ymd: '2026-12-18', tipo: 'MONTHLY' }] } });
      await T.M.ordenPreview();
      igual([T.nodos['#oErr'].textContent, T.reg.posts.length, T.o.avisos], ['', 1, []], 'control: TSLA en su mensual sale como siempre');
      const S0 = armarPrev({ ord: { cadenaSym: null, vencsSub: null, vencs: [] } });
      await S0.M.ordenPreview();
      igual([S0.nodos['#oErr'].textContent, S0.reg.posts.length], ['', 1], 'sin la lista ni la cadena todavía (recién escrito): no se bloquea (sin suposiciones; ver §14 de spec82)');
    }
    {
      const vs = PV.parsearVencimientosSchwab(FX.swVencsSPX, 'SPX'), todos = PV.parsearVencimientosSchwab(FX.swVencsSPX);
      const ordSw = { cadenaSym: 'SPX', vencs: vs, vencsTodos: todos, vencsOtraRaiz: todos.length - vs.length };
      const X = armarPrev({ broker: 'schwab', ord: ordSw });
      await X.M.ordenPreview();
      igual([X.nodos['#oErr'].textContent, X.reg.schwab.length], [FRENO, 0], 'Schwab: «SPX» 12-18 (en la lista de la raíz SPX) sin override → se frena (el OSI con «SPX» es siempre el AM)');
      const Y = armarPrev({ broker: 'schwab', ord: ordSw, override: true });
      await Y.M.ordenPreview();
      igual([Y.reg.schwab.length, Y.reg.schwab[0] && Y.reg.schwab[0].av.some(t => /MENSUAL AM/.test(t))], [1, true], 'marcado: sigue a la revisión de Schwab con el aviso en sus overrides');
      const vsW = PV.parsearVencimientosSchwab(FX.swVencsSPX, 'SPXW');
      const Z = armarPrev({ broker: 'schwab', sym: 'SPXW', ord: { cadenaSym: 'SPXW', vencs: vsW, vencsTodos: todos, vencsOtraRaiz: todos.length - vsW.length } });
      await Z.M.ordenPreview();
      igual([Z.nodos['#oErr'].textContent, Z.reg.schwab.map(x => [x.symbol, x.av])], ['', [['SPXW', []]]], '«SPXW» 12-18 por Schwab: sin aviso');
      const V = armarPrev({ broker: 'schwab', acc: 'venta', ord: ordSw, pre: { proposito: 'salida_gtc', posicion_id: 5, broker: 'schwab' } });
      await V.M.ordenPreview();
      igual([V.nodos['#oErr'].textContent, V.reg.schwab.length, V.o.avisos], ['', 1, []], 'la venta por Schwab tampoco');
    }
    // por la cadena REAL de E*TRADE: cargarCadena deja la lista del índice etiquetada (vencsSub «SPX»), que vale para SPX y SPXW
    {
      const a = armar('SPX', '2026-12-18'); await a.M.cargarCadena(false);
      const b = armar('SPXW', '2026-12-18'); await b.M.cargarCadena(false);
      const c = armar('SPX', '2026-12-15'); await c.M.cargarCadena(false);
      igual([a.o.vencsSub, MA.mensualAmDeOrden(f(), a.o), MA.mensualAmDeOrden(f({ symbol: 'SPXW' }), b.o), MA.mensualAmDeOrden(f({ expiracion: '2026-12-15' }), c.o)], ['SPX', true, false, false],
        'tras cargarCadena por E*TRADE: «SPX» 12-18 → mensual AM; «SPXW» 12-18 y «SPX» 12-15 → no');
      b.o.cadenaSym = null;   // el formulario pasa de SPXW a SPX (el «change» de #oSym anula cadenaSym; la cadena sigue siendo la de SPXW)
      igual(MA.mensualAmDeOrden(f(), b.o), true, 'de SPXW a «SPX» en el 12-18: el aviso sale YA, sin esperar la recarga (la lista de E*TRADE es la del índice)');
    }
  } else C.falla('mensualAmDeOrden no existe', 'falta C1 (spec82)');

  // ════════ 10. v80 (spec82 C4/O3): la cartera de E*TRADE rotula el índice con la raíz del CONTRATO ════════
  if (tiene('simboloPosEtrade')) {
    const NP = construir(['normalizarPosEtrade', 'simboloPosEtrade', 'claveCartera', 'claveContrato', 'normSimboloSenal', 'desOsi'], {}, { consts: ['INDICES_VIVO'] });
    const pos = (sym, extra, prod) => Object.assign({ positionId: 1, quantity: 1, pricePaid: 5, marketValue: 600, totalGain: 100,
      Product: Object.assign({ symbol: sym, securityType: 'OPTN', callPut: 'CALL', expiryYear: 2026, expiryMonth: 12, expiryDay: 15, strikePrice: 6990 }, prod || {}), Quick: { lastTrade: 6 } }, extra || {});
    const cart = (...ps) => NP.normalizarPosEtrade({ PortfolioResponse: { AccountPortfolio: [{ totalPages: 1, Position: ps }] } }).items.map(i => [i.symbol, i.clave]);
    const W15 = ['SPXW', 'etrade|SPXW|CALL|6990|2026-12-15'], S15 = ['SPX', 'etrade|SPX|CALL|6990|2026-12-15'];
    igual(cart(pos('SPX', { osiKey: 'SPXW--261215C06990000' })), [W15], 'Product.symbol «SPX» con osiKey SPXW (la diaria): la posición es «SPXW» (y su clave)');
    igual(cart(pos('SPX', { symbolDescription: "SPXW Dec 15 '26 $6990 Call" })), [W15], 'sin osiKey: la raíz de la primera palabra de symbolDescription');
    igual(cart(pos('SPXW', { osiKey: 'SPXW--261215C06990000', symbolDescription: "SPXW Dec 15 '26 $6990 Call" })), [W15], 'si E*TRADE ya dice SPXW, nada cambia');
    igual(cart(pos('SPX', { osiKey: 'SPX---261218C06985000' }, { expiryDay: 18, strikePrice: 6985 })), [['SPX', 'etrade|SPX|CALL|6985|2026-12-18']], 'una SPX AM de verdad (osiKey SPX) sigue «SPX»');
    igual(cart(pos('SPX', { osiKey: 'SPXW--261216C06990000', symbolDescription: "SPXW Dec 15 '26 $6990 Call" })), [S15], 'un osiKey de OTRO contrato (otra fecha) no se usa, ni la descripción: queda Product.symbol');
    igual(cart(pos('SPX', { osiKey: 'SPXW--261215C06990000', symbolDescription: "SPX Dec 15 '26 $6990 Call" })), [W15], 'el osiKey manda sobre symbolDescription');
    igual([cart(pos('SPX')), cart(pos('SPX', { symbolDescription: "SPXPM Dec 15 '26 $6990 Call" })), cart(pos('SPX', { osiKey: 'SPXW--261215P06990000' }))], [[S15], [S15], [S15]],
      'sin osiKey ni descripción, con una raíz que no es del índice (SPXPM) o con el osiKey de la PUT: Product.symbol (como antes)');
    igual(cart(pos('TSLA', { osiKey: 'TSLX--261218C00400000', symbolDescription: "TSLX Dec 18 '26 $400 Call" }, { expiryDay: 18, strikePrice: 400 })), [['TSLA', 'etrade|TSLA|CALL|400|2026-12-18']],
      'control: TSLA se queda con Product.symbol (diga lo que diga el osiKey)');
  } else C.falla('simboloPosEtrade no existe', 'falta O3 (spec82 C4)');

  // ════════ 11. v80 (spec82 C5): el cinturón de la FECHA por el osiKey; con cualquier cinturón de fecha, otraRaiz vacía (X7) ════════
  {
    const k6990 = (c) => { const r = c.filas.find(x => x.strike === 6990); return r && r.call ? r.call.bid : null; };
    // la cadena del 12-15 contestada cuando se pidió el 12-11 (vencida): todos sus osiKey son de otra fecha
    igual([PC.parsearCadena(FX.cadena('2026-12-15'), 'SPXW', '2026-12-11').filas.length, PC.parsearCadena(FX.cadena('2026-12-15'), 'SPX', '2026-12-11').otraRaiz,
      PC.parsearCadena(FX.cadena('2026-12-15'), 'SPX', '2026-12-15').otraRaiz, PC.parsearCadena(FX.cadena('2026-12-15'), 'SPX').otraRaiz], [0, [], ['SPXW'], ['SPXW']],
    'parsearCadena con la fecha pedida: contratos cuyo osiKey es de OTRA fecha quedan fuera y otraRaiz sale vacía; con la fecha correcta (o sin pasarla), como antes');
    const mezcla = FX.cadena('2026-12-18', 'AM');
    mezcla.data.OptionChainResponse.OptionPair.unshift(FX.par('SPX', '2026-12-19', 6990, 55.5, 40));   // un par de OTRA fecha, primero en la lista
    const cm = PC.parsearCadena(mezcla, 'SPX', '2026-12-18');
    igual([cm.filas.length, k6990(cm), cm.otraRaiz], [7, Math.round((82.1 - 5 * 0.6) * 100) / 100, []], 'un par de otra fecha mezclado (aunque vaya primero): fuera; el 6990 es el del 12-18 y otraRaiz vacía (saltó el cinturón)');
    const sinOsi = PC.parsearCadena(FX.cadena('2026-12-15', null, 'sinOsi'), 'SPXW', '2026-12-11');
    igual([sinOsi.filas.length, sinOsi.otraRaiz], [14, []], 'sin osiKey la fecha no se puede comprobar en parsearCadena: los lados cuentan (los frena SelectedED en cargarCadena)');
    const t = { status: 200, data: { OptionChainResponse: { OptionPair: [{ Call: { symbol: 'TSLA', optionRootSymbol: 'TSLA', osiKey: 'TSLA--261219C00400000', strikePrice: 400, bid: 1, ask: 2 } }] } } };
    igual(PC.parsearCadena(t, 'TSLA', '2026-12-18').filas.length, 1, 'control: otro ticker no tiene cinturón de fecha (como antes)');

    // X7: el cinturón de SelectedED vacía también otraRaiz (contratos sin osiKey: solo ese cinturón puede saltar)
    const a = armar('SPX', '2026-12-11', { vencida: 'otra', sinRaiz: 'sinOsi' }); await a.M.cargarCadena(false);
    igual([a.o.cadenaExp, a.o.cadena && a.o.cadena.filas.length, a.o.cadena && a.o.cadena.otraRaiz], ['2026-12-11', 0, []],
      '«SPX» 12-11 y E*TRADE contesta la cadena del 12-15 (SelectedED, sin osiKey): vacía y SIN otraRaiz (no se dice «el 12-11 es de SPXW» ni se ofrece cambiar)');
    const b = armar('SPXW', '2026-12-11', { vencida: 'otra', sinRaiz: 'sinOsi' }); await b.M.cargarCadena(false);
    igual([b.o.cadena && b.o.cadena.filas.length, b.o.cadena && b.o.cadena.otraRaiz], [0, []], 'igual con «SPXW» (los 14 SPXW del 12-15 no se pintan como del 12-11)');
    const c = armar('SPX', '2026-12-11', { vencida: 'otra' }); await c.M.cargarCadena(false);
    igual([c.o.cadena && c.o.cadena.filas.length, c.o.cadena && c.o.cadena.otraRaiz], [0, []], 'con osiKey: lo frena ya el cinturón de la fecha (y el de SelectedED)');
    const e = armar('SPXW', '2026-12-11', { vencida: 'otra', conSel: false }); await e.M.cargarCadena(false);
    igual([e.o.cadena && e.o.cadena.filas.length, e.o.cadena && e.o.cadena.otraRaiz], [0, []], 'SIN SelectedED (nunca visto en vivo): la cadena del 12-15 contestada al 12-11 la frena el osiKey (cargarCadena pasa la fecha pedida)');
    const d = armar('SPX', '2026-12-15', { sinRaiz: 'sinOsi' }); await d.M.cargarCadena(false);
    igual([d.o.cadena && d.o.cadena.filas.length, d.o.cadena && d.o.cadena.otraRaiz], [0, ['SPXW']], 'control: la fecha correcta sin osiKey sigue diciendo que es de SPXW (otraRaiz intacta)');
  }

  // ════════ 12. v80 (spec82 C6): el bid del corte por E*TRADE, TSLA de control, y un bid que no es en vivo se usa pero se avisa ════════
  if (tiene('avisoBidCorte')) {
    const reg = [];
    const quoteTsla = (estado, sinIdent) => ({ status: 200, data: { QuoteResponse: { QuoteData: [Object.assign({ Option: Object.assign({ bid: 3.4, ask: 3.6, lastTrade: 3.5 }, sinIdent ? {} : { osiKey: 'TSLA--261218C00452500' }), quoteStatus: estado, dateTimeUTC: 1797282000 },
      sinIdent ? {} : { Product: { symbol: 'TSLA', securityType: 'OPTN', callPut: 'CALL', strikePrice: 452.5, expiryYear: 2026, expiryMonth: 12, expiryDay: 18 } })] } } });
    let resp = quoteTsla('REALTIME');
    const B = construir(['bidDeContrato', 'bidDeCadena', 'parsearCadenaSchwab', 'etError', 'swMensajeError', 'simboloOpcionEtrade', 'claveContrato', 'parsearCotizacionesEtrade', 'markDeCotizacion'].concat(BASE, V80J),
      { etCreds: () => ({ token: 't' }), etRead: (cr, p, q) => { reg.push({ path: p, query: q }); return Promise.resolve(resp); }, swRead: () => Promise.reject(new Error('x')), conTope: (p) => p }, { consts: ['num2', 'INDICES_VIVO'] });
    const pTsla = { broker: 'etrade', symbol: 'TSLA', expiracion: '2026-12-18', strike: 452.5, direccion: 'CALL' };
    const r1 = await B.bidDeContrato(pTsla);
    igual([reg.map(r => r.path + '|' + r.query.detailFlag), r1], [['/v1/market/quote/TSLA:2026:12:18:CALL:452.5.json|OPTIONS'], { bid: 3.4, estado: 'REALTIME' }],
      'control TSLA: el corte de TODA posición de E*TRADE cotiza su contrato exacto («TSLA:2026:12:18:CALL:452.5», detailFlag OPTIONS) y usa su bid');
    resp = quoteTsla('DELAYED');
    igual(await B.bidDeContrato(pTsla), { bid: 3.4, estado: 'DELAYED' }, 'una cotización DELAYED NO se tira: el bid se conserva con su estado (el formulario avisa)');
    resp = quoteTsla('REALTIME', true);
    igual(await B.bidDeContrato(pTsla), { bid: 3.4, estado: 'REALTIME' }, 'sin osiKey ni Product en la respuesta: se casa por posición con el contrato pedido (pedidos)');
    resp = { status: 200, data: { QuoteResponse: { Messages: { Message: [{ description: 'TSLA:2026:12:18:CALL:452.5 is an invalid symbol' }] } } } };
    igual(await B.bidDeContrato(pTsla), null, 'un símbolo inválido (200 + Messages): sin bid (null)');
    // el aviso del formulario
    const AB = construir(['avisoBidCorte'], { BROKER_NOMBRE });
    igual(['REALTIME', 'INDICATIVE_REALTIME', 'EH_REALTIME', 'realtime'].map(e => AB.avisoBidCorte(e, 'etrade')), ['', '', '', ''], 'en vivo (cualquier …REALTIME): sin aviso');
    igual([AB.avisoBidCorte('DELAYED', 'etrade'), AB.avisoBidCorte('CLOSING', 'etrade'), AB.avisoBidCorte('', 'etrade'), AB.avisoBidCorte('DELAYED', 'schwab')],
      ['El bid de E*TRADE es RETRASADO (DELAYED), no en vivo: míralo en la cadena antes de enviar.', 'El bid de E*TRADE no es en vivo (CLOSING: mercado cerrado o fuera de horario): míralo en la cadena antes de enviar.',
        'E*TRADE no dijo si el bid es en vivo: míralo en la cadena antes de enviar.', 'El bid de Charles Schwab es RETRASADO (DELAYED), no en vivo: míralo en la cadena antes de enviar.'],
    'DELAYED: «RETRASADO»; CLOSING/EH_*: no es en vivo (mercado cerrado); sin estado: el bróker no lo dijo; Schwab con su nombre');
    // el formulario REAL del corte (módulo entero): el aviso va dentro del cuadro rojo del corte, y solo cuando hace falta
    const W = C.cargarModuloEntero({ src: './app/main.js?v=80' });
    if (W.cargo) {
      const hoja = (pre) => {
        const creados = [];
        W.win.document.createElement = () => { const n = nodo(); creados.push(n); return n; };
        W.win.document.querySelector = () => nodo({ options: [] });
        W.ev(`abrirOrden(${JSON.stringify(pre)})`);
        const m = creados.find(n => n.id === 'modalOrden'); return m ? m.innerHTML : '';
      };
      const corte = (x) => Object.assign({ proposito: 'salida_corte', posicion_id: 5, broker: 'etrade', symbol: 'TSLA', direccion: 'CALL', strike: 452.5, expiracion: '2026-12-18', accion: 'venta', cantidad: 1,
        orderTerm: 'DAY', priceType: 'LIMIT', limitPrice: 3.4 }, x || {});
      const hD = hoja(corte({ bidEstado: 'DELAYED' }));
      assert(/<b>Corte<\/b>: venta de cierre LIMIT DAY al bid \(\$3\.40\)\.[^<]*<div style="margin-top:5px;font-weight:700">⚠ El bid de E\*TRADE es RETRASADO \(DELAYED\), no en vivo: míralo en la cadena antes de enviar\.<\/div><\/div>/.test(hD),
        'formulario del corte con bid DELAYED: «⚠ El bid de E*TRADE es RETRASADO (DELAYED)…» dentro del cuadro del corte', hD.slice(0, 900));
      const hR = hoja(corte({ bidEstado: 'REALTIME' })), hN = hoja(corte({})), hG = hoja(corte({ proposito: 'salida_gtc', bidEstado: 'DELAYED' })), hS = hoja(corte({ limitPrice: undefined, bidEstado: 'DELAYED' }));
      assert(/<b>Corte<\/b>/.test(hR) && ![hR, hN, hG, hS].some(h => /⚠ El bid|no dijo si el bid/.test(h)), 'sin aviso: bid en vivo, sin estado (otras rutas), una GTC o un corte sin bid');
      W.ev('cerrarOrden()');
    } else C.falla('el módulo entero no cargó', W.error);
  } else C.falla('avisoBidCorte no existe', 'falta C6 (spec82)');

  // ════════ 13. v80 (spec82 C10/O2): el índice por E*TRADE pide más strikes (jueces: 4 × 14) y se queda con los 14 más cercanos al spot ════════
  if (tiene('strikesCercanos')) {
    const SC = construir(['strikesCercanos']);
    const fs = [6950, 6960, 6970, 6980, 6990, 7000, 7010].map(k => ({ strike: k }));
    igual(SC.strikesCercanos(fs, 6987, 3).map(r => r.strike), [6980, 6990, 7000], 'strikesCercanos: los n más cercanos al spot, en su orden');
    igual([SC.strikesCercanos(fs, 6985, 2).map(r => r.strike), SC.strikesCercanos(fs, 6955, 1).map(r => r.strike)], [[6980, 6990], [6950]], 'empate de distancia: el que venía primero (el strike menor)');
    igual([SC.strikesCercanos(fs, null, 3) === fs, SC.strikesCercanos(fs, 6990, 7) === fs, SC.strikesCercanos(fs, 6990, 0) === fs, SC.strikesCercanos(null, 6990, 3)], [true, true, true, []],
      'sin spot, con n filas o menos, o sin n: tal cual');
    igual(SC.strikesCercanos([{ strike: 'x' }, { strike: 6990 }, { strike: 7000 }], 6990, 2).map(r => r.strike), [6990, 7000], 'un strike ilegible va al final');
    // por la cadena real (el fixture respeta noOfStrikes: los N pares más cercanos a strikePriceNear)
    const rango = (a, b) => { const r = []; for (let k = a; k <= b; k += 5) r.push(k); return r; };
    const nos = (reg) => reg.filter(r => /optionchains/.test(r.path)).map(r => r.query.noOfStrikes);
    const d = armar('SPXW', '2026-12-15', { porStrikes: true }); await d.M.cargarCadena(false);
    igual([nos(d.reg), d.o.cadena && d.o.cadena.filas.map(r => r.strike)], [[56], rango(6960, 7025)], 'diaria «SPXW»: pide 56 strikes (jueces: 4 × 14) y pinta los 14 más cercanos a 6990.12 (6960…7025)');
    for (const [sym, orden] of [['SPX', 'AM'], ['SPXW', 'PM']]) {
      const t = armar(sym, '2026-12-18', { porStrikes: true, orden }); await t.M.cargarCadena(false);
      const f6990 = t.o.cadena && t.o.cadena.filas.find(r => r.strike === 6990);
      igual([nos(t.reg), t.o.cadena && t.o.cadena.filas.map(r => r.strike), f6990 && f6990.call.bid], [[56], rango(6960, 7025), sym === 'SPX' ? 79.1 : 84.8],
        `tercer viernes «${sym}»: 56 pares (28 strikes × SPX y SPXW) → los 14 strikes de su raíz más cercanos (antes 7)`);
    }
    const sinSpot = armar('SPXW', '2026-12-15', { porStrikes: true }, { cadenaSym: 'SPXW', vencs: [], cotiz: null }); await sinSpot.M.cargarCadena(false);
    igual([sinSpot.reg.length, sinSpot.reg[0] && sinSpot.reg[0].query.strikePriceNear, sinSpot.o.cadena && sinSpot.o.cadena.filas.map(r => r.strike)], [1, undefined, rango(6955, 7020)],
      'sin el spot del índice: los 14 más cercanos al nearPrice de E*TRADE (6990; empate 6955/7025 → 6955)');
    // control: TSLA sigue pidiendo 14 y no se recorta
    const reg = [], nodos = { '#oCadena': nodo(), '#oExp': nodo({ value: '2026-12-18' }), '#modalOrden': nodo() };
    const pares = rango(380, 470).map(k => ({ Call: { symbol: 'TSLA', strikePrice: k, bid: 1, ask: 2 } }));
    const M = construir(['cargarCadena', 'parsearCotizacion', 'parsearVencimientos', 'parsearCadena', 'etError', 'errorCadena401', 'textoErrorCadena',
      'swMensajeError', 'parsearCotizacionSchwab', 'parsearVencimientosSchwab', 'parsearCadenaSchwab', 'rangoDeCtx', 'filaTablaRango', 'strikesCercanos'].concat(BASE), {
      $: (s) => nodos[s] || null, leerFormOrden: () => ({ symbol: 'TSLA', tipo: 'CALL', accion: 'compra', strike: '420', expiracion: '2026-12-18' }), swCreds: () => null, etCreds: () => ({ token: 't' }),
      swVencido: () => false, etDiaVencido: () => false, BROKER_NOMBRE, esc, hoyNY: () => '2026-12-14', pintarCadena: () => {}, pintarAvisosOrden: () => {}, setInterval: () => 1,
      etRead: (cr, p, q) => { reg.push({ path: p, query: q }); return Promise.resolve(/quote/.test(p) ? { status: 200, data: { QuoteResponse: { QuoteData: [{ All: { lastTrade: 421 }, quoteStatus: 'REALTIME' }] } } }
        : /expiredate/.test(p) ? { status: 200, data: { OptionExpireDateResponse: { ExpirationDate: [{ year: 2026, month: 12, day: 18, expiryType: 'MONTHLY' }] } } }
        : { status: 200, data: { OptionChainResponse: { OptionPair: pares, SelectedED: { year: 2026, month: 12, day: 18 } } } }); },
      swRead: () => Promise.reject(new Error('x')) }, { consts: ['CADENA_STRIKES', 'num2', 'INDICES_VIVO', 'RANGOS_TABLA'], prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
    const o = { pre: {}, broker: 'etrade', ctx: null, cadena: null, cadenaSym: null, cadenaClave: '', cadenaGen: 0, vencs: [] }; M.__setOrd(o);
    await M.cargarCadena(false);
    igual([nos(reg), o.cadena && o.cadena.filas.length], [[14], 19], 'control: TSLA pide 14 strikes y pinta lo que llegue (sin recorte)');
  } else C.falla('strikesCercanos no existe', 'falta O2 (spec82 C10)');

  // ════════ 14. pruebas de la crítica (spec82 C7): X1, X3, salidas (C3), SPXW→SPX (C2) y la vista previa con solo osiKey (X4) ════════
  {
    // X1: el refresco forzado (cada 15 s) vuelve a pedir «SPX» y conserva el spot y strikePriceNear
    const a = armar('SPXW', '2026-12-15'); await a.M.cargarCadena(false);
    a.reg.length = 0; a.o.cotiz = { last: 1 };   // un spot viejo: el refresco lo tiene que poner al día
    await a.M.cargarCadena(true);
    igual([pedidos(a.reg), a.o.cotiz && a.o.cotiz.last, a.reg[1] && a.reg[1].query.strikePriceNear, a.o.cadena && a.o.cadena.filas.length], [['SPX', 'SPX'], 6990.12, 6990.12, 14],
      'X1: el refresco forzado de «SPXW» pide la cotización a «SPX» (no «SPXW», inválido) y sigue con el spot y strikePriceNear');
    // C3 y X3: pintarCadena según la acción del formulario
    const pintF = (sym, broker, accion, extra, exp) => {
      const nodos = { '#oCadena': nodo(), '#oSym': nodo({ value: sym }) };
      const M = construir(['spreadAlto', 'pintarCadena', 'enRangoCadena', 'spreadPct', 'rangoDeCtx', 'filaTablaRango', 'rangoValido', 'normSimboloSenal'], {
        $: (s) => nodos[s] || null, leerFormOrden: () => ({ symbol: sym, tipo: 'CALL', accion, strike: '6985', expiracion: exp || '2026-12-18' }), esc, BROKER_NOMBRE, horaNY: () => '10:31' },
      { consts: ['SPREAD_MAX_PCT', 'RANGOS_TABLA'], prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
      M.__setOrd(Object.assign({ broker, ctx: { rangos: RANGOS }, orden: null, cadenaClave: sym + '|' + (exp || '2026-12-18'), cadenaSym: sym, cadenaExp: exp || '2026-12-18', cadenaTs: 0, cadenaErr: null, vencs: [],
        cotiz: { last: 6990, estado: 'REALTIME' }, cadena: { estado: 'REALTIME', filas: [{ strike: 6985, call: { bid: 82.1, ask: 82.9 }, put: null }], otraRaiz: ['SPXW'] } }, extra || {}));
      M.pintarCadena(); return nodos['#oCadena'].innerHTML;
    };
    const DOS = /tiene dos contratos/;
    const hV = pintF('SPX', 'etrade', 'venta'), hC = pintF('SPX', 'etrade', 'compra');
    assert(DOS.test(hC) && !DOS.test(hV) && !/cadenaRaiz/.test(hV) && /MZ\.cadenaElegir\('CALL',6985/.test(hV), 'C3: la VENTA de una SPX AM (GTC, Cortar, Vender) ve la tabla sin el aviso «MENSUAL AM» ni el enlace a SPXW; la compra sí lo ve', hV);
    const diaria = { cadenaExp: '2026-12-15', cadena: { estado: 'REALTIME', filas: [], otraRaiz: ['SPXW'] } };
    const hDV = pintF('SPX', 'etrade', 'venta', diaria, '2026-12-15'), hDC = pintF('SPX', 'etrade', 'compra', diaria, '2026-12-15');
    assert(/es de «SPXW», no de «SPX» \(otro contrato\)\. <a href="#" onclick="MZ\.cadenaRaiz\('SPXW'\);return false">/.test(hDV), 'C3: en una diaria el enlace de la rama otraRaiz se queda también en la venta (en una diaria no existe el AM)', hDV);
    assert(!DOS.test(hDV) && !DOS.test(hDC), 'X3: sin contratos en la cadena no hay aviso «MENSUAL AM» (aunque otraRaiz traiga SPXW)', hDC);
    // C2: de SPXW al SPX AM por E*TRADE, sin enlace y con texto neutro; Schwab como en v79
    const soloAm = { cadenaExp: '2028-12-15', cadena: { estado: 'REALTIME', filas: [], otraRaiz: ['SPX'] } };
    const hW = pintF('SPXW', 'etrade', 'compra', soloAm, '2028-12-15');
    assert(/E\*TRADE no trajo contratos «SPXW» para el vencimiento 2028-12-15: solo de «SPX» \(otro contrato\)\./.test(hW) && !/cadenaRaiz|Cambiar el símbolo|edita la orden|es de «SPX»/.test(hW),
      'C2: «SPXW» por E*TRADE en una fecha que solo trajo SPX: «E*TRADE no trajo contratos «SPXW»…: solo de «SPX»», sin enlace ni «es de SPX»', hW);
    assert(/En Charles Schwab el vencimiento 2028-12-15 es de «SPX», no de «SPXW» \(otro contrato\)\. <a href="#" onclick="MZ\.cadenaRaiz\('SPX'\);return false">/.test(pintF('SPXW', 'schwab', 'compra', soloAm, '2028-12-15')),
      'control: en Schwab (lista filtrada por raíz) el cambio de SPXW a SPX sigue como en v79');
    const r = armar('SPXW', '2028-12-15'); await r.M.cargarCadena(false);
    igual([r.o.cadena && r.o.cadena.filas.length, r.o.cadena && r.o.cadena.otraRaiz], [0, ['SPX']], 'por la cadena real: «SPXW» en el 2028-12-15 (solo SPX AM) llega vacía con otraRaiz SPX (la de la prueba de arriba)');
    // X4: la vista previa con solo osiKey enseña ese contrato
    const box = nodo(); const PVO = construir(['pintarPreviewOrden'], { $: (s) => s === '#oPrev' ? box : null, esc, setInterval: () => 1, clearInterval: () => {}, expirarPreviewHuerfana: () => {} },
      { prefijo: 'let _ord = { caduca: Date.now() + 60000 };' });
    PVO.pintarPreviewOrden({ estimatedTotalAmount: 2460, Order: [{ Instrument: [{ osiKey: 'SPXW--261215C06990000', Product: { symbol: 'SPX' } }] }] });
    assert(/Contrato \(según E\*TRADE\)<\/span><b class="mono">SPXW--261215C06990000<\/b>/.test(box.innerHTML), 'X4: sin symbolDescription, la vista previa enseña el osiKey del contrato', box.innerHTML);
  }

  // ════════ 15. jueces de v80 (dinero y cadena) ════════
  // 15a. C1: la barrera del mensual AM que llega DESPUÉS de la vista previa frena «Enviar» (E*TRADE y Schwab), también si llega
  //      mientras se teclea el PIN. Escenario del juez: «SPX» es lo último que se escribe → la vista previa sale con la lista de otro
  //      símbolo (sin aviso) y luego llega la del índice.
  if (tiene('mensualAmDeOrden')) {
    const PVx = construir(['parsearVencimientos', 'parsearVencimientosSchwab', 'normSimboloSenal'], {}, { consts: ['INDICES_VIVO'] });
    const VE = PVx.parsearVencimientos(FX.vencsSPX);
    const swVs = PVx.parsearVencimientosSchwab(FX.swVencsSPX, 'SPX'), swTodos = PVx.parsearVencimientosSchwab(FX.swVencsSPX);
    const armarEnv = (E) => {
      E = Object.assign({ sym: 'SPX', broker: 'etrade', override: false, ord: {}, alPin: null }, E || {});
      const reg = { posts: [], swPlace: 0, swPrev: 0, inserts: [] };
      const campos = { oSym: E.sym, oTipo: 'CALL', oAcc: 'compra', oStrike: '6985', oExp: '2026-12-18', oQty: '1', oTerm: 'DAY', oPt: 'LIMIT', oPrecio: '5.00' };
      const nodos = { '#oAvisos': nodo(), '#oContra': nodo(), '#oErr': nodo(), '#oBtnPrev': nodo({ tagName: 'BUTTON' }), '#oBtnPlace': nodo({ tagName: 'BUTTON' }), '#oOverride': { checked: E.override }, '#oGtcAuto': { checked: false } };
      Object.keys(campos).forEach(k => { nodos['#' + k] = nodo({ value: campos[k] }); });
      const sb = C.sbFalso((tabla, cadena) => {
        if (cadena[0][0] === 'insert') { reg.inserts.push(cadena[0][1][0]); return { data: { id: 700 + reg.inserts.length }, error: null }; }
        return { data: null, error: null };
      });
      let M = null;
      M = construir(['spreadAlto', 'ordenPreview', 'ordenPlace', 'pintarAvisosOrden', 'avisosOrden', 'mensualAmDeOrden', 'leerFormOrden', 'validarOrden', 'requiereOverride', 'propositoDe', 'construirOrden', 'clientOrderIdNuevo',
        'semaforoRango', 'mensajeError', 'etError', 'filaOrdenDe', 'recortarJson', 'textoBotonPreview', 'rangoDeCtx', 'filaTablaRango', 'simboloEnLista', 'mismoSimbolo', 'normSimboloSenal', 'rangoValido', 'componerRango'],
      { $: (q) => nodos[q] || null, esc, usd: C.usd, BROKER_NOMBRE, TICKERS: ['AAPL', 'TSLA', 'SPX'], pintarContraOrden: () => {}, spreadDeForm: () => null, fueraVentanaNY: () => false,
        ordenPreviewSchwab: async (fm) => { reg.swPrev++; Object.assign(M.__o(), { f: fm, orden: { schwab: 1 }, previewIds: [{ local: true }], filaId: 9, caduca: Date.now() + 60000 }); },
        ordenPlaceSchwab: async () => { reg.swPlace++; },
        etCreds: () => ({ token: 't', token_secret: 's' }), etDiaVencido: () => false, sesionActiva: { user: { id: 'u1' } }, pintarArmadoOrden: () => {}, planActivo: () => ({ id: 'PLAN_35' }), etCuentaKey: async () => 'KEY',
        etPost: async (cr, p, body) => { reg.posts.push(p); return /preview/.test(p) ? { status: 200, data: { PreviewOrderResponse: { PreviewIds: [{ previewId: 88 }] } } } : { status: 200, data: { PlaceOrderResponse: { OrderIds: [{ orderId: 555 }] } } }; },
        texto401Ordenes: (m) => m, sb, pintarPreviewOrden: () => {}, bloquearFormOrden: () => {},
        armadoHasta: () => 0, pedirPin: async () => { if (E.alPin) E.alPin(M); return true; }, toast: () => {}, cerrarOrden: () => {}, ruta: () => {}, alert: () => {} },
      { consts: ['PREVIEW_SEG', 'PRICE_TYPES', 'PLANES', 'OPS_SEMANA', 'TAMANO_PCT', 'SPREAD_MAX_PCT', 'RANGOS_TABLA'],
        prefijo: 'let _ord = null; let _escriturasBroker = 0; function __setOrd(v) { _ord = v; } function __o() { return _ord; }', extras: ['__setOrd', '__o'] });
      const o = Object.assign({ pre: { proposito: 'entrada' }, broker: E.broker, avisos: [], orden: null, previewIds: null,
        ctx: { rangos: RANGOS, opsSemana: 0, opsHoy: 0, saldo: 0, saldoBroker: null, antes1030: false, plan: M.PLANES.PLAN_35, focoHoy: null, expHoyTras1030: null } }, E.ord);
      M.__setOrd(o);
      return { M, reg, nodos, o };
    };
    // el formulario venía de TSLA: la lista que hay es la de TSLA y la carga de «SPX» está en vuelo (cadenaSym null)
    const enVueloEt = { cadenaSym: null, vencsSub: 'TSLA', vencs: [{ ymd: '2026-12-18', tipo: 'MONTHLY' }], cadena: null, cadenaClave: 'TSLA|2026-12-18' };
    const llegaEt = (M) => { Object.assign(M.__o(), { cadenaSym: 'SPX', vencsSub: 'SPX', vencs: VE }); M.pintarAvisosOrden(); };   // cargarCadena termina → pintarAvisosOrden
    const TARDE = /«SPX» 2026-12-18 es el contrato MENSUAL AM \(lo supe después de la vista previa\): no se envió nada\. Toca «Editar la orden» y vuelve a previsualizar/;
    {
      const X = armarEnv({ ord: enVueloEt });
      await X.M.ordenPreview();
      igual([X.reg.posts, X.o.avisos], [['/etrade/orden/preview'], []], 'carrera (E*TRADE): con la lista de TSLA todavía, la vista previa de «SPX» 12-18 sale sin aviso (sin datos no se bloquea)');
      llegaEt(X.M);
      await X.M.ordenPlace();
      assert(X.reg.posts.length === 1 && TARDE.test(X.nodos['#oErr'].textContent), '…llega la lista del índice (12-18 MONTHLY) y «Enviar» NO coloca la orden: «es el contrato MENSUAL AM (lo supe después…): no se envió nada»', JSON.stringify([X.reg.posts, X.nodos['#oErr'].textContent]));
      const P = armarEnv({ ord: enVueloEt, alPin: llegaEt });
      await P.M.ordenPreview(); await P.M.ordenPlace();
      assert(P.reg.posts.length === 1 && TARDE.test(P.nodos['#oErr'].textContent), 'la lista llega MIENTRAS se teclea el PIN: tampoco se envía', JSON.stringify([P.reg.posts, P.nodos['#oErr'].textContent]));
      const O = armarEnv({ ord: { cadenaSym: 'SPX', vencsSub: 'SPX', vencs: VE }, override: true });
      await O.M.ordenPreview(); llegaEt(O.M); await O.M.ordenPlace();
      igual([O.reg.posts, O.nodos['#oErr'].textContent], [['/etrade/orden/preview', '/etrade/orden/place'], ''], 'con el aviso ya en la vista previa y «Entiendo, rompo la regla» marcado, «Enviar» sale (decide Andrés)');
      const W = armarEnv({ sym: 'SPXW', ord: enVueloEt });
      await W.M.ordenPreview(); llegaEt(W.M); await W.M.ordenPlace();
      igual(W.reg.posts, ['/etrade/orden/preview', '/etrade/orden/place'], 'control: «SPXW» 12-18 (la PM) se envía igual cuando llega la lista');
      const N = armarEnv({ ord: enVueloEt });
      await N.M.ordenPreview(); await N.M.ordenPlace();
      igual(N.reg.posts, ['/etrade/orden/preview', '/etrade/orden/place'], 'sin que llegue nada (sin datos) no se bloquea: el hueco que ya decía §14.2');
    }
    {
      const enVueloSw = { cadenaSym: null, vencs: [], vencsOtraRaiz: 0, cadena: null, cadenaClave: '' };
      const llegaSw = (M) => { Object.assign(M.__o(), { cadenaSym: 'SPX', vencs: swVs, vencsTodos: swTodos, vencsOtraRaiz: swTodos.length - swVs.length }); M.pintarAvisosOrden(); };
      const X = armarEnv({ broker: 'schwab', ord: enVueloSw });
      await X.M.ordenPreview();
      igual([X.reg.swPrev, X.o.avisos], [1, []], 'carrera (Schwab, de SPXW a «SPX»): la revisión sale sin aviso con la carga en vuelo');
      llegaSw(X.M);
      await X.M.ordenPlace();
      assert(X.reg.swPlace === 0 && TARDE.test(X.nodos['#oErr'].textContent), '…llega la lista filtrada de la raíz SPX y «Enviar» no va a Schwab', JSON.stringify([X.reg.swPlace, X.nodos['#oErr'].textContent]));
      const N = armarEnv({ broker: 'schwab', ord: enVueloSw });
      await N.M.ordenPreview(); await N.M.ordenPlace();
      igual(N.reg.swPlace, 1, 'control Schwab: sin la barrera, «Enviar» sigue a ordenPlaceSchwab');
    }
  } else C.falla('mensualAmDeOrden no existe', 'falta C1 (spec82)');

  // 15b. el bid del corte de una ficha «SPX» diaria (la de «Registrar mi fill»): el de la SPXW; nunca con un error de E*TRADE ni en un posible AM
  if (V80J.length === 2) {
    const FM = construir(['fechaMensualAmPosible']);
    igual(['2026-12-18', '2026-12-17', '2027-01-15', '2027-01-14', '2026-06-18', '2026-06-19', '2026-12-15', '2026-12-11', '2026-12-25', '2027-01-21', '', 'x'].map(FM.fechaMensualAmPosible),
      [true, true, true, true, true, true, false, false, false, false, false, false], 'fechaMensualAmPosible: el tercer viernes y el jueves de antes (festivo); cualquier otra fecha no');
    const reg = []; let modo = 'normal';
    const etR = FX.etReadFalso(reg);
    const B = construir(['bidDeContrato', 'bidDeCadena', 'parsearCadenaSchwab', 'etError', 'swMensajeError', 'simboloOpcionEtrade', 'claveContrato', 'parsearCotizacionesEtrade', 'markDeCotizacion'].concat(BASE, V80J),
      { etCreds: () => ({ token: 't' }), etRead: (cr, p, q) => modo === 'error' ? (reg.push({ path: p, query: q }), Promise.resolve({ status: 500, data: { Error: { message: 'boom' } } })) : etR(cr, p, q),
        swRead: () => Promise.reject(new Error('x')), conTope: (p) => p }, { consts: ['num2', 'INDICES_VIVO'] });
    const pedir = async (x) => { reg.length = 0; const b = await B.bidDeContrato(Object.assign({ broker: 'etrade', symbol: 'SPX', direccion: 'CALL', strike: 6990, expiracion: '2026-12-15' }, x)); return [b && b.bid, reg.map(r => r.path.replace('/v1/market/quote/', ''))]; };
    igual(await pedir({}), [24, ['SPX:2026:12:15:CALL:6990.json', 'SPXW:2026:12:15:CALL:6990.json']], 'ficha «SPX» 12-15 (es SPXW): «SPX» no existe → se cotiza la SPXW del mismo strike (24, como en v79)');
    igual(await pedir({ expiracion: '2026-12-17', strike: 6990 }), [null, ['SPX:2026:12:17:CALL:6990.json']], 'un jueves que puede ser el AM (festivo el viernes): no se cae al SPXW');
    modo = 'error';
    igual(await pedir({}), [null, ['SPX:2026:12:15:CALL:6990.json']], 'un error de E*TRADE (HTTP 500) no es «no existe»: sin bid y sin pedir el SPXW');
    modo = 'normal';
    igual(await pedir({ symbol: 'TSLA', strike: 400, expiracion: '2026-12-18' }), [null, ['TSLA:2026:12:18:CALL:400.json']], 'control: otro ticker sin cotización no prueba otra raíz');
  } else C.falla('fechaMensualAmPosible / claveCarteraOtraRaiz no existen', 'falta el arreglo de los jueces');

  // 15c. O3 sin L4: la ficha «SPX» (de «Registrar mi fill» o adoptada antes) casa con la posición que la cartera rotula «SPXW»
  if (V80J.length === 2 && tiene('simboloPosEtrade')) {
    const CC = construir(['casarCarteraLibro', 'claveCartera', 'claveContrato', 'normalizarPosEtrade', 'simboloPosEtrade', 'normSimboloSenal', 'desOsi'].concat(V80J), {}, { consts: ['INDICES_VIVO'] });
    const pos = (exp, osi) => ({ positionId: 1, quantity: 1, pricePaid: 20, marketValue: 2400, totalGain: 400, osiKey: osi,
      Product: { symbol: 'SPX', securityType: 'OPTN', callPut: 'CALL', expiryYear: 2026, expiryMonth: 12, expiryDay: Number(exp.slice(8)), strikePrice: 6990 }, Quick: { lastTrade: 24 } });
    const cart = (...ps) => CC.normalizarPosEtrade({ PortfolioResponse: { AccountPortfolio: [{ totalPages: 1, Position: ps }] } }).items;
    const ficha = (sym, exp, x) => Object.assign({ id: 9, broker: 'etrade', symbol: sym, direccion: 'CALL', strike: 6990, expiracion: exp, contratos: 1, estado: 'abierta', prima_fill: 20 }, x || {});
    const cuenta = (r) => [r.enAmbos.length, r.soloLibro.length, r.soloBroker.length];
    const i15 = cart(pos('2026-12-15', 'SPXW--261215C06990000'));
    igual([i15[0].symbol, cuenta(CC.casarCarteraLibro(i15, [ficha('SPX', '2026-12-15')], ['etrade']))], ['SPXW', [1, 0, 0]],
      'cartera «SPX» + osiKey SPXW (O3 la rotula SPXW) y ficha «SPX» de la misma diaria: CASAN (antes: «ya no está en el bróker» + «sin registrar»)');
    igual(cuenta(CC.casarCarteraLibro(i15, [ficha('SPXW', '2026-12-15')], ['etrade'])), [1, 0, 0], 'la ficha «SPXW» (del fill sincronizado) casa exacta');
    const r2 = CC.casarCarteraLibro(i15, [ficha('SPXW', '2026-12-15', { id: 1 }), ficha('SPX', '2026-12-15', { id: 2 })], ['etrade']);
    igual([cuenta(r2), r2.enAmbos[0].pos.id, r2.soloLibro[0] && r2.soloLibro[0].id], [[1, 1, 0], 1, 2], 'si hay ficha exacta manda la exacta (la 2ª pasada es solo para lo que no casó)');
    const i18 = cart(pos('2026-12-18', 'SPXW--261218C06990000'));
    igual(cuenta(CC.casarCarteraLibro(i18, [ficha('SPX', '2026-12-18')], ['etrade'])), [0, 1, 1], 'el tercer viernes NO se cruzan: SPX (AM) y SPXW (PM) son dos contratos');
    igual(cuenta(CC.casarCarteraLibro([{ broker: 'etrade', symbol: 'SPX', direccion: 'CALL', strike: 6990, expiracion: '2026-12-15', contratos: 1, clave: 'etrade|SPX|CALL|6990|2026-12-15' }], [ficha('SPXW', '2026-12-15')], ['etrade'])), [1, 0, 0],
      'al revés también (la cartera dice «SPX» en la diaria y la ficha es «SPXW»)');
    igual([cuenta(CC.casarCarteraLibro(i15, [ficha('SPX', '2026-12-15', { strike: 6995 })], ['etrade'])), cuenta(CC.casarCarteraLibro(i15, [ficha('SPX', '2026-12-15', { direccion: 'PUT' })], ['etrade'])),
      cuenta(CC.casarCarteraLibro(i15, [ficha('SPX', '2026-12-15', { broker: 'schwab' })], ['etrade', 'schwab']))], [[0, 1, 1], [0, 1, 1], [0, 1, 1]], 'otro strike, otro lado u otro bróker: no se cruzan');
    const t = [{ broker: 'etrade', symbol: 'TSLA', direccion: 'CALL', strike: 400, expiracion: '2026-12-15', contratos: 1 }];
    igual(cuenta(CC.casarCarteraLibro(t, [ficha('TSLL', '2026-12-15', { strike: 400 })], ['etrade'])), [0, 1, 1], 'control: otro ticker no tiene «otra raíz»');
  } else C.falla('casarCarteraLibro de los jueces', 'falta claveCarteraOtraRaiz o simboloPosEtrade');

  // 15d. O2/C10: el strike del formulario (el del ticket, 35-70 puntos fuera) llega a la cadena y su spread se ve (el aviso del 10 %)
  if (tiene('strikesCercanos')) {
    const SC = construir(['strikesCercanos']);
    const fs = [6950, 6960, 6970, 6980, 6990, 7000, 7010, 7040].map(k => ({ strike: k }));
    igual([SC.strikesCercanos(fs, 6987, 3, 7040).map(r => r.strike), SC.strikesCercanos(fs, 6987, 3, 6990).map(r => r.strike), SC.strikesCercanos(fs, 6987, 3, 7100).map(r => r.strike), SC.strikesCercanos(fs, 6987, 3, null).map(r => r.strike)],
      [[6980, 6990, 7000, 7040], [6980, 6990, 7000], [6980, 6990, 7000], [6980, 6990, 7000]], 'strikesCercanos con `fijo`: su fila se queda aunque esté lejos (n + 1); si ya entra, o si no vino, o sin fijo: como antes');
    const SF = construir(['spreadDeForm', 'spreadPct']);
    const armarK = (sym, exp, strike, opc) => {
      const reg = [], nodos = { '#oCadena': nodo(), '#oExp': nodo({ value: exp }), '#modalOrden': nodo(), '#oSym': nodo({ value: sym }) };
      const form = () => ({ symbol: sym, tipo: 'CALL', accion: 'compra', strike: String(strike), expiracion: nodos['#oExp'].value });
      const M = construir(['cargarCadena', 'parsearCotizacion', 'parsearVencimientos', 'parsearCadena', 'etError', 'errorCadena401', 'textoErrorCadena',
        'swMensajeError', 'parsearCotizacionSchwab', 'parsearVencimientosSchwab', 'parsearCadenaSchwab', 'rangoDeCtx', 'filaTablaRango', 'strikesCercanos'].concat(BASE), {
        $: (s) => nodos[s] || null, leerFormOrden: form, swCreds: () => null, etCreds: () => ({ token: 't' }), swVencido: () => false, etDiaVencido: () => false,
        BROKER_NOMBRE, esc, hoyNY: () => '2026-12-14', pintarCadena: () => {}, pintarAvisosOrden: () => {}, setInterval: () => 1,
        etRead: FX.etReadFalso(reg, opc), swRead: () => Promise.reject(new Error('x')),
      }, { consts: ['CADENA_STRIKES', 'num2', 'INDICES_VIVO', 'RANGOS_TABLA'], prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
      const o = { pre: {}, broker: 'etrade', ctx: null, orden: null, cadena: null, cadenaSym: null, cadenaClave: '', cadenaGen: 0, vencs: [] };
      M.__setOrd(o); return { M, o, reg, form };
    };
    for (const [sym, exp, k, opc, txt] of [['SPXW', '2026-12-15', 7040, { porStrikes: true }, 'diaria, 50 puntos fuera'], ['SPXW', '2026-12-18', 7040, { porStrikes: true, orden: 'PM' }, 'tercer viernes «SPXW», 50 puntos fuera'],
      ['SPX', '2026-12-18', 7050, { porStrikes: true, orden: 'AM' }, 'tercer viernes «SPX», 60 puntos fuera']]) {
      const a = armarK(sym, exp, k, opc); await a.M.cargarCadena(false);
      const fila = a.o.cadena && a.o.cadena.filas.find(r => r.strike === k), s = SF.spreadDeForm(a.form(), a.o.cadena);
      igual([a.o.cadena && a.o.cadena.filas.length, !!fila, s != null], [15, true, true], `O2 (${txt}): la fila del strike del formulario (${k}) está en la cadena (14 + la suya) y spreadDeForm no es null`);
    }
    const a = armarK('SPXW', '2026-12-15', 6990, { porStrikes: true }); await a.M.cargarCadena(false);
    const tecleado = { symbol: 'SPXW', tipo: 'CALL', accion: 'compra', strike: '7060', expiracion: '2026-12-15' };
    igual([a.o.cadena.filas.length, a.o.cadena.filas.some(r => r.strike === 7060), SF.spreadDeForm(tecleado, a.o.cadena) != null, SF.spreadDeForm(Object.assign({}, tecleado, { strike: '9000' }), a.o.cadena)], [14, false, true, null],
      'un strike tecleado después de la carga (7060, no pintado): su spread sale de todas las filas que trajo E*TRADE (cadena.todas); uno que no vino, null');
  } else C.falla('strikesCercanos no existe', 'falta O2 (spec82 C10)');

  // 15e. C5 (juez de la cadena, J35): un osiKey de una fecha ANTERIOR a la pedida también queda fuera
  {
    const mezcla = FX.cadena('2026-12-18', 'PM');
    mezcla.data.OptionChainResponse.OptionPair.push(FX.par('SPXW', '2026-12-17', 6990, 44.4, 30));   // el 12-17 (anterior) colado al final
    const cm = PC.parsearCadena(mezcla, 'SPXW', '2026-12-18'), f6990 = cm.filas.find(x => x.strike === 6990);
    igual([cm.filas.length, f6990 && f6990.call.bid, cm.otraRaiz], [7, Math.round((87.8 - 5 * 0.6) * 100) / 100, []], 'un par del 12-17 (fecha ANTERIOR) en la cadena del 12-18: fuera; el 6990 es el PM del 12-18 y otraRaiz vacía');
    const solo = FX.cadena('2026-12-15'); const cs = PC.parsearCadena(solo, 'SPXW', '2026-12-16');
    igual([cs.filas.length, cs.otraRaiz], [0, []], 'la cadena del 12-15 contestada al pedir el 12-16 (anterior a la pedida): vacía y sin otraRaiz');
  }
  C.resumen();
})().catch(e => { C.falla('excepción inesperada', String(e && e.stack || e)); C.resumen(); });
