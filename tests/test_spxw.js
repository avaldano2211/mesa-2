#!/usr/bin/env node
/* v76 · spec78 «SPXW toma el rango de SPX» (2026-12-13). La tabla de la academia (RANGOS_TABLA) y la fila del worker en
   ticker_estado son «SPX»; las opciones semanales/0DTE del índice se escriben «SPXW». Patrones y la «Orden lista» ya
   normalizaban (normSimboloSenal), pero el formulario de orden, la tarjeta del ticker, la cadena, el semáforo del preview y
   el registro del fill buscaban con el símbolo crudo: con «SPXW» mandaba el método o no había rango, y salía «SPXW no está
   en la tabla de rangos de la academia». Ahora toda búsqueda de RANGO o de FILA DE LA TABLA por símbolo pasa por
   filaTablaRango / rangoDeCtx (SPXW = SPX, también «spxw» y con espacios) y el registro del fill consulta ticker_estado con
   «SPX». El símbolo que va al bróker, a la orden, a posiciones, a la cadena y al contrato (OSI) SIGUE SIENDO «SPXW».
     1. filaTablaRango / rangoDeCtx (puras): la fila de SPX para SPXW/spxw/« SPXW »; primero la clave exacta; nulos
     2. tarjeta del ticker (textoRangoTarjeta)
     3. formulario de orden: #oRango (pintarRangoOrden → textoRangoOrden) sin «no está en la tabla»
     4. avisos de doctrina (pintarAvisosOrden → avisosOrden): «FUERA del rango óptimo $400–$600»
     5. semáforo del preview (ordenPreview de E*TRADE y ordenPreviewSchwab → _mz), y la orden sigue siendo SPXW
     6. la cadena: leyenda y marcas (pintarCadena) y el vencimiento por el rango (cargarCadena), pedida con «SPXW»
     7. registro del fill (abrirFill → cargarRango → evaluar → guardarFill): ticker_estado se consulta con «SPX», la posición
        se guarda con «SPXW» y el veredicto del rango con la tabla de SPX. v76 (rev jueces): SIN fila del worker sigue «sin
        dato» y guarda entrada_semaforo null / fuera_de_rango false como en v75, para SPXW y para TSLA/AAPL/SPX (spec78 2)
     8. barrido del fuente: ninguna búsqueda de rango/tabla con el símbolo crudo
   Funciones REALES del fuente con dependencias falsas (casa_pruebas.js). Contra el main.js de v75 (2bd17ff) las pruebas se
   construyen igual (sin filaTablaRango/rangoDeCtx) y FALLAN por comportamiento.
   Uso: node test_spxw.js mesa-2-app/app/main.js */
'use strict';
const path = require('path');
const C = require(path.join(__dirname, 'casa_pruebas.js'))(process.argv[2], 'test_spxw.js');
const { FUENTE, assert, igual, construir, extraer, esc, nodo, sbFalso, respirar, diferido, BROKER_NOMBRE } = C;

const tiene = (n) => { try { extraer(n); return true; } catch (_) { return false; } };
const V76 = tiene('filaTablaRango') ? ['filaTablaRango', 'rangoDeCtx'] : [];   // sin el arreglo (v75) la suite corre igual y falla por lo que hace
const BASE = ['normSimboloSenal', 'rangoValido', 'componerRango'];
const fmtFechaNY = (iso) => new Intl.DateTimeFormat('es-ES', { timeZone: 'America/New_York', day: 'numeric', month: 'short' }).format(new Date(iso));
const FILA_SPX = [400, 600, 380, 620, '2026-05-19'];
// la fila de SPX que publica el worker (ticker_estado): método de la academia $350–$520 y referencia por delta $310–$470
const PAYLOAD_SPX = { rango_vivo: { lo: 310, hi: 470, exp: '2026-12-16', spot: 6050 },
  rango_academia: { lo: 350, hi: 520, lado: 'call', fecha: '2026-12-11', exp: '2026-12-16', dia_tipo: 'canonico' } };
const EST = [{ symbol: 'SPX', payload: PAYLOAD_SPX }, { symbol: 'TSLA', payload: { rango_vivo: { lo: 90, hi: 200 } } }, { symbol: 'MERCADO', payload: {} }];
const RC = construir(['rangosContextoOrden'].concat(BASE, V76), {}, { consts: ['RANGOS_TABLA'] });
const RANGOS = RC.rangosContextoOrden(EST);   // _ord.ctx.rangos tal como lo arma cargarCtxOrden

