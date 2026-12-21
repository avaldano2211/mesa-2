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
    10. (spec78 7) SPXW tampoco es «regla rota» por ser SPXW: avisosOrden compara el catálogo (TICKERS) y la compañía de hoy
        (Plan 10 %) NORMALIZADOS (simboloEnLista / mismoSimbolo): sin «SPXW no está en tus N tickers» ni «hoy operas SPX, no
        SPXW» → sin «Entiendo, rompo la regla» y ordenes.overrides vacío; con foco TSLA o con ZZZZ el aviso sigue (nombrando el
        símbolo tal cual); Disciplina (reglasRotas) no juzga catálogo ni compañía; la orden al bróker y la bitácora, SPXW.
        Contra el main.js de wip-v76 456557f (sin simboloEnLista/mismoSimbolo) se construye igual y FALLA por lo que avisa.
        v76 (rev jueces): el CUPO del día. unirOperaciones casa en una 2ª pasada (mismoSimbolo, solo sin pareja exacta) la «SPX»
        anotada a mano con la «SPXW» del bróker (y al revés): UNA operación en Disciplina («Plan del día 1 / 1», sin Excedente),
        el Copiloto y la orden siguiente («2ª», no «3ª»), y el dinero una vez. Contra 6990a80 FALLA (contaba dos)
   Funciones REALES del fuente con dependencias falsas (casa_pruebas.js). Contra el main.js de v75 (2bd17ff) las pruebas se
   construyen igual (sin filaTablaRango/rangoDeCtx) y FALLAN por comportamiento.
   Uso: node test_spxw.js mesa-2-app/app/main.js */
'use strict';
const path = require('path');
const C = require(path.join(__dirname, 'casa_pruebas.js'))(process.argv[2], 'test_spxw.js');
const { FUENTE, assert, igual, construir, extraer, esc, nodo, sbFalso, respirar, diferido, BROKER_NOMBRE } = C;

