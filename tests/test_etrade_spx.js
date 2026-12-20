#!/usr/bin/env node
/* BORRADOR spec82 (v80) · E*TRADE con SPX/SPXW. Fixtures que imitan lo comprobado en vivo el 14-dic (hechos 1-4):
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
  const armar = (sym, exp, opc, ordExtra) => {
    const reg = [], nodos = { '#oCadena': nodo(), '#oExp': nodo({ value: exp }), '#modalOrden': nodo(), '#oSym': nodo({ value: sym }) };
    const form = () => ({ symbol: nodos['#oSym'].value, tipo: 'CALL', accion: 'compra', strike: '6985', expiracion: nodos['#oExp'].value });
    const M = construir(['cargarCadena', 'parsearCotizacion', 'parsearVencimientos', 'parsearCadena', 'etError', 'errorCadena401', 'textoErrorCadena',
      'swMensajeError', 'parsearCotizacionSchwab', 'parsearVencimientosSchwab', 'parsearCadenaSchwab', 'rangoDeCtx', 'filaTablaRango'].concat(BASE), {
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
    const M = construir(['pintarCadena', 'enRangoCadena', 'spreadPct', 'rangoDeCtx', 'filaTablaRango', 'rangoValido', 'normSimboloSenal'], {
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
    const B = construir(['bidDeContrato', 'bidDeCadena', 'parsearCadena', 'parsearCadenaSchwab', 'etError', 'swMensajeError', 'simboloOpcionEtrade', 'claveContrato', 'parsearCotizacionesEtrade', 'markDeCotizacion'].concat(BASE),
      { etCreds: () => ({ token: 't' }), etRead: FX.etReadFalso(reg, { orden: 'PM' }), swRead: () => Promise.reject(new Error('x')), conTope: (p) => p }, { consts: ['num2', 'INDICES_VIVO'] });
    const casos = [['SPXW', '2026-12-15', 6990, 24], ['SPXW', '2026-12-18', 6985, 87.8], ['SPX', '2026-12-18', 6985, 82.1], ['SPX', '2026-12-15', 6990, null]];
    const out = [];
    for (const [s, e, k] of casos) { reg.length = 0; out.push([await B.bidDeContrato({ broker: 'etrade', symbol: s, expiracion: e, strike: k, direccion: 'CALL' }), reg.map(r => r.path + '|' + r.query.detailFlag).join()]); }
    igual(out.map(x => x[0]), casos.map(c => c[3]), 'bid del corte: SPXW diaria 24 · SPXW 12-18 PM 87.80 · SPX 12-18 AM 82.10 · «SPX» en una diaria: null (no existe)');
    igual(out[0][1], '/v1/market/quote/SPXW:2026:12:15:CALL:6990.json|OPTIONS', 'se cotiza el contrato exacto con su raíz en el primer campo (detailFlag OPTIONS)');
    const B0 = construir(['bidDeContrato', 'bidDeCadena', 'parsearCadena', 'parsearCadenaSchwab', 'etError', 'swMensajeError', 'simboloOpcionEtrade', 'claveContrato', 'parsearCotizacionesEtrade', 'markDeCotizacion'].concat(BASE),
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
  C.resumen();
})().catch(e => { C.falla('excepción inesperada', String(e && e.stack || e)); C.resumen(); });