(async () => {
  // ════════════════ 1. filaTablaRango / rangoDeCtx (puras) ════════════════
  if (V76.length) {
    const H = construir(['filaTablaRango', 'rangoDeCtx', 'normSimboloSenal'], {}, { consts: ['RANGOS_TABLA'] });
    igual([H.filaTablaRango('SPXW'), H.filaTablaRango('spxw'), H.filaTablaRango(' SPXW '), H.filaTablaRango('SPX')], [FILA_SPX, FILA_SPX, FILA_SPX, FILA_SPX],
      'filaTablaRango: SPXW, spxw y « SPXW » dan la fila de SPX ($400–$600), como SPX');
    igual(H.filaTablaRango('TSLA'), [100, 250, 90, 250, '2026-05-19'], 'los demás símbolos, su propia fila (TSLA $100–$250)');
    igual([H.filaTablaRango('ZZZ'), H.filaTablaRango(''), H.filaTablaRango(null), H.filaTablaRango(undefined), H.filaTablaRango('NDXP')], [null, null, null, null, null],
      'sin fila (o sin símbolo): null; NDXP/RUTW/VIXW no se traducen (la tabla no tiene NDX/RUT/VIX)');
    const a = { lo: 400, hi: 600, fuente: 'tabla' }, b = { lo: 1, hi: 2, fuente: 'delta' };
    igual([H.rangoDeCtx({ SPX: a }, 'SPXW'), H.rangoDeCtx({ SPX: a }, 'spxw'), H.rangoDeCtx({ SPX: a }, ' SPXW ')], [a, a, a], 'rangoDeCtx: SPXW (y spxw, « SPXW ») toma el rango de SPX');
    igual([H.rangoDeCtx({ SPX: a, SPXW: b }, 'SPXW'), H.rangoDeCtx({ SPX: a, SPXW: b }, 'SPX')], [b, a], 'primero la clave EXACTA (una fila propia de SPXW manda para SPXW), luego la normalizada');
    igual([H.rangoDeCtx(null, 'SPX'), H.rangoDeCtx(undefined, 'SPX'), H.rangoDeCtx({ SPX: a }, null), H.rangoDeCtx({ SPX: a }, ''), H.rangoDeCtx({ SPX: a }, 'ZZZ')], [null, null, null, null, null],
      'sin mapa, sin símbolo o sin rango: null (como el «|| null» de antes)');
    igual([H.rangoDeCtx({}, 'constructor'), H.rangoDeCtx({}, 'toString'), H.rangoDeCtx({ SPX: null }, 'SPXW')], [null, null, null], 'solo claves propias del mapa: «constructor»/«toString» no devuelven funciones de Object');
  } else {
    C.falla('no existen filaTablaRango / rangoDeCtx en el fuente (spec78: las búsquedas de rango/tabla con SPXW = SPX)');
  }
  {
    const N = construir(['normSimboloSenal']);
    igual(['SPXW', 'spxw', ' SPX ', 'TSLA', '$SPX', null].map(N.normSimboloSenal), ['SPX', 'SPX', 'SPX', 'TSLA', '$SPX', ''],
      'normSimboloSenal no cambió (señales y Patrones): «$SPX» no llega a estas búsquedas y no se amplió');
  }

  // ════════════════ 2. tarjeta del ticker (textoRangoTarjeta) ════════════════
  {
    const R = construir(['textoRangoTarjeta'].concat(BASE, V76), { esc }, { consts: ['RANGOS_TABLA'] });
    ['SPXW', 'spxw'].forEach(sym => {
      const h = R.textoRangoTarjeta(PAYLOAD_SPX, sym);
      assert(/<b class="mono">\$400–\$600<\/b>/.test(h) && /tabla academia/.test(h) && !/\$350–\$520/.test(h), `tarjeta de ${sym}: «Rango óptimo del día $400–$600 · tabla academia» (la de SPX), no el método ($350–$520)`, h);
    });
    const sin = R.textoRangoTarjeta({}, 'SPXW');
    assert(/\$400–\$600/.test(sin) && /tabla academia/.test(sin), 'SPXW sin ejercicio del worker: la tabla de SPX igual', sin);
    igual(R.textoRangoTarjeta(PAYLOAD_SPX, 'SPXW'), R.textoRangoTarjeta(PAYLOAD_SPX, 'SPX'), 'SPXW pinta exactamente lo mismo que SPX');
    igual(R.textoRangoTarjeta({}, 'ZZZ'), '', 'control: un símbolo sin tabla ni rango sigue sin línea');
  }

  // ════════════════ 3-4. formulario de orden: #oRango y los avisos de doctrina ════════════════
  function armarForm(valores, ctx) {
    const campos = Object.assign({ oSym: 'SPXW', oTipo: 'CALL', oAcc: 'compra', oStrike: '5800', oExp: '2026-12-18', oQty: '1', oTerm: 'DAY', oPt: 'LIMIT', oPrecio: '7.00' }, valores || {});
    const nodos = { '#oRango': nodo(), '#oAvisos': nodo(), '#oCadena': nodo(), '#oOverride': { checked: false } };
    Object.keys(campos).forEach(k => { nodos['#' + k] = nodo({ value: campos[k] }); });
    const M = construir(['pintarRangoOrden', 'pintarAvisosOrden', 'pintarCadena', 'leerFormOrden', 'textoRangoOrden', 'bandaDelDia', 'avisosOrden', 'semaforoRango',
      'enRangoCadena', 'spreadPct'].concat(BASE, V76),
    { $: (s) => nodos[s] || null, esc, fmtFechaNY, usd: C.usd, diaSemanaNY: () => 1, horaNY: () => '10:31', pintarContraOrden: () => {}, spreadDeForm: () => null, fueraVentanaNY: () => false },
    { consts: ['RANGOS_TABLA', 'RANGOS_TABLA_ANALISIS', 'DIAS_ES', 'PLANES', 'TICKERS', 'OPS_SEMANA', 'TAMANO_PCT', 'SPREAD_MAX_PCT'],
      prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
    const o = Object.assign({ pre: { proposito: 'entrada' }, broker: 'etrade', ctx: Object.assign({ rangos: RANGOS, opsSemana: 0, opsHoy: 0, saldo: 0, saldoBroker: null, antes1030: false }, ctx || {}) });
    o.ctx.plan = o.ctx.plan || M.PLANES.PLAN_35;
    M.__setOrd(o);
    return { M, nodos, o };
  }
  {
    ['SPXW', 'spxw'].forEach(sym => {
      const F = armarForm({ oSym: sym });
      F.M.pintarRangoOrden();
      const h = F.nodos['#oRango'].innerHTML;
      assert(/^<b style="color:var\(--oro\)">Rango óptimo \$400–\$600<\/b> por contrato · tabla de la academia/.test(h), `#oRango con «${sym}»: «Rango óptimo $400–$600 por contrato · tabla de la academia» (la de SPX)`, h);
      assert(!/no está en la tabla/.test(h), `y ya NO dice «${sym.toUpperCase()} no está en la tabla de rangos de la academia»`, h);
      assert(/Hoy martes: parte baja \$400–\$467 · tolerancia \$380–\$620/.test(h), 'con la parte del día y la tolerancia de la fila de SPX', h);
      assert(/Método de la academia \(ejercicio de las 11:45\): \$350–\$520/.test(h) && /Referencia por delta 0\.15–0\.30: \$310–\$470 · vence 12-16/.test(h),
        'y, como referencia, el método y el delta de la fila de SPX del worker', h);
      assert(/tabla de la academia de SPX \(análisis del 19 may\)/.test(h), 'dice de quién es la tabla: «tabla de la academia de SPX»', h);
      igual(F.nodos['#oSym'].value, sym, 'el símbolo del formulario no se toca');
    });
    const F = armarForm({ oSym: 'SPX' }); F.M.pintarRangoOrden();
    assert(/tabla de la academia \(análisis del 19 may\)/.test(F.nodos['#oRango'].innerHTML) && !/de SPX/.test(F.nodos['#oRango'].innerHTML), 'control: SPX dice «tabla de la academia» a secas', F.nodos['#oRango'].innerHTML);
    const Z = armarForm({ oSym: 'ZZZ' }); Z.M.pintarRangoOrden();
    assert(/ZZZ no está en la tabla de rangos de la academia/.test(Z.nodos['#oRango'].innerHTML), 'control: un símbolo que de verdad no está en la tabla lo sigue diciendo', Z.nodos['#oRango'].innerHTML);
  }
  {
    ['SPXW', 'spxw'].forEach(sym => {
      const F = armarForm({ oSym: sym, oPrecio: '7.00' });
      F.M.pintarAvisosOrden();
      assert((F.o.avisos || []).includes('Prima $700 FUERA del rango óptimo $400–$600 — así se perdió en agosto'), `avisos de «${sym}» a 7.00: «Prima $700 FUERA del rango óptimo $400–$600»`, JSON.stringify(F.o.avisos));
      assert(/FUERA del rango óptimo \$400–\$600/.test(F.nodos['#oAvisos'].innerHTML), 'y se pinta en la caja de avisos (pide «Entiendo, rompo la regla»)');
    });
    const D = armarForm({ oSym: 'SPXW', oPrecio: '5.00' }); D.M.pintarAvisosOrden();
    assert(!(D.o.avisos || []).some(a => /FUERA del rango/.test(a)), 'SPXW a 5.00 ($500, dentro de $400–$600): sin aviso de rango', JSON.stringify(D.o.avisos));
    const V = armarForm({ oSym: 'SPXW', oAcc: 'venta', oPrecio: '7.00' }); V.M.pintarAvisosOrden();
    assert(!(V.o.avisos || []).some(a => /FUERA del rango/.test(a)), 'una VENTA no se juzga contra el rango (como siempre)');
  }

  // ════════════════ 5. semáforo del preview: ordenPreview (E*TRADE) y ordenPreviewSchwab ════════════════
  const FORM = (x) => Object.assign({ symbol: 'SPXW', tipo: 'CALL', accion: 'compra', strike: '5800', expiracion: '2026-12-18', cantidad: '1', priceType: 'LIMIT', limitPrice: '7.00', stopPrice: '', offsetValue: '', orderTerm: 'DAY' }, x || {});
  function armarPreview(form) {
    const reg = { err: nodo(), btn: nodo({ tagName: 'BUTTON' }), inserts: [], posts: [] };
    const nodos = { '#oErr': reg.err, '#oBtnPrev': reg.btn, '#oOverride': { checked: false }, '#oGtcAuto': { checked: true } };
    const sb = sbFalso((tabla, cadena) => {
      if (cadena[0][0] === 'insert') { reg.inserts.push(cadena[0][1][0]); return { data: { id: 100 + reg.inserts.length }, error: null }; }
      return { data: [], error: null };
    });
    const M = construir(['ordenPreview', 'validarOrden', 'requiereOverride', 'propositoDe', 'construirOrden', 'clientOrderIdNuevo', 'semaforoRango', 'mensajeError', 'etError',
      'filaOrdenDe', 'recortarJson', 'textoBotonPreview'].concat(BASE, V76),
    { $: (s) => nodos[s] || null, leerFormOrden: () => form, BROKER_NOMBRE, pintarAvisosOrden: () => {}, ordenPreviewSchwab: async () => {}, etCreds: () => ({ token: 't', token_secret: 's' }),
      etDiaVencido: () => false, sesionActiva: { user: { id: 'u1' } }, pintarArmadoOrden: () => {}, planActivo: () => ({ id: 'PLAN_35', gtcPct: 35, stopPct: null }),
      etCuentaKey: async () => 'KEY', etPost: async (cr, p, body) => { reg.posts.push([p, body]); return { status: 200, data: { PreviewOrderResponse: { PreviewIds: [{ previewId: 77 }] } } }; },
      texto401Ordenes: (m) => m, sb, pintarPreviewOrden: () => {}, bloquearFormOrden: () => {} },
    { consts: ['PREVIEW_SEG', 'PRICE_TYPES'], prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
    M.__setOrd({ pre: { proposito: 'entrada' }, broker: 'etrade', ctx: { rangos: RANGOS, plan: { id: 'PLAN_35', gtcPct: 35, stopPct: null } }, avisos: [], orden: null, previewIds: null });
    return { M, reg };
  }
  for (const sym of ['SPXW', 'spxw']) {
    const { M, reg } = armarPreview(FORM({ symbol: sym }));
    await M.ordenPreview();
    const mz = (reg.inserts[0] && reg.inserts[0].preview && reg.inserts[0].preview._mz) || {};
    igual([mz.semaforo, mz.rango], ['alto', { lo: 400, hi: 600 }], `preview de E*TRADE con «${sym}» a 7.00: semáforo «alto» contra $400–$600 (→ posiciones.fuera_de_rango)`);
    const pr = reg.posts[0] && reg.posts[0][1].orden.Order[0].Instrument[0].Product;
    igual([reg.posts[0] && reg.posts[0][0], pr && pr.symbol, pr && pr.callPut, pr && pr.strikePrice, pr && pr.expiryDay], ['/etrade/orden/preview', 'SPXW', 'CALL', 5800, 18],
      'y la orden que va al BRÓKER sigue siendo SPXW (Product.symbol «SPXW», CALL 5800 del 18)');
    igual(reg.inserts[0] && reg.inserts[0].symbol, 'SPXW', 'y la fila de la bitácora `ordenes` también dice SPXW');
  }
  {
    const { M, reg } = armarPreview(FORM({ limitPrice: '5.00' }));
    await M.ordenPreview();
    igual(reg.inserts[0] && reg.inserts[0].preview._mz.semaforo, 'ok', 'SPXW a 5.00 ($500): semáforo «ok»');
  }
  function armarSchwab(form) {
    const reg = { err: nodo(), btn: nodo({ tagName: 'BUTTON' }), posts: [], inserts: [] };
    const nodos = { '#oErr': reg.err, '#oBtnPrev': reg.btn, '#oGtcAuto': { checked: false } };
    const sb = sbFalso((tabla, cadena) => {
      if (cadena[0][0] === 'insert') { reg.inserts.push(cadena[0][1][0]); return { data: { id: 300 + reg.inserts.length }, error: null }; }
      return { data: [], error: null };
    });
    const M = construir(['ordenPreviewSchwab', 'propositoDe', 'construirOrdenSchwab', 'osiDe', 'semaforoRango', 'filaOrdenSchwab', 'clientOrderIdNuevo', 'swMensajeError',
      'resumenPreviewSchwab', 'totalOrden', 'recortarJson', 'textoBotonPreview'].concat(BASE, V76),
    { $: (s) => nodos[s] || null, swCreds: () => ({ token: 't' }), swVencido: () => false, sesionActiva: { user: { id: 'u1' } }, pintarArmadoOrden: () => {},
      planActivo: () => ({ id: 'PLAN_10', gtcPct: 10, stopPct: 20 }), swCuenta: async () => 'HASH1', localStorage: C.localStorageFalso({ mz_sw_num: '12345678' }),
      swPost: async (p, body) => { reg.posts.push([p, body]); return { status: 200, data: { orderStrategy: { orderBalance: { orderValue: 700, projectedCommission: 1.3 }, orderValidationResult: {} } } }; },
      sb, pintarPreviewOrden: () => {}, bloquearFormOrden: () => {} },
    { consts: ['PREVIEW_SEG', 'SW_K', 'mascaraCuenta', 'num2'], prefijo: 'let _ord = null; let _escriturasBroker = 0; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
    M.__setOrd({ pre: { proposito: 'entrada' }, broker: 'schwab', ctx: { rangos: RANGOS, plan: null }, avisos: [], orden: null, previewIds: null, filaId: null, caduca: 0 });
    return { M, reg, form };
  }
  {
    const { M, reg, form } = armarSchwab(FORM());
    await M.ordenPreviewSchwab(form, [], reg.err, reg.btn);
    const mz = (reg.inserts[0] && reg.inserts[0].preview && reg.inserts[0].preview._mz) || {};
    igual([mz.semaforo, mz.rango], ['alto', { lo: 400, hi: 600 }], 'revisión de Schwab con SPXW a 7.00: semáforo «alto» contra $400–$600');
    const ins = reg.posts[0] && reg.posts[0][1].orden.orderLegCollection[0].instrument;
    igual([ins && ins.symbol, ins && ins.assetType, reg.inserts[0] && reg.inserts[0].symbol], ['SPXW  261218C05800000', 'OPTION', 'SPXW'],
      'y el contrato que va a SCHWAB sigue siendo el OSI de SPXW («SPXW  261218C05800000»), y la bitácora dice SPXW');
  }

  // ════════════════ 6. la cadena: leyenda y marcas (pintarCadena) y el vencimiento (cargarCadena) ════════════════
  {
    const F = armarForm({ oSym: 'SPXW' });
    Object.assign(F.o, { cadenaClave: 'SPXW|2026-12-18', cadenaSym: 'SPXW', cadenaExp: '2026-12-18', cadenaTs: Date.now(), cadenaErr: null, vencs: [],
      cotiz: { last: 5790, bid: 5789.5, ask: 5790.5, estado: 'REALTIME' },
      cadena: { estado: 'REALTIME', filas: [{ strike: 5800, call: { bid: 4.9, ask: 5.1, delta: 0.3 }, put: { bid: 9, ask: 9.4 } }] } });
    F.M.pintarCadena();
    const h = F.nodos['#oCadena'].innerHTML;
    assert(/prima en rango · rango óptimo \$400–\$600 \(tabla academia\)/.test(h), 'la leyenda de la cadena de SPXW: «rango óptimo $400–$600 (tabla academia)»', h);
    assert(/<td class="cel en-rango" onclick="MZ\.cadenaElegir\('CALL',5800/.test(h), 'y la CALL 5800 a 4.90/5.10 ($500) se marca «en rango»', h);
    assert(!/<td class="cel[^"]*en-rango[^"]*" onclick="MZ\.cadenaElegir\('PUT'/.test(h), 'la PUT a 9.00/9.40 ($920) no', h);
    assert(/<b style="color:var\(--tx\)">SPXW<\/b>/.test(h), 'la cadena sigue rotulada SPXW');
  }
  {
    const HOY = '2026-12-14';
    const reg = { lecturas: [], box: nodo(), exp: nodo() };
    const nodos = { '#oCadena': reg.box, '#oExp': reg.exp, '#modalOrden': nodo() };
    const form = { symbol: 'SPXW', tipo: 'CALL', accion: 'compra', strike: '', expiracion: '' };
    const M = construir(['cargarCadena', 'parsearCotizacion', 'parsearVencimientos', 'parsearCadena', 'etError', 'errorCadena401', 'textoErrorCadena',
      'swMensajeError', 'parsearCotizacionSchwab', 'parsearVencimientosSchwab', 'parsearCadenaSchwab'].concat(BASE, V76), {
      $: (s) => nodos[s] || null, leerFormOrden: () => Object.assign({}, form), swCreds: () => null, etCreds: () => ({ token: 't', token_secret: 's' }), swVencido: () => false, etDiaVencido: () => false,
      BROKER_NOMBRE, esc, hoyNY: () => HOY, pintarCadena: () => {}, pintarAvisosOrden: () => {}, setInterval: () => 1,
      etRead: (cr, p, query) => { const d = diferido(); reg.lecturas.push({ path: p, query, d }); return d.promesa; },
      swRead: () => Promise.reject(new Error('no debería ir por Schwab')),
    }, { consts: ['CADENA_STRIKES', 'num2'], prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
    const o = { pre: {}, broker: 'etrade', ctx: { rangos: RANGOS }, orden: null, cadena: null, cadenaSym: null, cadenaExp: null, cadenaClave: '', cadenaTs: 0, cadenaTimer: null, cadenaErr: null, cadenaCargando: false, cadenaGen: 0, cotiz: null, cotizTs: 0, vencs: [] };
    M.__setOrd(o);
    const p = M.cargarCadena(false);
    const contestar = async (i, resp) => { reg.lecturas[i].d.resolver(resp); await respirar(); await respirar(); };
    await contestar(0, { status: 200, data: { QuoteResponse: { QuoteData: [{ All: { lastTrade: 6050, bid: 6049.5, ask: 6050.5 }, quoteStatus: 'REALTIME' }] } } });
    await contestar(1, { status: 200, data: { OptionExpireDateResponse: { ExpirationDate: [{ year: 2026, month: 12, day: 15, expiryType: 'DAILY' }, { year: 2026, month: 12, day: 16, expiryType: 'DAILY' }, { year: 2026, month: 12, day: 18, expiryType: 'WEEKLY' }] } } });
    const q = reg.lecturas[2] && reg.lecturas[2].query;
    igual([reg.lecturas.slice(0, 2).map(l => /quote\/(\w+)\.json/.exec(l.path) ? /quote\/(\w+)\.json/.exec(l.path)[1] : l.query.symbol), q && q.symbol], [['SPXW', 'SPXW'], 'SPXW'],
      'la cotización, los vencimientos y la cadena se piden a E*TRADE con «SPXW» (el símbolo de la cadena no cambia)');
    igual(q && [q.expiryYear, q.expiryMonth, q.expiryDay], [2026, 12, 16], 'sin vencimiento en el formulario, el del rango de SPX (exp 12-16 del worker), no el más cercano (12-15)');
    igual(reg.exp.value, '2026-12-16', 'y #oExp lo muestra');
    if (reg.lecturas[2]) await contestar(2, { status: 200, data: { OptionChainResponse: { OptionPair: [], SelectedED: { year: 2026, month: 12, day: 16 }, quoteType: 'REALTIME' } } });
    await p;
  }

  // ════════════════ 7. registro del fill: abrirFill → cargarRango → evaluar → guardarFill ════════════════
  function armarFill(E) {
    E = Object.assign({ sym: 'SPXW', prima: '7', filas: { SPX: PAYLOAD_SPX } }, E || {});
    const reg = { consultas: [], inserts: [], oyentes: {} };
    const n = {
      '#fSym': nodo({ value: E.sym, addEventListener: (ev, fn) => { reg.oyentes[ev] = fn; } }),
      '#fPrima': nodo({ value: E.prima }), '#fGtc': nodo(), '#fRango': nodo(), '#fErr': nodo(),
      '#fDir': nodo({ value: 'CALL' }), '#fStrike': nodo({ value: '5800' }), '#fExp': nodo({ value: '2026-12-18' }), '#fQty': nodo({ value: '1' }), '#fBr': nodo({ value: 'etrade' }),
    };
    const modal = nodo({ querySelector: (s) => n[s] || null });
    const sb = sbFalso((tabla, cadena) => {
      if (tabla === 'ticker_estado') {
        const eq = cadena.find(c => c[0] === 'eq'); const s = eq ? eq[1][1] : null;
        reg.consultas.push(s);
        return { data: (s && E.filas[s]) ? { payload: E.filas[s] } : null, error: null };
      }
      if (tabla === 'posiciones' && cadena[0][0] === 'insert') { reg.inserts.push(cadena[0][1][0]); return { error: null }; }
      return { data: null, error: null };
    });
    const M = construir(['abrirFill', 'guardarFill'].concat(BASE, V76),
      { document: { createElement: () => modal, body: nodo() }, $: (s) => n[s] || null, sb, TICKERS: ['SPX', 'SPXW', 'TSLA'], setTimeout: () => 0,
        planActivo: () => ({ id: 'PLAN_35', gtcPct: 35, stopPct: null }), corteDe: () => null, gtcLimite: (v) => v * 1.35 + 0.02, fmtPrima: (v) => String(v),
        sesionActiva: { user: { id: 'u1' } }, cerrarModal: () => {}, ruta: () => {} },
      { consts: ['RANGOS_TABLA'] });
    return { M, reg, n };
  }
  for (const sym of ['SPXW', 'spxw']) {
    const { M, reg, n } = armarFill({ sym });
    M.abrirFill({ symbol: 'SPXW' });
    await respirar(); await respirar();
    igual(reg.consultas, ['SPX'], `registro del fill con «${sym}»: ticker_estado se consulta con «SPX» (la fila que publica el worker)`);
    assert(/Rango óptimo <b>\$400–\$600<\/b> · tu prima \$700: <b>FUERA del rango — así se perdió en agosto<\/b>/.test(n['#fRango'].innerHTML) && n['#fRango'].dataset.n === 'alto',
      'y la prima de $700 se juzga contra la tabla de SPX: «FUERA del rango» (alto)', n['#fRango'].innerHTML + ' · ' + n['#fRango'].textContent);
    igual(n['#fSym'].value, sym, 'el símbolo del formulario del fill no se toca');
    await M.guardarFill(null);
    const fila = reg.inserts[0] || {};
    igual([fila.symbol, fila.entrada_semaforo, fila.fuera_de_rango, fila.strike, fila.expiracion], [sym, 'alto', true, 5800, '2026-12-18'],
      `la posición se guarda con el símbolo del formulario («${sym}»), y el veredicto del rango de SPX (alto · fuera_de_rango)`);
  }
  {
    const { M, reg, n } = armarFill({ prima: '5', filas: { SPX: PAYLOAD_SPX, TSLA: { rango_vivo: { lo: 90, hi: 200 } } } });
    M.abrirFill({});
    await respirar(); await respirar();
    assert(/Rango óptimo <b>\$400–\$600<\/b> · tu prima \$500: <b>dentro del rango<\/b>/.test(n['#fRango'].innerHTML) && n['#fRango'].dataset.n === 'ok', 'SPXW a 5.00: «dentro del rango» (ok)', n['#fRango'].innerHTML);
    // Andrés cambia el ticker del fill: el manejador change vuelve a consultar con el normalizado
    n['#fSym'].value = 'TSLA'; reg.oyentes.change(); await respirar(); await respirar();
    igual(reg.consultas, ['SPX', 'TSLA'], 'al cambiar a TSLA se consulta TSLA (los demás símbolos, igual que antes)');
    assert(/Rango óptimo <b>\$100–\$250<\/b> · tu prima \$500: <b>FUERA del rango/.test(n['#fRango'].innerHTML), 'y se juzga contra la tabla de TSLA ($100–$250), no la de SPX', n['#fRango'].innerHTML);
  }
  // v76: (rev jueces) SIN fila del worker (lectura fallida, RLS, el worker aún no la publicó) el registro del fill sigue como en
  // v75: «Rango óptimo: sin dato» y la posición con entrada_semaforo null / fuera_de_rango false, para SPXW y para los demás.
  // spec78 2: solo cambian las búsquedas; juzgar con la tabla sola cambiaba lo que se guarda (Disciplina) para TODOS los símbolos.
  for (const sym of ['SPXW', 'TSLA', 'AAPL', 'SPX']) {
    const { M, reg, n } = armarFill({ sym, prima: '1.50', filas: {} });
    M.abrirFill({});
    await respirar(); await respirar();
    igual(reg.consultas, [sym === 'SPXW' ? 'SPX' : sym], `sin fila del worker (${sym}): se consultó ${sym === 'SPXW' ? 'SPX' : sym} y no hubo`);
    igual([n['#fRango'].textContent, n['#fRango'].dataset.n], ['Rango óptimo: sin dato', ''], `y ${sym} queda «Rango óptimo: sin dato», como en v75 (no se juzga con la tabla sola)`);
    await M.guardarFill(null);
    const fila = reg.inserts[0] || {};
    igual([fila.symbol, fila.entrada_semaforo, fila.fuera_de_rango], [sym, null, false], `la posición de ${sym} se guarda sin veredicto (entrada_semaforo null, fuera_de_rango false): no cuenta en Disciplina`);
  }
  {
    const { M, n } = armarFill({ sym: 'ZZZ', filas: {} });
    M.abrirFill({});
    await respirar(); await respirar();
    igual([n['#fRango'].textContent, n['#fRango'].dataset.n], ['Rango óptimo: sin dato', ''], 'control: sin fila del worker ni tabla, «sin dato» como siempre');
  }

  // ════════════════ 8. barrido del fuente: ninguna búsqueda de rango/tabla con el símbolo crudo ════════════════
  {
    const tabla = [...new Set([...FUENTE.matchAll(/RANGOS_TABLA\[([^\]]+)\]/g)].map(m => m[1]))].sort();
    igual(tabla, ['k', 'normSimboloSenal(sym)'], 'RANGOS_TABLA[...] solo en filaTablaRango (normalizado) y al recorrer sus propias claves (rangosContextoOrden)');
    const ctx = [...new Set([...FUENTE.matchAll(/\brangos\[([^\]]+)\]/g)].map(m => m[1]))].sort();
    igual(ctx, ['e.symbol', 'k'], 'rangos[...] solo al ARMAR el mapa (rangosContextoOrden) y dentro de rangoDeCtx: nadie lo lee con el símbolo crudo');
    assert(!/\.rangos\[/.test(FUENTE), 'ningún «ctx.rangos[símbolo]» suelto');
    const usos = ['textoRangoTarjeta', 'pintarRangoOrden', 'cargarCadena', 'pintarCadena', 'pintarAvisosOrden', 'ordenPreview', 'ordenPreviewSchwab', 'rangosContextoOrden', 'abrirFill', 'olContexto']
      .filter(nm => !/filaTablaRango\(|rangoDeCtx\(/.test(extraer(nm)));
    igual(usos, [], 'cada sitio que busca un rango o una fila de la tabla por símbolo usa filaTablaRango / rangoDeCtx');
    assert(/sb\.from\('ticker_estado'\)\.select\('payload'\)\.eq\('symbol', normSimboloSenal\(sym\.value\)\)/.test(extraer('abrirFill')), 'el registro del fill consulta ticker_estado con el símbolo normalizado');
    // lo que NO debe cambiar: el símbolo de la orden, de la cadena y del contrato
    assert(/symbol: g\('fSym'\)/.test(extraer('guardarFill')) && /const sym = String\(f\.symbol \|\| ''\)\.trim\(\)\.toUpperCase\(\);/.test(extraer('construirOrden'))
      && /symbol: osiDe\(sym, f\.expiracion, f\.strike, f\.tipo\)/.test(extraer('construirOrdenSchwab')) && /const sym = f\.symbol;/.test(extraer('cargarCadena')),
    'guardarFill, construirOrden, construirOrdenSchwab y cargarCadena siguen usando el símbolo tal cual (sin normalizar)');
  }

  // ════════════════ 9. el módulo entero carga · la versión v76 ════════════════
  {
    const W = C.cargarModuloEntero({ src: './app/main.js?v=76' });
    assert(W.cargo, 'app/main.js entero se evalúa en el DOM de juguete', W.error);
    const fs = require('fs'), raiz = path.join(path.dirname(process.argv[2]), '..');
    let INDEX = '', SW = '';
    try { INDEX = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8'); SW = fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8'); } catch (_) {}
    assert(/config\.js\?v=76"/.test(INDEX) && /app\/main\.js\?v=76"/.test(INDEX) && /const VER = 'mesa2-v65';/.test(SW), 'la versión es la v76 (index ?v=76 en config.js y app/main.js, sw mesa2-v65)');
  }
  C.resumen();
})().catch(e => { C.falla('excepción inesperada', String(e && e.stack || e)); C.resumen(); });