const tiene = (n) => { try { extraer(n); return true; } catch (_) { return false; } };
const V76 = tiene('filaTablaRango') ? ['filaTablaRango', 'rangoDeCtx'] : [];   // sin el arreglo (v75) la suite corre igual y falla por lo que hace
// v76 (spec78 7): el catálogo y la compañía de hoy se comparan normalizados (sin ellas, 456557f, la suite corre igual y falla)
const V76S = ['simboloEnLista', 'mismoSimbolo'].filter(tiene);
const BASE = ['normSimboloSenal', 'rangoValido', 'componerRango'];
const V79_F = ['subyacenteSchwab', 'raizContratoSchwab', 'simboloAccionBroker', 'desOsi', 'subyacenteEtrade', 'raizContratoEtrade', 'simboloOpcionEtrade', 'claveContrato', 'parsearCotizacionesEtrade', 'markDeCotizacion'].filter(tiene);   // v80: spec82   // v79: spec81 (cadena de Schwab)
const V79_C = /\nconst INDICES_VIVO = /.test(C.FUENTE) ? ['INDICES_VIVO'] : [];
const V80 = ['mensualAmDeOrden'].filter(tiene);   // v80 (spec82 C1): pintarAvisosOrden la llama (cableado; no cambia ninguna aserción)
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
    const M = construir(['spreadAlto', 'pintarRangoOrden', 'pintarAvisosOrden', 'pintarCadena', 'leerFormOrden', 'textoRangoOrden', 'bandaDelDia', 'avisosOrden', 'semaforoRango',
      'enRangoCadena', 'spreadPct'].concat(BASE, V76, V76S, V80),
    { $: (s) => nodos[s] || null, esc, BROKER_NOMBRE, fmtFechaNY, usd: C.usd, diaSemanaNY: () => 1, horaNY: () => '10:31', pintarContraOrden: () => {}, spreadDeForm: () => null, fueraVentanaNY: () => false },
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
      'swMensajeError', 'parsearCotizacionSchwab', 'parsearVencimientosSchwab', 'parsearCadenaSchwab'].concat(BASE, V76, V79_F), {
      $: (s) => nodos[s] || null, leerFormOrden: () => Object.assign({}, form), swCreds: () => null, etCreds: () => ({ token: 't', token_secret: 's' }), swVencido: () => false, etDiaVencido: () => false,
      BROKER_NOMBRE, esc, hoyNY: () => HOY, pintarCadena: () => {}, pintarAvisosOrden: () => {}, setInterval: () => 1,
      etRead: (cr, p, query) => { const d = diferido(); reg.lecturas.push({ path: p, query, d }); return d.promesa; },
      swRead: () => Promise.reject(new Error('no debería ir por Schwab')),
    }, { consts: ['CADENA_STRIKES', 'num2'].concat(V79_C), prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
    const o = { pre: {}, broker: 'etrade', ctx: { rangos: RANGOS }, orden: null, cadena: null, cadenaSym: null, cadenaExp: null, cadenaClave: '', cadenaTs: 0, cadenaTimer: null, cadenaErr: null, cadenaCargando: false, cadenaGen: 0, cotiz: null, cotizTs: 0, vencs: [] };
    M.__setOrd(o);
    const p = M.cargarCadena(false);
    const contestar = async (i, resp) => { reg.lecturas[i].d.resolver(resp); await respirar(); await respirar(); };
    await contestar(0, { status: 200, data: { QuoteResponse: { QuoteData: [{ All: { lastTrade: 6050, bid: 6049.5, ask: 6050.5 }, quoteStatus: 'REALTIME' }] } } });
    await contestar(1, { status: 200, data: { OptionExpireDateResponse: { ExpirationDate: [{ year: 2026, month: 12, day: 15, expiryType: 'DAILY' }, { year: 2026, month: 12, day: 16, expiryType: 'DAILY' }, { year: 2026, month: 12, day: 18, expiryType: 'WEEKLY' }] } } });
    const q = reg.lecturas[2] && reg.lecturas[2].query;
    igual([reg.lecturas.slice(0, 2).map(l => /quote\/(\w+)\.json/.exec(l.path) ? /quote\/(\w+)\.json/.exec(l.path)[1] : l.query.symbol), q && q.symbol], [['SPX', 'SPX'], 'SPX'],
      'v80 (spec82): la cotización, los vencimientos y la cadena de «SPXW» se piden a E*TRADE con «SPX» (con «SPXW» E*TRADE dice «invalid symbol»)');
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

  // ════════════════ 10. (spec78 7) SPXW tampoco es «regla rota» por ser SPXW ════════════════
  // El catálogo de Andrés tiene SPX (12-dic: TSLA/QQQ/SPX/MSFT/AMD reactivados) y la compañía de hoy del Plan 10 % se elige de
  // él (elegirFoco). Una entrada en las semanales/0DTE del índice se escribe «SPXW»: hasta 456557f avisosOrden comparaba con el
  // símbolo crudo y salían «SPXW no está en tus N tickers» y «Plan 10%: hoy operas SPX, no SPXW», que piden «Entiendo, rompo
  // la regla» y quedan en ordenes.overrides.
  const CAT = ['AAPL', 'TSLA', 'SPX', 'QQQ'];
  {
    if (V76S.length === 2) {
      const H = construir(['simboloEnLista', 'mismoSimbolo', 'normSimboloSenal']);
      igual([H.simboloEnLista('SPXW', CAT), H.simboloEnLista('spxw', CAT), H.simboloEnLista(' SPXW ', CAT), H.simboloEnLista('SPX', CAT), H.simboloEnLista('tsla', CAT)], [true, true, true, true, true],
        'simboloEnLista: SPXW, spxw y « SPXW » están en un catálogo con SPX (y SPX, y tsla en minúsculas)');
      igual([H.simboloEnLista('SPX', ['SPXW']), H.simboloEnLista('SPXW', ['spxw'])], [true, true], 'normaliza los DOS lados: un catálogo con «SPXW» también acepta SPX');
      igual([H.simboloEnLista('ZZZZ', CAT), H.simboloEnLista('SPXW', ['AAPL', 'TSLA', 'NVDA', 'SPY', 'META']), H.simboloEnLista('NDXP', ['NDX']), H.simboloEnLista('', CAT), H.simboloEnLista(null, CAT), H.simboloEnLista('SPX', null), H.simboloEnLista('SPX', [])],
        [false, false, false, false, false, false, false], 'fuera: ZZZZ, SPXW sin SPX en el catálogo, NDXP (solo SPXW = SPX), sin símbolo o sin lista');
      igual([H.mismoSimbolo('SPXW', 'SPX'), H.mismoSimbolo('spxw', 'SPX'), H.mismoSimbolo('SPX', 'SPXW'), H.mismoSimbolo('TSLA', 'tsla')], [true, true, true, true], 'mismoSimbolo: SPXW = SPX (en los dos sentidos, en minúsculas)');
      igual([H.mismoSimbolo('SPXW', 'TSLA'), H.mismoSimbolo('', ''), H.mismoSimbolo(null, null), H.mismoSimbolo('SPX', null), H.mismoSimbolo(null, 'SPX')], [false, false, false, false, false], 'distintos, o vacíos: nunca iguales');
    } else {
      C.falla('no existen simboloEnLista / mismoSimbolo en el fuente (spec78 7: catálogo y compañía de hoy con SPXW = SPX)');
    }
  }
  {
    const A = construir(['spreadAlto', 'avisosOrden', 'semaforoRango', 'requiereOverride'].concat(BASE, V76S), { usd: C.usd, TICKERS: CAT },
      { consts: ['PLANES', 'OPS_SEMANA', 'TAMANO_PCT', 'SPREAD_MAX_PCT'] });
    const P35 = A.PLANES.PLAN_35, P10 = A.PLANES.PLAN_10;
    const f = (x) => Object.assign({ symbol: 'SPXW', tipo: 'CALL', accion: 'compra', strike: 5800, expiracion: '2026-12-18', cantidad: 1, priceType: 'LIMIT', limitPrice: 5, orderTerm: 'DAY' }, x || {});
    ['SPXW', 'spxw', ' SPXW '].forEach(sym => {
      igual(A.avisosOrden(f({ symbol: sym }), { plan: P35 }), [], `Plan 35, catálogo con SPX, compra «${sym}»: sin «no está en tus 4 tickers» (nada que romper)`);
      igual(A.avisosOrden(f({ symbol: sym }), { plan: P10, focoHoy: 'SPX', opsHoy: 0 }), [], `Plan 10 con SPX de compañía de hoy, compra «${sym}»: sin aviso de catálogo ni de compañía`);
    });
    igual(A.requiereOverride(A.avisosOrden(f(), { plan: P10, focoHoy: 'SPX' })), false, 'y por lo tanto no pide «Entiendo, rompo la regla»');
    // lo que SÍ es regla rota sigue avisando, y nombra el símbolo tal cual (SPXW, no SPX)
    igual(A.avisosOrden(f(), { plan: P10, focoHoy: 'TSLA' }), ['Plan 10%: hoy operas TSLA, no SPXW'], 'Plan 10 con TSLA de compañía de hoy y orden SPXW: el aviso SIGUE y dice «no SPXW»');
    igual(A.avisosOrden(f({ symbol: 'spxw' }), { plan: P10, focoHoy: 'TSLA' }), ['Plan 10%: hoy operas TSLA, no SPXW'], '…también tecleado en minúsculas (el aviso, en mayúsculas como siempre)');
    igual(A.avisosOrden(f(), { plan: P10, focoHoy: null }), ['Plan 10%: elige la compañía de hoy en el Copiloto'], 'Plan 10 sin compañía elegida: el aviso de siempre');
    igual(A.avisosOrden(f({ symbol: 'ZZZZ' }), { plan: P35 }), ['ZZZZ no está en tus 4 tickers (AAPL, TSLA, SPX, QQQ)'], 'ZZZZ (fuera del catálogo): el aviso de catálogo SIGUE');
    igual(A.avisosOrden(f({ symbol: 'ZZZZ' }), { plan: P10, focoHoy: 'SPX' }), ['ZZZZ no está en tus 4 tickers (AAPL, TSLA, SPX, QQQ)', 'Plan 10%: hoy operas SPX, no ZZZZ'], 'ZZZZ con SPX de compañía: catálogo Y compañía');
    igual(A.avisosOrden(f({ symbol: 'NDXP' }), { plan: P35 }), ['NDXP no está en tus 4 tickers (AAPL, TSLA, SPX, QQQ)'], 'NDXP no se traduce (solo SPXW = SPX): sigue fuera');
    igual([A.avisosOrden(f({ symbol: 'SPX' }), { plan: P10, focoHoy: 'SPX' }), A.avisosOrden(f({ symbol: 'TSLA' }), { plan: P10, focoHoy: 'TSLA' })], [[], []], 'control: SPX con SPX y TSLA con TSLA, sin avisos (como siempre)');
    igual(A.avisosOrden(f({ symbol: 'AAPL' }), { plan: P10, focoHoy: 'TSLA' }), ['Plan 10%: hoy operas TSLA, no AAPL'], 'control: AAPL con TSLA de compañía, el aviso de siempre');
    // v76 (rev jueces): la normalización no «tapa» la compañía cuando SPX es el foco y la orden es de OTRA compañía
    igual(A.avisosOrden(f({ symbol: 'TSLA' }), { plan: P10, focoHoy: 'SPX' }), ['Plan 10%: hoy operas SPX, no TSLA'], 'orden TSLA con SPX de compañía de hoy: el aviso SIGUE («hoy operas SPX, no TSLA»)');
    igual(A.requiereOverride(A.avisosOrden(f({ symbol: 'TSLA' }), { plan: P10, focoHoy: 'SPX' })), true, '…y pide «Entiendo, rompo la regla» (regla rota de verdad)');
    igual(A.avisosOrden(f({ symbol: 'SPXW', accion: 'venta' }), { plan: P10, focoHoy: 'TSLA', posicionId: 9 }), [], 'la SALIDA de una SPXW abierta no avisa (como siempre)');
    // el resto de las reglas no cambia para SPXW: el cupo del día y el rango (con el rango de SPX)
    igual(A.avisosOrden(f(), { plan: P10, focoHoy: 'SPX', opsHoy: 1 }), ['Sería la 2ª operación del día (plan: 1 al día)'], 'SPXW con SPX de compañía y ya una operación hoy: SOLO el cupo del día (regla de verdad)');
    igual(A.avisosOrden(f({ limitPrice: 7 }), { plan: P10, focoHoy: 'SPX', rango: { lo: 400, hi: 600 } }), ['Prima $700 FUERA del rango óptimo $400–$600 — así se perdió en agosto'], 'SPXW a 7.00 con SPX de compañía: SOLO el rango (el de SPX)');
    // con el catálogo de respaldo (sin SPX) SPXW sí está fuera, y el aviso nombra SPXW
    const R = construir(['spreadAlto', 'avisosOrden', 'semaforoRango', 'requiereOverride'].concat(BASE, V76S), { usd: C.usd }, { consts: ['PLANES', 'TICKERS', 'OPS_SEMANA', 'TAMANO_PCT', 'SPREAD_MAX_PCT'] });
    igual(R.avisosOrden(f(), { plan: R.PLANES.PLAN_35 }), ['SPXW no está en tus 5 tickers (AAPL, TSLA, NVDA, SPY, META)'], 'catálogo de respaldo (sin SPX): «SPXW no está en tus 5 tickers» sigue, con SPXW tal cual');
  }

  // ---- de punta a punta: el formulario (pintarAvisosOrden) y la vista previa (ordenPreview → ordenes.overrides) ----
  function armarAvisosPreview(E) {
    E = Object.assign({ sym: 'SPXW', precio: '5.00', foco: 'SPX', broker: 'etrade', override: false, plan: 'PLAN_10', tickers: CAT }, E || {});
    const reg = { posts: [], inserts: [], schwab: [] };
    const campos = { oSym: E.sym, oTipo: 'CALL', oAcc: 'compra', oStrike: '5800', oExp: '2026-12-18', oQty: '1', oTerm: 'DAY', oPt: 'LIMIT', oPrecio: E.precio };
    const nodos = { '#oAvisos': nodo(), '#oContra': nodo(), '#oErr': nodo(), '#oBtnPrev': nodo({ tagName: 'BUTTON' }), '#oOverride': { checked: E.override }, '#oGtcAuto': { checked: true } };
    Object.keys(campos).forEach(k => { nodos['#' + k] = nodo({ value: campos[k] }); });
    const sb = sbFalso((tabla, cadena) => {
      if (cadena[0][0] === 'insert') { reg.inserts.push(cadena[0][1][0]); return { data: { id: 500 + reg.inserts.length }, error: null }; }
      return { data: [], error: null };
    });
    const M = construir(['spreadAlto', 'ordenPreview', 'pintarAvisosOrden', 'avisosOrden', 'leerFormOrden', 'validarOrden', 'requiereOverride', 'propositoDe', 'construirOrden', 'clientOrderIdNuevo',
      'semaforoRango', 'mensajeError', 'etError', 'filaOrdenDe', 'recortarJson', 'textoBotonPreview'].concat(BASE, V76, V76S, V80),
    { $: (q) => nodos[q] || null, esc, usd: C.usd, BROKER_NOMBRE, TICKERS: E.tickers, pintarContraOrden: () => {}, spreadDeForm: () => null, fueraVentanaNY: () => false,
      ordenPreviewSchwab: async (f, av) => { reg.schwab.push({ symbol: f.symbol, av }); }, etCreds: () => ({ token: 't', token_secret: 's' }), etDiaVencido: () => false,
      sesionActiva: { user: { id: 'u1' } }, pintarArmadoOrden: () => {}, planActivo: () => ({ id: E.plan }), etCuentaKey: async () => 'KEY',
      etPost: async (cr, p, body) => { reg.posts.push([p, body]); return { status: 200, data: { PreviewOrderResponse: { PreviewIds: [{ previewId: 88 }] } } }; },
      texto401Ordenes: (m) => m, sb, pintarPreviewOrden: () => {}, bloquearFormOrden: () => {} },
    { consts: ['PREVIEW_SEG', 'PRICE_TYPES', 'PLANES', 'OPS_SEMANA', 'TAMANO_PCT', 'SPREAD_MAX_PCT'], prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
    const plan = M.PLANES[E.plan];
    const o = { pre: { proposito: 'entrada' }, broker: E.broker, avisos: [], orden: null, previewIds: null,
      ctx: { rangos: RANGOS, opsSemana: 0, opsHoy: 0, saldo: 0, saldoBroker: null, antes1030: false, plan, focoHoy: E.foco, expHoyTras1030: null } };
    M.__setOrd(o);
    return { M, reg, nodos, o };
  }
  for (const sym of ['SPXW', 'spxw']) {
    const { M, reg, nodos, o } = armarAvisosPreview({ sym });
    M.pintarAvisosOrden();
    igual([o.avisos, nodos['#oAvisos'].innerHTML], [[], ''], `formulario: «${sym}» con SPX en el catálogo y de compañía de hoy (Plan 10) → caja de avisos vacía (sin «Entiendo, rompo la regla»)`);
    await M.ordenPreview();
    igual(nodos['#oErr'].textContent, '', 'la vista previa NO se frena por «Hay avisos de doctrina» (sin marcar el override)');
    const fila = reg.inserts[0] || {};
    igual([fila.overrides, fila.symbol, fila.estado], [[], 'SPXW', 'preview'], 'ordenes: overrides VACÍO (nada que cuente como regla rota) y la bitácora dice SPXW');
    const pr = reg.posts[0] && reg.posts[0][1].orden.Order[0].Instrument[0].Product;
    igual([pr && pr.symbol, pr && pr.callPut, pr && pr.strikePrice], ['SPXW', 'CALL', 5800], 'y lo que va al BRÓKER sigue siendo SPXW (Product.symbol)');
  }
  {
    const { M, reg, nodos, o } = armarAvisosPreview({ broker: 'schwab' });
    await M.ordenPreview();
    igual([nodos['#oErr'].textContent, reg.schwab.map(x => [x.symbol, x.av])], ['', [['SPXW', []]]], 'por Schwab: ordenPreviewSchwab recibe SPXW con avisos vacíos (overrides: av = [])');
    igual(o.avisos, [], 'sin avisos');
  }
  {
    // foco TSLA: la regla de la compañía SÍ se rompe con SPXW → pide el override; marcado, queda anotado nombrando SPXW
    const A1 = armarAvisosPreview({ foco: 'TSLA' });
    await A1.M.ordenPreview();
    igual([A1.nodos['#oErr'].textContent, A1.reg.inserts.length, A1.reg.posts.length], ['Hay avisos de doctrina: marca «Entiendo, rompo la regla» para seguir, o corrige la orden.', 0, 0],
      'foco TSLA y orden SPXW sin marcar el override: se frena (nada al bróker ni a la bitácora)');
    assert(/Plan 10%: hoy operas TSLA, no SPXW/.test(A1.nodos['#oAvisos'].innerHTML) && /Entiendo, rompo la regla/.test(A1.nodos['#oAvisos'].innerHTML), 'y la caja lo dice nombrando SPXW', A1.nodos['#oAvisos'].innerHTML);
    const A2 = armarAvisosPreview({ foco: 'TSLA', override: true });
    await A2.M.ordenPreview();
    igual([(A2.reg.inserts[0] || {}).overrides, (A2.reg.inserts[0] || {}).symbol], [['Plan 10%: hoy operas TSLA, no SPXW'], 'SPXW'], 'con el override marcado: ordenes.overrides = [«Plan 10%: hoy operas TSLA, no SPXW»] (una regla rota de verdad)');
    const Z = armarAvisosPreview({ sym: 'ZZZZ', override: true });
    await Z.M.ordenPreview();
    igual((Z.reg.inserts[0] || {}).overrides, ['ZZZZ no está en tus 4 tickers (AAPL, TSLA, SPX, QQQ)', 'Plan 10%: hoy operas SPX, no ZZZZ'], 'ZZZZ: catálogo y compañía quedan anotados como siempre');
  }

  // ---- Disciplina: reglasRotas no juzga catálogo ni compañía; ordenes.overrides solo decide el «FUERA del rango» ----
  {
    const R = construir(['reglasRotas', 'planDePct', 'fmtFechaNY'], { usd: C.usd }, { consts: ['PLANES', 'TAMANO_PCT'] });
    const op = (x) => Object.assign({ symbol: 'SPXW', direccion: 'CALL', strike: 5800, abierta_at: '2026-12-14T14:40:00Z', abierta_fecha_ny: '2026-12-14', contratos: 1, prima_fill: 5, estado: 'cerrada',
      resultado_usd: 50, broker: 'etrade', _fuente: 'etrade', plan_pct: 10, stop_pct: 20, entrada_semaforo: 'ok', fuera_de_rango: false }, x || {});
    igual(R.reglasRotas([op()], 50000, { etrade: 50000 }), [], 'una SPXW del Plan 10 (una al día, en rango, tamaño dentro, sin corte que exigir): Disciplina no marca NADA');
    igual(R.reglasRotas([op({ symbol: 'spxw' }), op({ symbol: 'SPX', abierta_fecha_ny: '2026-12-15', abierta_at: '2026-12-15T14:40:00Z' })], 50000, { etrade: 50000 }), [], '…ni con spxw, ni una SPX al día siguiente');
    const dos = R.reglasRotas([op(), op({ abierta_at: '2026-12-14T15:10:00Z', resultado_usd: -20 })], 50000, { etrade: 50000 });
    igual(dos.map(r => r.regla), ['2 operaciones ese día (plan: 1 al día)'], 'control: dos SPXW el mismo día con el Plan 10 rompen el CUPO (regla de verdad), nada de catálogo ni compañía');
    const todo = R.reglasRotas([op(), op({ abierta_at: '2026-12-14T15:10:00Z', fuera_de_rango: true, prima_fill: 40, contratos: 20, resultado_usd: -900 })], 50000, { etrade: 50000 }).map(r => r.regla + ' · ' + r.det).join('\n');
    assert(!/no está en tus|tickers|catálogo|compañía|hoy operas/i.test(todo), 'ninguna regla de Disciplina habla de catálogo ni de compañía de hoy', todo);
    // en el fuente: Disciplina no lee el catálogo, la compañía ni ordenes.overrides; el único lector de overrides que decide algo es
    // la posición que nace de una orden ejecutada, y solo mira «FUERA del rango» (catálogo/compañía jamás la marcan fuera de rango)
    igual(['reglasRotas', 'vistaDisciplina'].filter(n => /TICKERS\.includes|simboloEnLista|focoDeHoy|focoHoy|overrides/.test(extraer(n))), [], 'reglasRotas y vistaDisciplina no comparan con el catálogo ni la compañía ni leen overrides');
    const CODIGO = FUENTE.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');   // sin las líneas de comentario
    const lectores = CODIGO.split('\n').filter(l => /\.overrides\b/.test(l)).map(l => l.trim());
    igual(lectores.length, 2, 'dos líneas leen .overrides en todo el código', JSON.stringify(lectores));
    assert(lectores.every(l => /Array\.isArray\(o\.overrides\) \? o\.overrides : \[\]|\(loc\.overrides \|\| \[\]\)\.some\(t => \/FUERA del rango\/\.test\(String\(t\)\)\)/.test(l)),
      'y son la tarjeta de la orden (pinta «override: …») y la posición de una compra ejecutada (solo «FUERA del rango» → alto)', JSON.stringify(lectores));
    // spec78 7.3: los overrides ya guardados no se reescriben (solo se escriben al insertar la orden: append-only de hecho)
    const escrituras = [...CODIGO.matchAll(/\boverrides:\s*([^,}\s]+)/g)].map(m => m[1]);
    igual([escrituras.length, [...new Set(escrituras)]], [3, ['av']], 'overrides solo se escribe como «overrides: av» al INSERTAR la orden (E*TRADE preview/rechazada y Schwab): nunca se actualiza');
    assert(!/\.update\(\{[^)]*overrides/.test(CODIGO), 'ningún .update({… overrides …}): lo ya guardado no se toca');
  }

  // ---- v76 (rev jueces) · el CUPO del día: la SPX anotada a mano y la SPXW del bróker son UNA operación (unirOperaciones) ----
  // El registro a mano (abrirFill) solo ofrece el catálogo: una SPXW se anota «SPX». El bróker la trae «SPXW». Hasta 6990a80
  // unirOperaciones comparaba el símbolo crudo, no las casaba y la misma operación contaba dos veces: Disciplina «Plan del día
  // 2 / 1» con «Excedente: 1 op más allá de la 1ª de hoy (SPXW CALL)», el Copiloto 2/1 y la orden siguiente «Sería la 3ª».
  {
    const HOY = '2026-12-14';
    const NOMB_U = ['unirOperaciones', 'filasEtradeVigentes', 'instanteVencimiento', 'filasMoomooVencimiento', 'filasMoomooNetas', 'filasSchwabVencimiento', 'vencimientoMoomoo', 'fillsEtradeVigentes', 'normSimboloSenal']
      .concat(V76S.filter(n => n === 'mismoSimbolo'));
    const U = construir(NOMB_U, { ymdNY: C.ymdNY });
    const copia = (x) => JSON.parse(JSON.stringify(x));
    const MAN = { id: 1, symbol: 'SPX', direccion: 'CALL', strike: 5800, expiracion: '2026-12-18', contratos: 1, prima_fill: 5, estado: 'cerrada', broker: 'tasty',
      abierta_at: '2026-12-14T14:40:00Z', abierta_fecha_ny: HOY, cerrada_at: '2026-12-14T15:00:00Z', plan_pct: 10, stop_pct: 20, resultado_usd: 50, prima_salida: 5.5,
      entrada_semaforo: 'ok', fuera_de_rango: false };
    const BT = { broker: 'tasty', symbol: 'SPXW', direccion: 'CALL', strike: 5800, expiracion: '2026-12-18', contratos: 1, prima_fill: 5, prima_salida: 5.5, resultado_usd: 50,
      abierta_at: '2026-12-14T14:40:05Z', cerrada_at: '2026-12-14T15:00:00Z', clave_ext: 'x1' };
    const r1 = U.unirOperaciones(copia([MAN]), copia([BT]));
    const o1 = r1.ops[0] || {};
    igual([r1.ops.length, r1.fusionadas, o1._fuente, o1.symbol, o1._manual_id, o1.plan_pct, o1.stop_pct, o1.entrada_semaforo, o1.resultado_usd], [1, 1, 'tasty', 'SPXW', 1, 10, 20, 'ok', 50],
      'unirOperaciones: «SPX» a mano + «SPXW» de tasty (mismo contrato, día y bróker) = UNA operación; el grupo del bróker conserva SPXW y recibe el plan de la ficha');
    igual(r1.ops.reduce((s, o) => s + (Number(o.resultado_usd) || 0), 0), 50, '…y el dinero cuenta una vez ($50, no $100)');
    const r2 = U.unirOperaciones(copia([{ ...MAN, symbol: 'SPXW' }]), copia([{ ...BT, symbol: 'SPX' }]));
    igual([r2.ops.length, r2.fusionadas, (r2.ops[0] || {}).symbol], [1, 1, 'SPX'], 'al revés (posición «SPXW» del formulario, bróker que trae «SPX»): también UNA, con el símbolo del bróker');
    const r3 = U.unirOperaciones(copia([MAN]), copia([{ ...BT, symbol: 'SPX', clave_ext: 'm' }, BT]));
    igual([r3.ops.length, r3.fusionadas, r3.ops.filter(o => o._manual_id === 1).map(o => o.symbol)], [2, 1, ['SPX']],
      'con «SPX» Y «SPXW» del bróker ese día, la ficha «SPX» casa con la SPX EXACTA (1ª pasada) y la SPXW queda como otra operación');
    const r4 = U.unirOperaciones(copia([MAN, { ...MAN, id: 2, abierta_at: '2026-12-14T14:41:00Z' }]), copia([BT]));
    igual([r4.ops.length, r4.fusionadas], [2, 1], 'dos fichas «SPX» y una sola SPXW del bróker: casa UNA (la otra queda a mano, como siempre)');
    const r5 = U.unirOperaciones(copia([{ ...MAN, id: 2 }, { ...MAN, symbol: 'SPXW' }]), copia([BT]));
    igual([r5.ops.length, r5.ops.filter(o => o._manual_id === 1).length, r5.ops.filter(o => o._fuente === 'manual').map(o => [o.id, o.symbol])], [2, 1, [[2, 'SPX']]],
      'una ficha «SPX» y otra «SPXW» (exacta, DESPUÉS en la lista) con la misma SPXW del bróker: la EXACTA gana (no se la lleva la normalizada que venía antes)');
    // lo que NO es la misma operación sigue aparte
    const aparte = [['otro bróker', { broker: 'moomoo' }], ['otro strike', { strike: 5810 }], ['otra expiración', { expiracion: '2026-12-19' }], ['otra dirección', { direccion: 'PUT' }],
      ['otro día', { abierta_at: '2026-12-15T14:40:05Z' }], ['otro subyacente (NDXP)', { symbol: 'NDXP' }]];
    aparte.forEach(([qué, x]) => { const r = U.unirOperaciones(copia([MAN]), copia([{ ...BT, ...x }])); igual([r.ops.length, r.fusionadas], [2, 0], `«SPX» a mano y la del bróker con ${qué}: DOS operaciones (no se casan)`); });
    const r6 = U.unirOperaciones(copia([{ ...MAN, symbol: 'TSLA', strike: 400 }]), copia([{ ...BT, symbol: 'TSLA', strike: 400 }]));
    igual([r6.ops.length, r6.fusionadas, (r6.ops[0] || {}).symbol], [1, 1, 'TSLA'], 'control: TSLA a mano y TSLA del bróker, una (como siempre)');

    // el Copiloto (tarjetaPlanDia) y el cupo de la orden siguiente (opsHoy de cargarCtxOrden) cuentan sobre lo mismo
    const F = construir(['focoDeHoy', 'tarjetaPlanDia', 'gtcLimite'], { esc, usd: C.usd, TICKERS: CAT }, { consts: ['PLANES'] });
    const tarjeta = F.tarjetaPlanDia(F.PLANES.PLAN_10, r1.ops, HOY, { symbol_foco: 'SPX', foco_fecha: HOY });
    assert(/>1 \/ 1</.test(tarjeta) && !/>2 \/ 1</.test(tarjeta), 'Copiloto: «Plan del día 1 / 1» (no 2 / 1)', (/\d+ \/ \d+/.exec(tarjeta) || [''])[0]);
    const opsHoy = r1.ops.filter(p => (p.abierta_fecha_ny || '') === HOY).length;
    const A = construir(['spreadAlto', 'avisosOrden', 'semaforoRango', 'requiereOverride'].concat(BASE, V76S), { usd: C.usd, TICKERS: CAT }, { consts: ['PLANES', 'OPS_SEMANA', 'TAMANO_PCT', 'SPREAD_MAX_PCT'] });
    igual(A.avisosOrden({ symbol: 'SPXW', tipo: 'CALL', accion: 'compra', strike: 5800, expiracion: '2026-12-18', cantidad: 1, priceType: 'LIMIT', limitPrice: 5, orderTerm: 'DAY' },
      { plan: A.PLANES.PLAN_10, focoHoy: 'SPX', opsHoy }), ['Sería la 2ª operación del día (plan: 1 al día)'], 'la orden siguiente: «Sería la 2ª operación del día» (no la 3ª)');

    // Disciplina de punta a punta (vistaDisciplina con un Supabase falso): «Plan del día 1 / 1» y sin «Excedente»
    const disciplina = async (posiciones, trades) => {
      const vista = nodo();
      const sb = sbFalso((tabla) => ({ posiciones: { data: posiciones }, broker_trades: { data: trades }, cuenta_snapshots: { data: [] }, ordenes: { data: [] } }[tabla] || { data: [] }));
      const M = construir(['vistaDisciplina', 'leerBrokerTradesTodos', 'cerradasDesde', 'reglasRotas', 'planDePct', 'fmtFechaNY', 'planActivo', 'planFilaCache', 'planUid'].concat(NOMB_U), {
        libroParaUnir: async () => null, sb, $: () => vista, cargarPlanUsuario: async () => null, sesionActiva: { user: { id: 'u1' } },
        localStorage: { getItem: () => JSON.stringify({ user_id: 'u1', plan: 'PLAN_10' }), setItem() {}, removeItem() {} },
        inicioPeriodo: () => '2026-12-01', lunesNY: () => HOY, hoyNY: () => HOY, nombreMesNY: () => 'diciembre', BROKER_NOMBRE, usd: C.usd, esc, ymdNY: C.ymdNY,
      }, { consts: ['PLANES', 'TICKERS', 'OPS_SEMANA', 'TAMANO_PCT', 'PLAN_K', '_plan'] });
      await M.vistaDisciplina();
      const h = vista.innerHTML.replace(/\s+/g, ' ');
      return { cupo: (/Plan del día<\/h3>.*?>(\d+ \/ \d+)</.exec(h) || [])[1] || null, excedente: /Excedente:/.test(h) };
    };
    igual(await disciplina(copia([MAN]), copia([BT])), { cupo: '1 / 1', excedente: false }, 'Disciplina: «SPX» a mano + «SPXW» del bróker → «Plan del día 1 / 1», sin «Excedente … (SPXW CALL)»');
    igual(await disciplina(copia([{ ...MAN, symbol: 'SPXW' }]), copia([BT])), { cupo: '1 / 1', excedente: false }, 'control: «SPXW» a mano → 1 / 1 (como siempre)');
    const dosDeVerdad = await disciplina(copia([MAN, { ...MAN, id: 2, abierta_at: '2026-12-14T15:30:00Z', cerrada_at: '2026-12-14T15:50:00Z' }]),
      copia([BT, { ...BT, abierta_at: '2026-12-14T15:30:05Z', cerrada_at: '2026-12-14T15:50:00Z', clave_ext: 'x2' }]));
    igual(dosDeVerdad.cupo, '2 / 1', 'control: DOS entradas SPXW de verdad ese día siguen siendo 2 / 1 (regla rota de verdad)');
  }

  // ---- barrido del fuente: las comparaciones de símbolo contra el catálogo y la compañía de hoy ----
  {
    const ao = extraer('avisosOrden');
    assert(/!simboloEnLista\(sym, TICKERS\)/.test(ao) && /!mismoSimbolo\(sym, ctx\.focoHoy\)/.test(ao) && !/TICKERS\.includes\(sym\)|sym !== ctx\.focoHoy/.test(ao),
      'avisosOrden compara catálogo y compañía NORMALIZADOS (y ya no con el símbolo crudo)');
    assert(/`\$\{sym\} no está en tus \$\{TICKERS\.length\} tickers/.test(ao) && /`Plan 10%: hoy operas \$\{ctx\.focoHoy\}, no \$\{sym\}`/.test(ao), 'los textos nombran el símbolo de la orden tal cual (sym, no el normalizado)');
    // las demás comparaciones con el catálogo eligen qué ABRIR o qué guardar como compañía, y solo reciben símbolos del catálogo
    // (botones de las tarjetas y del Copiloto): se quedan como están (spec78 7.2, documentado en el commit)
    const crudas = [...FUENTE.matchAll(/TICKERS\.includes\(/g)].length;
    igual([crudas, /if \(!TICKERS\.includes\(sym\)\) return;/.test(extraer('abrirChart')), /if \(!TICKERS\.includes\(sym\)\) return;/.test(extraer('elegirFoco'))], [2, true, true],
      'TICKERS.includes crudo solo queda en abrirChart (abre el gráfico de una tarjeta) y elegirFoco (botones del Copiloto, del catálogo)');
  }

  // ════════════════ 11. (v77, spec79) el GRÁFICO del gestor y el spot de una posición SPXW son los de SPX ════════════════
  // El worker publica las velas en ticker_velas con «SPX» (no hay fila «SPXW»). Antes, una posición SPXW abierta ponía el
  // gráfico en «SPXW» → la consulta eq('symbol','SPXW') no traía nada («Sin velas de SPXW todavía»), el strike no se
  // pintaba en el gráfico de SPX y la línea «acción $X · strike a …» decía «sin dato». Contra e7a6f55 (v76, sin
  // gchSymbolosPos) la suite se construye igual y FALLA por lo que hace.
  {
    const V77 = ['gchSymbolosPos'].filter(tiene);
    const T0 = Math.floor(Date.UTC(2026, 11, 14, 16, 0, 0) / 1000);
    const velas = (n, paso, base) => Array.from({ length: n }, (_, i) => { const o = base + Math.sin(i / 5) * 4, c = o + Math.cos(i / 3) * 2; return [T0 - (n - i) * paso, +o.toFixed(2), +(Math.max(o, c) + 1).toFixed(2), +(Math.min(o, c) - 1).toFixed(2), +c.toFixed(2), 100 + i]; });
    const POS_SPXW = { id: 91, estado: 'abierta', broker: 'etrade', symbol: 'SPXW', direccion: 'CALL', strike: 6060, expiracion: '2026-12-14', contratos: 1, prima_fill: 4.00, gtc_limite: 4.40,
      plan_pct: 10, stop_pct: 20, mark: 4.40, mark_at: new Date().toISOString(), mfe: 4.6, mae: 3.8, modo_salida: 'trailing', trail_pct: 20, arm_pct: 0, protege_costo: false, target_pct: null, activo: true, nivel_trailing: null };
    const POS_TSLA = { ...POS_SPXW, id: 92, symbol: 'TSLA', strike: 440, prima_fill: 2.00, gtc_limite: 2.20, mark: 2.10 };

    // ---- 11a. gchSimbolo / gchSymbolosPos (puras sobre _gch) ----
    const _g = { sym: null, symManual: false };
    const S = construir(['gchSimbolo', 'normSimboloSenal'].concat(V77), { _gch: _g });
    if (V77.length) igual(S.gchSymbolosPos([POS_SPXW, { symbol: 'spx' }, POS_TSLA, { symbol: ' SPXW ' }, null, { symbol: '' }]), ['SPX', 'TSLA'],
      'gchSymbolosPos: los subyacentes de las posiciones normalizados y sin repetir (SPXW, spx y « SPXW » → SPX; vacíos fuera)');
    igual(S.gchSimbolo([POS_SPXW], null, ['TSLA', 'SPX']), 'SPX', 'con una posición SPXW abierta el gráfico es de SPX (no de «SPXW», que no tiene velas)');
    igual(S.gchSimbolo([POS_SPXW], null, ['TSLA']), 'SPX', '…aunque SPX no esté en el catálogo (entra por la posición)');
    igual(S.gchSimbolo([POS_TSLA, POS_SPXW], 'SPX', ['TSLA', 'SPX']), 'TSLA', 'la primera posición manda, como siempre (TSLA)');
    igual([S.gchSimbolo([], 'SPX', ['TSLA', 'SPX']), S.gchSimbolo([], null, ['TSLA', 'SPX'])], ['SPX', 'TSLA'], 'sin posiciones: la compañía de hoy, si no el primero del catálogo (sin cambios)');
    _g.symManual = true; _g.sym = 'TSLA';
    igual(S.gchSimbolo([POS_SPXW], null, ['TSLA', 'SPX']), 'TSLA', 'elegido a mano TSLA con una SPXW abierta: se respeta TSLA');
    _g.sym = 'SPX';
    igual(S.gchSimbolo([POS_SPXW], null, ['TSLA']), 'SPX', 'elegido a mano SPX (el chip «SPX •» de la posición SPXW): se respeta');
    igual(S.gchSimbolo([POS_TSLA, POS_SPXW], null, ['TSLA']), 'SPX',
      'rev v77 (juez): con TSLA primero, SPX fuera del catálogo (como el 12-dic) y el chip «SPX •» tocado, el gráfico se queda en SPX (no vuelve a TSLA)');
    _g.symManual = false; _g.sym = null;

    // ---- 11b. nivelesPosicionesChart: el strike de la SPXW sobre el precio de SPX ----
    const L = construir(['nivelesPosicionesChart', 'mismoSimbolo', 'normSimboloSenal', 'reglaGestor', 'acotarGestor', 'nivelGestor', 'markGestor', 'gtcDePosicion', 'gtcLimite', 'planDePct', 'corteDe', 'fmtPrima'],
      { PLAN_PCT: 35, PLANES: { PLAN_35: { gtcPct: 35 }, PLAN_10: { gtcPct: 10 } } }, { consts: ['GESTOR_DEF', 'GESTOR_RANGOS', 'GCH_COLORES', 'CHART_COL'] });
    igual(L.nivelesPosicionesChart([POS_SPXW, POS_TSLA], 'SPX', 0).lineas.map(l => [l.v, l.lb]), [[6060, '6060 CALL ×1  +10%']], 'en el gráfico de SPX entra el strike de la SPXW (sin decimales, como SPX); la de TSLA no');
    igual(L.nivelesPosicionesChart([POS_SPXW, POS_TSLA], 'TSLA', 2).lineas.map(l => l.v), [440], 'en el de TSLA, solo la de TSLA (sin cambios)');
    igual(L.nivelesPosicionesChart([POS_SPXW], 'SPY', 2).lineas, [], 'SPXW no se cuela en otros gráficos (SPY)');
    igual(L.nivelesPosicionesChart([POS_SPXW, { ...POS_SPXW, id: 93, symbol: 'SPX', strike: 6000 }, { ...POS_SPXW, id: 94, symbol: 'spxw', strike: 6100, direccion: 'PUT' }], 'SPX', 0).lineas.map(l => [l.v, l.lb.split('  ')[0]]),
      [[6060, '6060 CALL ×1'], [6000, '6000 CALL ×1'], [6100, '6100 PUT ×1']], 'SPX y SPXW abiertas a la vez (y «spxw» en minúsculas): los tres strikes en el gráfico de SPX');

    // ---- 11c. de punta a punta: seccionGrafico → cargarChartGestor → la consulta a ticker_velas y lo pintado ----
    const ahoraIso = new Date().toISOString();
    const filas = [{ symbol: 'SPX', tf: '5m', payload: { ticker: 'SPX', tf: 'm5', velas: velas(80, 300, 6050), niveles: { spot: 6052 } }, actualizado_at: ahoraIso },
      { symbol: 'SPX', tf: 'm15', payload: { ticker: 'SPX', tf: 'm15', velas: velas(40, 900, 6050), niveles: { spot: 6052, cierre_ayer: 6041 } }, actualizado_at: ahoraIso }];
    const sb = sbFalso((tabla, cadena) => ({ data: filas.filter(f => cadena.every(([m, a]) => (m === 'eq' ? f[a[0]] === a[1] : m === 'in' ? a[1].includes(f[a[0]]) : true))), error: null }));
    const nodes = {};
    const _gch = { sym: null, symManual: false, tf: 'm5', rango: 240, bb: true, view: { count: null, end: null }, pos: [], gen: 0, fila: null, tfReal: null, niveles15: null, pintado: null };
    const G = construir(['seccionGrafico', 'gchSimbolo', 'normSimboloSenal', 'mismoSimbolo', 'cargarVelasGestor', 'cargarChartGestor', 'pintarChartGestor', 'gchVentana', 'nivelesPosicionesChart',
      'reglaGestor', 'acotarGestor', 'nivelGestor', 'markGestor', 'gtcDePosicion', 'gtcLimite', 'planDePct', 'corteDe', 'fmtPrima', 'techoPisoProximos', 'itemLeyendaGestor', 'muestraLinea', 'nivelesChart',
      'rangoValido', 'leyendaGestorHtml', 'nivelesDibujados'].concat(V77),
      { esc, _gch, _targets: { por: {} }, PLAN_PCT: 35, PLANES: { PLAN_35: { gtcPct: 35 }, PLAN_10: { gtcPct: 10 } }, anchoVista: () => 1200, chartFrescoTxt: () => 'última vela hace 1 min',
        cargarTargets: async () => ({}), sb, _velas: new Map(), _velasVuelo: new Map(), CHART_CACHE_MS: 50000, gchPrefs: () => {}, focoDeHoy: () => null, planFilaCache: () => null, TICKERS: ['TSLA', 'SPX'],
        chartSvg: (pk, op) => `<svg data-sym="${pk.ticker}" data-tf="${op.tf}" data-dec="${op.dec}" data-extra="${(op.extra || []).map(l => l.v).join(',')}"></svg>`,
        $: (q) => (nodes[q] = nodes[q] || nodo({ clientWidth: 1100 })) },
      { consts: ['GESTOR_ANCHO_TABLA', 'GESTOR_DEF', 'GESTOR_RANGOS', 'GCH_TFS', 'GCH_RANGOS', 'GCH_COLORES', 'GCH_ALTO_MAC', 'GCH_ALTO_IPHONE', 'gchTfDef', 'CHART_COL', 'decDe'] });
    const html = G.seccionGrafico([POS_SPXW], '2026-12-14');
    igual(_gch.sym, 'SPX', 'seccionGrafico pone el gráfico en SPX con la posición SPXW abierta');
    assert(/>SPX · 5 min</.test(html) && /MZ\.gchSym\('SPX'\)"[^>]*title="con posición abierta">SPX •</.test(html) && !/gchSym\('SPXW'\)/.test(html),
      'el título dice «SPX · 5 min» y el chip «SPX •» (con posición abierta); no aparece un chip «SPXW»', html.slice(0, 900));
    await G.cargarChartGestor(true);
    const syms = sb.llamadas.filter(l => l.tabla === 'ticker_velas').map(l => (l.cadena.find(x => x[0] === 'eq' && x[1][0] === 'symbol') || [null, [null, null]])[1][1]);
    assert(syms.length > 0 && syms.every(x => x === 'SPX'), 'las velas se piden a ticker_velas con symbol = «SPX» (nunca «SPXW»)', JSON.stringify(syms));
    igual([_gch.tfReal, nodes['#gchTitulo'].textContent], ['m5', 'SPX · 5 min'], 'hay velas de 5 min de SPX y el título lo dice');
    const svgPint = nodes['#gchSvg'].innerHTML;
    assert(/data-sym="SPX" data-tf="m5" data-dec="0" data-extra="6060"/.test(svgPint) && !/Sin velas/.test(svgPint), 'el gráfico se pinta con las velas de SPX, sin decimales (SPX) y con la línea del strike 6060 de la SPXW', svgPint);
    assert(/6060 CALL ×1/.test(nodes['#gchLeg'].innerHTML) && /GTC \$4\.40/.test(nodes['#gchLeg'].innerHTML), 'la leyenda nombra el strike y el GTC de la posición SPXW');
    // control: con TSLA, todo como antes
    for (const k in nodes) delete nodes[k];
    filas.push({ symbol: 'TSLA', tf: '5m', payload: { ticker: 'TSLA', tf: 'm5', velas: velas(80, 300, 438), niveles: { spot: 438.5 } }, actualizado_at: ahoraIso });
    _gch.fila = null; _gch.tfReal = null; sb.llamadas.length = 0;
    G.seccionGrafico([POS_TSLA], '2026-12-14');
    await G.cargarChartGestor(true);
    igual([_gch.sym, nodes['#gchTitulo'].textContent], ['TSLA', 'TSLA · 5 min'], 'control: con una TSLA abierta, el gráfico de TSLA como siempre');
    assert(/data-sym="TSLA" data-tf="m5" data-dec="2" data-extra="440"/.test(nodes['#gchSvg'].innerHTML), 'control: TSLA con 2 decimales y su strike 440', nodes['#gchSvg'].innerHTML);

    // ---- 11d. spotDe: «acción $X · strike a …» de una SPXW con el spot de SPX ----
    const vivoPor = {}, _velasS = new Map();
    const SP = construir(['spotDe', 'normSimboloSenal'], { _vivo: { spot: (x) => (vivoPor[String(x)] != null ? vivoPor[String(x)] : null) }, _velas: _velasS, edadSpotWorker: () => 'vela de 15 min de las 11:00 · hace 1 min' });
    _velasS.set('SPX|m15', { fila: { payload: { niveles: { spot: 6052 } }, actualizado_at: ahoraIso }, ts: Date.now() });
    _velasS.set('TSLA|m15', { fila: { payload: { niveles: { spot: 438.5 } }, actualizado_at: ahoraIso }, ts: Date.now() });
    igual([SP.spotDe('SPXW').spot, SP.spotDe('SPXW').fuente, SP.spotDe('spxw').spot], [6052, 'worker', 6052], 'sin cotización en vivo: el spot de SPXW es el del worker para SPX (antes: «sin dato»)');
    vivoPor.SPX = 6055;
    igual([SP.spotDe('SPXW').spot, SP.spotDe('SPXW').fuente], [6055, 'vivo'], 'con la cotización en vivo de SPX (v78: contratosVivo la pide por cualquier SPXW abierta), esa');
    vivoPor.SPXW = 6054;
    igual(SP.spotDe('SPXW').spot, 6054, 'si alguna vez hubiera cotización propia de «SPXW», manda la propia');
    igual([SP.spotDe('TSLA').spot, SP.spotDe('TSLA').fuente, SP.spotDe('SPX').spot], [438.5, 'worker', 6055], 'control: TSLA y SPX, igual que antes');
    igual(SP.spotDe('NDXP'), { spot: null, fuente: null, txt: 'sin dato' }, 'otros símbolos sin fila siguen diciendo «sin dato» (NDXP no se traduce)');

    // ---- 11f. rev v77 (juez): el Copiloto REAL en el DOM de juguete — la precarga m15 pide «SPX» y la ficha de la SPXW sale con
    // el spot de SPX en la PRIMERA pintada (antes de que el gráfico llene la caché) ----
    {
      const llamadas = [];
      const abiertas = [{ id: 1, symbol: 'SPXW', direccion: 'CALL', strike: 6060, expiracion: '2026-12-14', estado: 'abierta', contratos: 1, prima_fill: 4, broker: 'etrade', abierta_at: '2026-12-14T15:00:00Z' }];
      const tAyer = Math.floor(Date.now() / 1000) - 16 * 3600;
      const sbM = sbFalso((tabla, cadena) => {
        llamadas.push({ tabla, cadena });
        if (tabla === 'posiciones') return { data: abiertas, error: null };
        if (tabla === 'ticker_velas') return { data: [{ symbol: 'SPX', tf: 'm15', payload: { niveles: { spot: 6052 }, velas: [[tAyer, 1, 1, 1, 6052, 1]], vela_viva: null }, actualizado_at: new Date(Date.now() - 60000).toISOString() }], error: null };
        return { data: [], error: null };
      });
      const canal = (nombre) => { const c = { nombre, on() { return c; }, subscribe() { return c; } }; return c; };
      const mod = C.cargarModuloEntero({ src: './app/main.js?v=81', supabase: { createClient: () => ({ from: sbM.from, channel: canal, auth: { onAuthStateChange() {}, getSession: () => Promise.resolve({ data: { session: null } }) } }) } });
      assert(mod.cargo, 'main.js carga con el supabase de juguete', mod.error);
      if (mod.cargo) {
        mod.ev("sesionActiva = { user: { id: 'u' } }; _hbUltimo = null;");
        let html = '';
        mod.win.document.querySelector = (q) => { const n = nodo(); if (q === '#vista') Object.defineProperty(n, 'innerHTML', { set(v) { html = v; }, get() { return html; } }); return n; };
        let revento = null;
        try { await mod.ev('vistaCopiloto(null)'); } catch (e) { revento = String((e && e.stack) || e); }
        assert(!revento, 'vistaCopiloto(null) corre entero con una SPXW abierta', revento);
        const tv = llamadas.filter(l => l.tabla === 'ticker_velas').map(l => JSON.stringify(l.cadena));
        igual(tv[0], '[["select",["symbol,tf,payload,actualizado_at"]],["in",["symbol",["SPX"]]],["eq",["tf","m15"]]]', 'la precarga m15 del Copiloto pide «SPX» por la posición SPXW (no «SPXW»)');
        assert(!tv.some(x => /"SPXW"/.test(x)), 'ninguna consulta a ticker_velas lleva «SPXW»', JSON.stringify(tv));
        assert(/id="g_dist_1"[^>]*>acción <b>\$6,?052\.00<\/b> · strike a <b>/.test(html), 'la ficha de la SPXW: «acción $6,052.00 · strike a …» con el spot de SPX en la primera pintada (antes: «acción: sin dato») → ' + ((html.match(/id="g_dist_1"[\s\S]{0,220}/) || [''])[0]));
      }
    }

    // ---- 11e. barrido del fuente ----
    if (V77.length) {
      const vc = extraer('vistaCopiloto'), np = extraer('nivelesPosicionesChart'), sg = extraer('seccionGrafico');
      assert(/await cargarVelas\(gchSymbolosPos\(abiertas\), 'm15'\)/.test(vc), 'el Copiloto precarga la fila m15 de los subyacentes NORMALIZADOS (SPXW → SPX) para spotDe');
      assert(/!mismoSimbolo\(p\.symbol, sym\)/.test(np) && !/toUpperCase\(\) !== String\(sym/.test(np), 'nivelesPosicionesChart compara por subyacente (mismoSimbolo), no con el símbolo crudo');
      assert(/const conPos = gchSymbolosPos\(abiertas\)/.test(sg), 'los chips del gráfico salen de los subyacentes normalizados');
    }
  }

  // ════════════════ 12. (v79, spec81) la CADENA de Schwab: «$SPX» y el contrato de la raíz del formulario ════════════════
  {
    // la forma de /marketdata/v1/chains del índice: el tercer viernes, SPX (AM) y SPXW (PM) en el MISMO strike
    const cto = (raiz, lado, k, bid, ask, conRaiz) => Object.assign({ symbol: `${raiz.padEnd(6, ' ')}261218${lado}${String(k * 1000).padStart(8, '0')}`, bid, ask, delta: lado === 'C' ? 0.3 : -0.3 },
      conRaiz === false ? {} : { optionRoot: raiz });
    const cadena3V = (conRaiz) => ({ status: 200, data: { status: 'SUCCESS', underlyingPrice: 6052, isDelayed: false,
      callExpDateMap: { '2026-12-18:4': { '6060.0': [cto('SPX', 'C', 6060, 11.1, 11.5, conRaiz), cto('SPXW', 'C', 6060, 20.1, 20.5, conRaiz)] } },
      putExpDateMap: { '2026-12-18:4': { '6060.0': [cto('SPXW', 'P', 6060, 30.1, 30.5, conRaiz), cto('SPX', 'P', 6060, 25.1, 25.5, conRaiz)] } } } });
    const vencsSPX = { status: 200, data: { expirationList: [
      { expirationDate: '2026-12-14', expirationType: 'W', daysToExpiration: 0, optionRoots: 'SPXW' },
      { expirationDate: '2026-12-15', expirationType: 'W', daysToExpiration: 1, optionRoots: 'SPXW' },
      { expirationDate: '2026-12-18', expirationType: 'S', daysToExpiration: 4, settlementType: 'A', optionRoots: 'SPX' },
      { expirationDate: '2026-12-18', expirationType: 'W', daysToExpiration: 4, settlementType: 'P', optionRoots: 'SPXW' }] } };
    const vencs2 = { status: 200, data: { expirationList: [
      { expirationDate: '2026-12-14', expirationType: 'W', optionRoots: 'SPXW' }, { expirationDate: '2026-12-16', expirationType: 'W', optionRoots: 'SPXW' },
      { expirationDate: '2026-12-18', expirationType: 'S', settlementType: 'A', optionRoots: 'SPX' }, { expirationDate: '2026-12-18', expirationType: 'W', settlementType: 'P', optionRoots: 'SPXW' }] } };
    const M = construir(['parsearCadenaSchwab', 'parsearVencimientosSchwab', 'parsearCotizacionSchwab'].concat(BASE, V79_F), {}, { consts: ['num2'].concat(V79_C) });

    // ---- 12a. puras ----
    if (M.subyacenteSchwab) {
      igual(['SPXW', 'spxw', 'SPX', ' spx ', 'TSLA', 'NOW', ''].map(M.subyacenteSchwab), ['$SPX', '$SPX', '$SPX', '$SPX', 'TSLA', 'NOW', ''], 'subyacenteSchwab: SPX y SPXW → «$SPX»; el resto igual (NOW no pierde la W)');
      igual([M.raizContratoSchwab({ optionRoot: 'spxw', symbol: 'SPX   261218C06060000' }), M.raizContratoSchwab({ symbol: 'SPXW  261218C06060000' }), M.raizContratoSchwab({ symbol: 'raro' }), M.raizContratoSchwab(null)],
        ['SPXW', 'SPXW', '', ''], 'raizContratoSchwab: optionRoot manda; sin él, la raíz del OSI; sin nada, vacío');
    } else C.falla('subyacenteSchwab / raizContratoSchwab no existen', 'falta el arreglo v79');
    const v = (raiz) => M.parsearVencimientosSchwab(vencsSPX, raiz).map(x => x.ymd);
    igual([v('SPXW'), v('spxw'), v('SPX')], [['2026-12-14', '2026-12-15', '2026-12-18'], ['2026-12-14', '2026-12-15', '2026-12-18'], ['2026-12-18']],
      'vencimientos de «$SPX»: SPXW ve diarias/semanales (y el 12-18 PM); SPX solo el mensual AM');
    igual(v().length, 4, 'sin raíz, la lista entera (como antes)');
    igual(M.parsearVencimientosSchwab({ status: 200, data: { expirationList: vencsSPX.data.expirationList.map(e => Object.assign({}, e, { optionRoots: undefined })) } }, 'SPX').length, 4,
      'si Schwab no trae optionRoots, no se filtra nada');
    igual(M.parsearVencimientosSchwab({ status: 200, data: { expirationList: [{ expirationDate: '2026-12-18', expirationType: 'W', optionRoots: 'TSLA1' }] } }, 'TSLA').length, 1,
      'control: otro ticker no se filtra por raíz');
    const c3 = (raiz, conRaiz) => { const c = M.parsearCadenaSchwab(cadena3V(conRaiz), raiz); const f = c.filas[0] || {}; return [c.filas.length, f.call && f.call.bid, f.put && f.put.bid]; };
    igual(c3('SPXW'), [1, 20.1, 30.1], 'tercer viernes, formulario SPXW: el strike 6060 toma los precios de la SPXW (PM), en cualquier orden del arreglo');
    igual(c3('SPX'), [1, 11.1, 25.1], 'formulario SPX: los del SPX mensual (AM)');
    igual(c3('SPXW', false), [1, 20.1, 30.1], 'sin optionRoot, la raíz sale del OSI');
    igual(c3(), [1, 11.1, 30.1], 'sin raíz, el primero del arreglo (como antes)');
    const diaria = { status: 200, data: { status: 'SUCCESS', callExpDateMap: { '2026-12-14:0': { '6060.0': [cto('SPXW', 'C', 6060, 2.1, 2.3)] } }, putExpDateMap: {} } };
    igual(M.parsearCadenaSchwab(diaria, 'SPX').filas.length, 0, 'formulario SPX en un día que solo tiene SPXW: el strike queda vacío (no se muestran precios de otro contrato)');
    igual(M.parsearCadenaSchwab({ status: 200, data: { callExpDateMap: { '2026-12-18:4': { '400.0': [{ symbol: 'TSLA1 261218C00400000', optionRoot: 'TSLA1', bid: 1, ask: 2 }] } } } }, 'TSLA').filas[0].call.bid, 1,
      'control: otro ticker sin contrato de su raíz toma el primero (como antes)');
    igual(M.parsearCadenaSchwab({ status: 200, data: { callExpDateMap: { '2026-12-16:2': { '6060.0': [cto('SPXW', 'C', 6060, 4.1, 4.2), { symbol: 'SPXPM 261216C06060000', optionRoot: 'SPXPM', bid: 1, ask: 2 }, { symbol: 'SPXW1 261216C06060000', optionRoot: 'SPXW1', bid: 1, ask: 2 }] } } } }, 'SPX').otraRaiz, ['SPXW'],
      'otraRaiz: solo raíces del mismo subyacente y de letras (SPXW sí; SPXPM y SPXW1 no)');
    igual(M.parsearCotizacionSchwab({ status: 200, data: { TSLA: { quote: { lastPrice: 400 } }, $SPX: { quote: { lastPrice: 6052, bidPrice: 6051.5, askPrice: 6052.5 }, realtime: true } } }, '$SPX').last, 6052,
      'la cotización del índice se lee por su clave «$SPX»');

    // ---- 12b. cargarCadena por Schwab, de punta a punta ----
    const armarSw = (sym, formExtra, ordExtra) => {
      const reg = { sw: [], et: [], box: nodo(), exp: nodo() };
      const nodos = { '#oCadena': reg.box, '#oExp': reg.exp, '#modalOrden': nodo() };
      const form = Object.assign({ symbol: sym, tipo: 'CALL', accion: 'compra', strike: '', expiracion: '' }, formExtra || {});
      const K = construir(['cargarCadena', 'parsearCotizacion', 'parsearVencimientos', 'parsearCadena', 'etError', 'errorCadena401', 'textoErrorCadena',
        'swMensajeError', 'parsearCotizacionSchwab', 'parsearVencimientosSchwab', 'parsearCadenaSchwab'].concat(BASE, V76, V79_F), {
        $: (s) => nodos[s] || null, leerFormOrden: () => Object.assign({}, form), swCreds: () => ({ token: 't' }), etCreds: () => ({ token: 't', token_secret: 's' }), swVencido: () => false, etDiaVencido: () => false,
        BROKER_NOMBRE, esc, hoyNY: () => '2026-12-14', pintarCadena: () => {}, pintarAvisosOrden: () => {}, setInterval: () => 1,
        etRead: (cr, p, query) => { const d = diferido(); reg.et.push({ path: p, query, d }); return d.promesa; },
        swRead: (p, query) => { const d = diferido(); reg.sw.push({ path: p, query, d }); return d.promesa; },
      }, { consts: ['CADENA_STRIKES', 'num2'].concat(V79_C), prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
      const o = Object.assign({ pre: {}, broker: 'schwab', ctx: { rangos: RANGOS }, orden: null, cadena: null, cadenaSym: null, cadenaExp: null, cadenaClave: '', cadenaTs: 0, cadenaTimer: null, cadenaErr: null, cadenaCargando: false, cadenaGen: 0, cotiz: null, cotizTs: 0, vencs: [] }, ordExtra || {});
      K.__setOrd(o);
      return { K, reg, o, contestar: async (i, resp) => { reg.sw[i].d.resolver(resp); await respirar(); await respirar(); }, contestarEt: async (i, resp) => { reg.et[i].d.resolver(resp); await respirar(); await respirar(); } };
    };
    const quoteSPX = { status: 200, data: { $SPX: { quote: { lastPrice: 6052, bidPrice: 6051.5, askPrice: 6052.5 }, realtime: true } } };
    {
      const { K, reg, o, contestar } = armarSw('SPXW');
      const p = K.cargarCadena(false);
      igual(reg.sw.map(l => [l.path, l.query.symbols || l.query.symbol]), [['/marketdata/v1/quotes', '$SPX'], ['/marketdata/v1/expirationchain', '$SPX']],
        'SPXW por Schwab: la cotización y los vencimientos se piden como «$SPX» (antes «SPXW», que Schwab no tiene como subyacente)');
      assert(/consultando Charles Schwab…/.test(reg.box.innerHTML), 'y mientras tanto dice «consultando Charles Schwab…» (no «E*TRADE»)', reg.box.innerHTML);
      await contestar(0, quoteSPX); await contestar(1, vencsSPX);
      const ch = reg.sw[2] && reg.sw[2].query;
      igual(ch && [reg.sw[2].path, ch.symbol, ch.fromDate], ['/marketdata/v1/chains', '$SPX', '2026-12-14'], 'la cadena también se pide con «$SPX» (el 12-16 del rango no está en la lista de Schwab → el primero desde hoy)');
      if (reg.sw[2]) await contestar(2, cadena3V());
      await p;
      igual([o.cotiz && o.cotiz.last, o.vencs.map(x => x.ymd), o.vencsOtraRaiz], [6052, ['2026-12-14', '2026-12-15', '2026-12-18'], 1], 'cotización de «$SPX» y los vencimientos de SPXW (el mensual AM fuera)');
      igual(o.cadena && o.cadena.filas.map(f => [f.strike, f.call && f.call.simbolo, f.call && f.call.bid]), [[6060, 'SPXW  261218C06060000', 20.1]], 'el strike 6060 es el contrato SPXW (el que arma el OSI de la orden)');
      igual(o.cadenaClave, 'SPXW|2026-12-14', 'la cadena sigue rotulada con el símbolo del formulario');
    }
    {
      // rev 3: SIN fecha, «SPX» por Schwab elige como antes de v79 (entre las fechas de las DOS raíces), nunca el mensual AM solo
      // por ser de la raíz SPX: la primera desde hoy es la diaria 12-14 (SPXW) → cadena vacía con «es de SPXW» y el enlace
      const { K, reg, o, contestar } = armarSw('SPX', { strike: '6060' });
      const p = K.cargarCadena(false);
      await contestar(0, quoteSPX); await contestar(1, vencsSPX);
      igual(reg.sw[2] && [reg.sw[2].query.symbol, reg.sw[2].query.fromDate], ['$SPX', '2026-12-14'], 'formulario SPX sin fecha: «$SPX» y la primera fecha desde hoy de CUALQUIER raíz (12-14), no el mensual 12-18');
      if (reg.sw[2]) await contestar(2, { status: 200, data: { status: 'SUCCESS', callExpDateMap: { '2026-12-14:0': { '6060.0': [cto('SPXW', 'C', 6060, 2.1, 2.3)] } }, putExpDateMap: {} } });
      await p;
      igual([reg.exp.value, o.vencs.map(x => x.ymd), o.vencsOtraRaiz, o.cadena && o.cadena.filas.length, o.cadena && o.cadena.otraRaiz], ['2026-12-14', ['2026-12-18'], 3, 0, ['SPXW']],
        'la cadena del 12-14 sale vacía diciendo que es de SPXW; el selector sigue ofreciendo el mensual 12-18');
    }
    {
      // el mensual elegido a propósito: «SPX» con fecha 12-18 ve los precios del SPX AM
      const { K, reg, o, contestar } = armarSw('SPX', { expiracion: '2026-12-18' });
      const p = K.cargarCadena(false);
      await contestar(0, quoteSPX); await contestar(1, vencsSPX);
      igual(reg.sw[2] && reg.sw[2].query.fromDate, '2026-12-18', '«SPX» con el mensual 12-18 en el formulario: la cadena de ese día');
      if (reg.sw[2]) await contestar(2, cadena3V());
      await p;
      igual(o.cadena && o.cadena.filas[0].call.bid, 11.1, 'con los precios del SPX AM');
    }
    {
      // contexto tarde (o sin fila del worker): sin fecha tampoco cae al mensual
      const { K, reg, contestar } = armarSw('SPX', { strike: '6060' }, { ctx: null });
      const p = K.cargarCadena(false);
      await contestar(0, quoteSPX); await contestar(1, vencs2);
      igual(reg.sw[2] && reg.sw[2].query.fromDate, '2026-12-14', '«SPX» sin fecha y sin contexto del worker todavía: la primera fecha de cualquier raíz (12-14), no el mensual');
      if (reg.sw[2]) await contestar(2, { status: 200, data: {} }); await p;
    }
    {
      // M1: SPXW también es el índice: su fecha vencida se respeta (no salta a otra diaria con el strike y el límite de la vieja)
      const { K, reg, contestar } = armarSw('SPXW', { expiracion: '2026-12-11', strike: '6060' });
      const p = K.cargarCadena(false);
      await contestar(0, quoteSPX); await contestar(1, vencs2);
      igual(reg.sw[2] && reg.sw[2].query.fromDate, '2026-12-11', '«SPXW» por Schwab con fecha vencida: se respeta');
      if (reg.sw[2]) await contestar(2, { status: 200, data: {} }); await p;
    }
    {
      // M13: Schwab SIN optionRoots (lista entera): el índice igual respeta su fecha
      const sinRaices = { status: 200, data: { expirationList: vencs2.data.expirationList.map(e => ({ expirationDate: e.expirationDate, expirationType: e.expirationType })) } };
      const { K, reg, o, contestar } = armarSw('SPX', { expiracion: '2026-12-11', strike: '6060' });
      const p = K.cargarCadena(false);
      await contestar(0, quoteSPX); await contestar(1, sinRaices);
      igual([reg.sw[2] && reg.sw[2].query.fromDate, o.vencsOtraRaiz], ['2026-12-11', 0], 'Schwab sin optionRoots: «SPX» con fecha vencida se respeta igual (nada filtrado)');
      if (reg.sw[2]) await contestar(2, { status: 200, data: {} }); await p;
    }
    {
      const { K, reg, contestar } = armarSw('TSLA');
      const p = K.cargarCadena(false);
      igual(reg.sw.map(l => l.query.symbols || l.query.symbol), ['TSLA', 'TSLA'], 'control: TSLA se pide como «TSLA»');
      await contestar(0, { status: 200, data: { TSLA: { quote: { lastPrice: 400 } } } }); await contestar(1, { status: 200, data: { expirationList: [{ expirationDate: '2026-12-18', expirationType: 'W' }] } });
      igual(reg.sw[2] && reg.sw[2].query.symbol, 'TSLA', 'y su cadena también'); if (reg.sw[2]) await contestar(2, { status: 200, data: {} }); await p;
    }

    // ---- 12b'. (rev v79) la fecha del formulario que en Schwab es de la OTRA raíz se RESPETA (nunca se cambia en silencio a otro contrato) ----
    const diaria16 = { status: 200, data: { status: 'SUCCESS', underlyingPrice: 6052, callExpDateMap: { '2026-12-16:2': { '6060.0': [cto('SPXW', 'C', 6060, 4.1, 4.2)] } }, putExpDateMap: { '2026-12-16:2': { '6060.0': [cto('SPXW', 'P', 6060, 9.1, 9.3)] } } } };
    {
      // la señal «SPX» del worker trae la diaria 12-16 (SPXW), strike 6060 y límite 4.20: Andrés la abre en Schwab
      const { K, reg, o, contestar } = armarSw('SPX', { expiracion: '2026-12-16', strike: '6060' });
      const p = K.cargarCadena(false);
      await contestar(0, quoteSPX); await contestar(1, vencs2);
      igual(reg.sw[2] && [reg.sw[2].query.symbol, reg.sw[2].query.fromDate], ['$SPX', '2026-12-16'], 'señal SPX con la diaria 12-16 en Schwab: la cadena se pide para el 12-16 (NO para el mensual 12-18)');
      if (reg.sw[2]) await contestar(2, diaria16);
      await p;
      igual([reg.exp.value, o.cadenaExp, o.cadena && o.cadena.filas.length, o.cadena && o.cadena.otraRaiz], ['2026-12-16', '2026-12-16', 0, ['SPXW']],
        '#oExp sigue en 12-16 (antes saltaba al 12-18 y dejaba el límite de la diaria sobre el SPX AM); la cadena sale vacía y dice que esa fecha es SPXW');
    }
    {
      // riesgo de forma: si Schwab mandara el tercer viernes solo como «SPX», una SPXW de ese día conserva su fecha y ve su contrato
      const solo = { status: 200, data: { expirationList: [{ expirationDate: '2026-12-14', expirationType: 'W', optionRoots: 'SPXW' }, { expirationDate: '2026-12-18', expirationType: 'S', optionRoots: 'SPX' }] } };
      const { K, reg, o, contestar } = armarSw('SPXW', { expiracion: '2026-12-18', strike: '6060' });
      const p = K.cargarCadena(false);
      await contestar(0, quoteSPX); await contestar(1, solo);
      igual(reg.sw[2] && reg.sw[2].query.fromDate, '2026-12-18', 'SPXW con fecha 12-18 que la lista atribuye solo a SPX: se respeta');
      if (reg.sw[2]) await contestar(2, cadena3V());
      await p;
      igual(o.cadena && o.cadena.filas.map(f => f.call && f.call.bid), [20.1], 'y la cadena muestra el contrato SPXW de ese día');
    }
    {
      // cambiar de Schwab a E*TRADE en el formulario: la lista sin filtrar de Schwab no sobrevive
      const { K, reg, o, contestarEt } = armarSw('SPX', { expiracion: '2026-12-18' }, { broker: 'etrade', vencsTodos: [{ ymd: '2026-12-16' }], vencsOtraRaiz: 3 });
      const p = K.cargarCadena(false);
      await contestarEt(0, { status: 200, data: { QuoteResponse: { QuoteData: [{ All: { lastTrade: 6052 }, quoteStatus: 'REALTIME' }] } } });
      await contestarEt(1, { status: 200, data: { OptionExpireDateResponse: { ExpirationDate: [{ year: 2026, month: 12, day: 18, expiryType: 'MONTHLY' }] } } });
      if (reg.et[2]) await contestarEt(2, { status: 200, data: { OptionChainResponse: { OptionPair: [], SelectedED: { year: 2026, month: 12, day: 18 } } } });
      await p;
      igual([o.vencsTodos, o.vencsOtraRaiz], [null, 0], 'E*TRADE deja vencsTodos y vencsOtraRaiz a cero (el filtro por raíz es solo de Schwab)');
    }
    // rev 2: con el índice por Schwab la fecha del formulario NUNCA se cambia (ni vencida/no listada), y sin fecha manda el rango del worker
    for (const [fecha, txt] of [['2026-12-11', 'vencida'], ['2026-12-19', 'que no existe (sábado)']]) {
      const { K, reg, contestar } = armarSw('SPX', { expiracion: fecha, strike: '6060' });
      const p = K.cargarCadena(false);
      await contestar(0, quoteSPX); await contestar(1, vencs2);
      igual([reg.exp.value, reg.sw[2] && reg.sw[2].query.fromDate], [fecha, fecha], `«SPX» por Schwab con una fecha ${txt}: se respeta (antes saltaba al SPX AM 12-18 con el strike y el límite de la diaria)`);
      if (reg.sw[2]) await contestar(2, { status: 200, data: { status: 'SUCCESS', callExpDateMap: {}, putExpDateMap: {} } });
      await p;
    }
    {
      const { K, reg, contestar } = armarSw('SPX', { expiracion: '', strike: '6060' });
      const p = K.cargarCadena(false);
      await contestar(0, quoteSPX); await contestar(1, vencs2);
      igual(reg.sw[2] && reg.sw[2].query.fromDate, '2026-12-16', '«SPX» por Schwab sin fecha: el vencimiento del rango del worker (la diaria 12-16, de SPXW) antes que el mensual AM');
      if (reg.sw[2]) await contestar(2, diaria16); await p;
    }
    {
      // el orden de las reglas: la fecha de la señal manda aunque el rango apunte al mensual
      const { K, reg, contestar } = armarSw('SPX', { expiracion: '2026-12-16', strike: '6060' }, { ctx: { rangos: { SPX: { lo: 350, hi: 520, exp: '2026-12-18', fuente: 'tabla' } } } });
      const p = K.cargarCadena(false);
      await contestar(0, quoteSPX); await contestar(1, vencs2);
      igual([reg.exp.value, reg.sw[2] && reg.sw[2].query.fromDate], ['2026-12-16', '2026-12-16'], 'señal «SPX» en la diaria 12-16 con un rango que apunta al mensual 12-18: manda la fecha de la señal');
      if (reg.sw[2]) await contestar(2, diaria16); await p;
    }
    {
      // control: un ticker normal por Schwab con fecha vencida sigue pasando al primero desde hoy (como siempre)
      const { K, reg, contestar } = armarSw('TSLA', { expiracion: '2026-12-11' });
      const p = K.cargarCadena(false);
      await contestar(0, { status: 200, data: { TSLA: { quote: { lastPrice: 400 } } } }); await contestar(1, { status: 200, data: { expirationList: [{ expirationDate: '2026-12-18', expirationType: 'W' }] } });
      igual(reg.sw[2] && reg.sw[2].query.fromDate, '2026-12-18', 'control: TSLA con fecha vencida pasa al primero desde hoy (sin cambios)');
      if (reg.sw[2]) await contestar(2, { status: 200, data: {} }); await p;
    }

    // ---- 12c. pintarCadena: el aviso «SPX = mensuales» solo en Schwab con «SPX» y vencimientos de SPXW ocultos ----
    const pint = (sym, broker, extra) => {
      const F = armarForm({ oSym: sym });
      Object.assign(F.o, { broker, cadenaClave: sym + '|2026-12-18', cadenaSym: sym, cadenaExp: '2026-12-18', cadenaTs: Date.now(), cadenaErr: null, vencs: [{ ymd: '2026-12-18', tipo: 'S' }], vencsOtraRaiz: 3,
        cotiz: { last: 6052, estado: 'REALTIME' }, cadena: { estado: 'REALTIME', filas: [{ strike: 6060, call: { bid: 11.1, ask: 11.5 }, put: null }] } }, extra || {});
      F.M.pintarCadena(); return F.nodos['#oCadena'].innerHTML;
    };
    const AV = /«SPX» en Schwab: solo vencimientos mensuales \(AM\)\. Las diarias y semanales son «SPXW»/;
    assert(AV.test(pint('SPX', 'schwab')), 'Schwab + «SPX» con diarias ocultas: avisa que las diarias y semanales son «SPXW»', pint('SPX', 'schwab'));
    assert(!AV.test(pint('SPXW', 'schwab')) && !AV.test(pint('SPX', 'etrade')) && !AV.test(pint('SPX', 'schwab', { vencsOtraRaiz: 0 })), 'sin aviso con SPXW, con E*TRADE o si no se ocultó nada');
    assert(/Charles Schwab no devolvió strikes de SPX para ese vencimiento/.test(pint('SPX', 'schwab', { cadena: { estado: 'REALTIME', filas: [] } })), 'cadena vacía por Schwab con SPX: «Charles Schwab no devolvió strikes de SPX…»');
    assert(/E\*TRADE no devolvió strikes para ese vencimiento/.test(pint('TSLA', 'etrade', { cadena: { estado: 'REALTIME', filas: [] } })), 'control: E*TRADE dice lo de siempre');
    {
      const h = pint('SPX', 'schwab', { cadenaExp: '2026-12-16', cadena: { estado: 'REALTIME', filas: [], otraRaiz: ['SPXW'] } });
      assert(/En Charles Schwab el vencimiento 2026-12-16 es de «SPXW», no de «SPX» \(otro contrato\)\. <a href="#" onclick="MZ\.cadenaRaiz\('SPXW'\);return false">Cambiar el símbolo a SPXW<\/a>/.test(h),
        'cadena vacía porque la fecha es de SPXW: lo dice y ofrece «Cambiar el símbolo a SPXW»', h);
      assert(/MZ\.cadenaRaiz\('SPXW'\)/.test(pint('SPX', 'etrade', { cadena: { estado: 'REALTIME', filas: [], otraRaiz: ['SPXW'] } })), 'v80 (spec82): el cambio de símbolo también con E*TRADE');
      assert(!/cadenaRaiz/.test(pint('SPX', 'schwab', { cadena: { estado: 'REALTIME', filas: [], otraRaiz: [] } })), 'sin el cambio si no hubo otra raíz');
      assert(/retrasado — activa cotizaciones en tiempo real en Charles Schwab/.test(pint('SPXW', 'schwab', { cotiz: { last: 6052, estado: 'DELAYED' }, cadena: { estado: 'DELAYED', filas: [{ strike: 6060, call: { bid: 1, ask: 2 }, put: null }] } })),
        '«retrasado» con Schwab manda a activar el tiempo real en Charles Schwab (no en E*TRADE)');
      assert(/retrasado — activa cotizaciones en tiempo real en E\*TRADE/.test(pint('TSLA', 'etrade', { cotiz: { last: 400, estado: 'DELAYED' }, cadena: { estado: 'DELAYED', filas: [{ strike: 400, call: { bid: 1, ask: 2 }, put: null }] } })),
        'control: «retrasado» por E*TRADE nombra a E*TRADE');
      assert(/consultando Charles Schwab…/.test(pint('SPXW', 'schwab', { cadenaClave: '', cadena: null })), 'pintarCadena por Schwab sin cadena aún: «consultando Charles Schwab…»');
      // una cadena con filas de SPX y además strikes solo de SPXW (tercer viernes): se ve la tabla, sin decir que la fecha es de SPXW
      const hm = pint('SPX', 'schwab', { cadena: { estado: 'REALTIME', filas: [{ strike: 6060, call: { bid: 11.1, ask: 11.5 }, put: null }], otraRaiz: ['SPXW'] } });
      assert(/MZ\.cadenaElegir\('CALL',6060/.test(hm) && !/es de «SPXW»/.test(hm) && !/cadenaRaiz/.test(hm), 'cadena mixta con filas de SPX: la tabla se ve y no se dice que la fecha es de SPXW', hm);
      // rev 2: el selector marca la fecha de la cadena aunque no esté en la lista de la raíz (la diaria SPXW de una señal «SPX»)
      const hs = pint('SPX', 'schwab', { cadenaExp: '2026-12-16', vencs: [{ ymd: '2026-12-18', tipo: 'S' }], cadena: { estado: 'REALTIME', filas: [], otraRaiz: ['SPXW'] } });
      assert(/<select id="oCadExp"[^>]*><option value="2026-12-16" selected>12-16 · SPXW<\/option><option value="2026-12-18" >12-18<\/option><\/select>/.test(hs), 'el selector pone la fecha de la cadena (12-16 · SPXW) primera y marcada; el mensual 12-18 se puede elegir', hs);
      // como queda _ord en la app (cargarCadena deja vencsTodos): el selector usa la lista de la RAÍZ, no la entera
      const hs2 = pint('SPX', 'schwab', { cadenaExp: '2026-12-16', vencs: [{ ymd: '2026-12-18', tipo: 'S' }], vencsTodos: [{ ymd: '2026-12-14', tipo: 'WEEKLY' }, { ymd: '2026-12-16', tipo: 'WEEKLY' }, { ymd: '2026-12-18', tipo: 'S' }], cadena: { estado: 'REALTIME', filas: [], otraRaiz: ['SPXW'] } });
      assert(/<select id="oCadExp"[^>]*><option value="2026-12-16" selected>12-16 · SPXW<\/option><option value="2026-12-18" >12-18<\/option><\/select>/.test(hs2), 'con vencsTodos puesto el selector sigue siendo el de la raíz SPX (no ofrece las diarias de SPXW)', hs2);
      const hv = pint('SPX', 'schwab', { cadenaExp: '2026-12-11', vencs: [{ ymd: '2026-12-18', tipo: 'S' }], cadena: { estado: 'REALTIME', filas: [], otraRaiz: [] } });
      assert(/<select id="oCadExp"[^>]*><option value="2026-12-11" selected>12-11 · sin lista<\/option><option value="2026-12-18" >12-18<\/option>/.test(hv), 'una fecha respetada que no existe (vencida): «12-11 · sin lista» primera y marcada', hv);
      const h0 = pint('SPXW', 'etrade', { cadenaExp: '2026-12-16', vencs: [], cadena: null, cadenaErr: 'The symbol SPXW is invalid' });
      assert(!/<select id="oCadExp"/.test(h0), 'sin lista de vencimientos (p. ej. tras cambiar de bróker) no hay selector, como antes', h0);
      const hr = pint('SPX', 'schwab', { orden: { x: 1 }, cadenaExp: '2026-12-16', cadena: { estado: 'REALTIME', filas: [], otraRaiz: ['SPXW'] } });
      assert(/es de «SPXW», no de «SPX» \(otro contrato\)\. Para cambiar el símbolo a SPXW, edita la orden\./.test(hr) && !/cadenaRaiz/.test(hr), 'con la orden ya revisada no se ofrece el enlace: dice que hay que editar la orden', hr);
      const hl = pint('TSLA', 'schwab', { cadenaExp: '2026-12-18', vencs: [{ ymd: '2026-12-18', tipo: 'WEEKLY' }] });
      assert(/<option value="2026-12-18" selected>12-18 s<\/option><\/select>/.test(hl) && !/sin lista/.test(hl), 'control: con la fecha en la lista, el selector como siempre', hl);
    }

    // ---- 12c'. cadenaRaiz: cambia el símbolo como si se escribiera (mismos manejadores), solo SPX ⇄ SPXW ----
    const armarRaiz = (sym, clave, ordExtra, formExp) => {
      const ev = [], toasts = []; let repintes = 0;
      const oSym = nodo({ value: sym, disabled: false, dispatchEvent: (e) => { ev.push([e.type, e.bubbles, oSym.value]); return true; } });
      const R = construir(['cadenaRaiz'].concat(BASE), {
        $: (s) => s === '#oSym' ? oSym : null, leerFormOrden: () => ({ symbol: String(oSym.value).trim().toUpperCase(), expiracion: formExp == null ? '2026-12-16' : formExp }), toast: (t) => toasts.push(t),
        pintarCadena: () => { repintes++; }, Event: class { constructor(t, o) { this.type = t; this.bubbles = !!(o && o.bubbles); } },
      }, { prefijo: 'let _ord = null; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
      R.__setOrd(Object.assign({ broker: 'schwab', orden: null, cadenaClave: clave == null ? sym + '|2026-12-16' : clave, cadenaExp: '2026-12-16', cadena: { filas: [], otraRaiz: ['SPXW'] } }, ordExtra || {}));
      return { R, oSym, ev, toasts, repintes: () => repintes };
    };
    if (tiene('cadenaRaiz')) {
      const A = armarRaiz('SPX'); A.R.cadenaRaiz('SPXW');
      igual([A.oSym.value, A.ev, A.toasts.length], ['SPXW', [['input', true, 'SPXW'], ['change', true, 'SPXW']], 1], 'cadenaRaiz(SPXW): el símbolo pasa a SPXW y se disparan input y change (burbujean al modal)');
      const B = armarRaiz('TSLA'); B.R.cadenaRaiz('SPXW');
      const D = armarRaiz('SPX', 'TSLA|2026-12-16'); D.R.cadenaRaiz('SPXW');
      const E = armarRaiz('SPX'); E.R.cadenaRaiz("SPXW');alert(1);//");
      const F = armarRaiz('SPXW'); F.R.cadenaRaiz('spxw');
      igual([B.oSym.value, B.ev.length, D.oSym.value, D.ev.length, E.oSym.value, E.ev.length, F.ev.length], ['TSLA', 0, 'SPX', 0, 'SPX', 0, 0],
        'cinturón: no cambia entre subyacentes distintos, ni si la cadena a la vista es de otro símbolo, ni con texto raro, ni al mismo símbolo');
      // rev 2: un enlace VIEJO que siguiera en pantalla (refresco en vuelo) no cambia nada tras cambiar de bróker, de vencimiento,
      // con la revisión de la orden hecha, sin cadena, o si esa cadena no dijo que la fecha es de SPXW; solo repinta
      const casos = {
        'cambio a E*TRADE': armarRaiz('SPX', null, { broker: 'etrade', cadena: null }),
        'revisión hecha (_ord.orden)': armarRaiz('SPX', null, { orden: { x: 1 } }),
        'sin cadena': armarRaiz('SPX', null, { cadena: null }),
        'cadena sin otraRaiz': armarRaiz('SPX', null, { cadena: { filas: [], otraRaiz: [] } }),
        'otro vencimiento en el formulario': armarRaiz('SPX', null, null, '2026-12-18'),
        'otra fecha elegida en el selector con el refresco en vuelo': armarRaiz('SPX', 'SPX|2026-12-16', { cadenaExp: '2026-12-18' }, '2026-12-18'),
      };
      const dis = armarRaiz('SPX'); dis.oSym.disabled = true; casos['campo deshabilitado'] = dis;
      Object.keys(casos).forEach(k => { const X = casos[k]; X.R.cadenaRaiz('SPXW'); igual([X.oSym.value, X.ev.length, X.repintes() > 0], ['SPX', 0, true], `cadenaRaiz no hace nada (solo repinta) con: ${k}`); });
      assert(/\bcadenaElegir, cadenaRaiz, cadenaRefrescar: /.test(FUENTE), 'MZ.cadenaRaiz está expuesto para el enlace de la cadena');
    } else C.falla('cadenaRaiz no existe', 'falta el arreglo de la revisión v79');

    // ---- 12d. bidDeContrato (el bid del corte) por Schwab ----
    const armarBid = (resp) => {
      const reg = { sw: [] };
      const B = construir(['bidDeContrato', 'bidDeCadena', 'parsearCadenaSchwab', 'parsearCadena', 'swMensajeError', 'etError'].concat(BASE, V79_F), {
        swRead: (p, query) => { reg.sw.push({ path: p, query }); return Promise.resolve(resp); }, conTope: (pr) => pr, etCreds: () => null, etRead: () => Promise.reject(new Error('no')),
      }, { consts: ['num2'].concat(V79_C) });
      return { B, reg };
    };
    {
      const { B, reg } = armarBid(cadena3V());
      // v80 (spec82 C6): bidDeContrato devuelve { bid, estado } (antes el número): mismo bid, y el estado de la cadena de Schwab
      const bid = await B.bidDeContrato({ broker: 'schwab', symbol: 'SPXW', direccion: 'CALL', strike: 6060, expiracion: '2026-12-18' });
      igual([reg.sw[0] && reg.sw[0].query.symbol, bid], ['$SPX', { bid: 20.1, estado: 'REALTIME' }], 'el bid del corte de una SPXW por Schwab: pide «$SPX» y usa el bid de la SPXW (20.10), no el del SPX AM (11.10)');
      const { B: B2 } = armarBid(cadena3V());
      igual(await B2.bidDeContrato({ broker: 'schwab', symbol: 'SPX', direccion: 'PUT', strike: 6060, expiracion: '2026-12-18' }), { bid: 25.1, estado: 'REALTIME' }, 'y el de un SPX AM, el suyo (PUT 25.10)');
    }
  }

  // ════════════════ 9. el módulo entero carga · la versión v80 ════════════════
  {
    const W = C.cargarModuloEntero({ src: './app/main.js?v=81' });
    assert(W.cargo, 'app/main.js entero se evalúa en el DOM de juguete', W.error);
    const fs = require('fs'), raiz = path.join(path.dirname(process.argv[2]), '..');
    let INDEX = '', SW = '';
    try { INDEX = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8'); SW = fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8'); } catch (_) {}
    assert(/config\.js\?v=81"/.test(INDEX) && /app\/main\.js\?v=81"/.test(INDEX) && /const VER = 'mesa2-v70';/.test(SW), 'la versión es la v81 (index ?v=81 en config.js y app/main.js, sw mesa2-v70)');
  }
  C.resumen();
})().catch(e => { C.falla('excepción inesperada', String(e && e.stack || e)); C.resumen(); });
