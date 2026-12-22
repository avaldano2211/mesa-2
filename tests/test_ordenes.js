#!/usr/bin/env node
/* Pruebas de las órdenes (E*TRADE): construirOrden, validarOrden, normalizarRemota
   (FILLED / CANCELED parcial), etiquetaOrden, textoBotonPreview, filaOrdenDe,
   propositoDe, semaforoRango y, desde la v83 (Schwab fuera de la app: «saca a
   thinkorswim porque no lo uso para nada»), que una orden de Schwab ya no se revisa,
   ni se envía, ni se cancela desde la Mesa.
   Funciones REALES del fuente con dependencias falsas (casa_pruebas.js).
   Uso: node test_ordenes.js mesa-2-app/app/main.js */
'use strict';
const path = require('path');
const C = require(path.join(__dirname, 'casa_pruebas.js'))(process.argv[2], 'test_ordenes.js');
const { FUENTE, assert, igual, cerca, construir, esc, usd, BROKER_NOMBRE, localStorageFalso, nodo, sbFalso } = C;

const f = (x) => Object.assign({ symbol: 'spy ', tipo: 'CALL', accion: 'compra', strike: '769', expiracion: '2026-09-26', cantidad: '2', priceType: 'LIMIT', limitPrice: '3.30', stopPrice: '', offsetValue: '', orderTerm: 'GTC', clientOrderId: 'mzprueba1' }, x || {});

// ════════════════ 1. construirOrden: la forma EXACTA del contrato app↔proxy (E*TRADE) ════════════════
{
  const O = construir(['construirOrden', 'clientOrderIdNuevo'], {});
  const o = O.construirOrden(f());
  igual([o.orderType, o.clientOrderId, o.Order.length], ['OPTN', 'mzprueba1', 1], 'una opción: orderType OPTN, con el clientOrderId dado');
  const ord = o.Order[0];
  igual([ord.priceType, ord.orderTerm, ord.marketSession, ord.allOrNone, ord.limitPrice], ['LIMIT', 'GOOD_UNTIL_CANCEL', 'REGULAR', false, 3.3], 'LIMIT GTC: GOOD_UNTIL_CANCEL, sesión REGULAR, sin allOrNone, límite numérico');
  const ins = ord.Instrument[0];
  igual([ins.orderAction, ins.quantityType, ins.quantity], ['BUY_OPEN', 'QUANTITY', 2], 'compra de opción = BUY_OPEN con cantidad entera');
  igual(ins.Product, { securityType: 'OPTN', symbol: 'SPY', callPut: 'CALL', expiryYear: 2026, expiryMonth: 9, expiryDay: 26, strikePrice: 769 }, 'el Product lleva el símbolo en mayúsculas sin espacios, la expiración en tres campos y el strike numérico');
  igual(O.construirOrden(f({ accion: 'venta' })).Order[0].Instrument[0].orderAction, 'SELL_CLOSE', 'venta de opción = SELL_CLOSE');
  igual(O.construirOrden(f({ tipo: 'PUT' })).Order[0].Instrument[0].Product.callPut, 'PUT', 'PUT va como PUT');
  igual(O.construirOrden(f({ orderTerm: 'DAY' })).Order[0].orderTerm, 'GOOD_FOR_DAY', 'DAY = GOOD_FOR_DAY');
  const eq = O.construirOrden(f({ tipo: 'EQ', accion: 'venta', cantidad: '10.7' }));
  igual([eq.orderType, eq.Order[0].Instrument[0].orderAction, eq.Order[0].Instrument[0].quantity, eq.Order[0].Instrument[0].Product], ['EQ', 'SELL', 10, { securityType: 'EQ', symbol: 'SPY' }], 'una acción: EQ, SELL/BUY y cantidad truncada a entero');
  igual(O.construirOrden(f({ tipo: 'EQ' })).Order[0].Instrument[0].orderAction, 'BUY', 'compra de acción = BUY');
  const st = O.construirOrden(f({ priceType: 'STOP', stopPrice: '2.5', limitPrice: '' })).Order[0];
  igual([st.stopPrice, 'limitPrice' in st], [2.5, false], 'STOP lleva stopPrice y no limitPrice');
  const tr = O.construirOrden(f({ priceType: 'TRAILING_STOP_PRCT', offsetValue: '15', limitPrice: '' })).Order[0];
  igual([tr.offsetType, tr.offsetValue, 'limitPrice' in tr], ['TRAILING_STOP_PRCT', 15, false], 'trailing stop: offsetType + offsetValue');
  igual('limitPrice' in O.construirOrden(f({ priceType: 'MARKET' })).Order[0], false, 'MARKET no lleva precio');
  const sinId = O.construirOrden(f({ clientOrderId: undefined }));
  assert(/^mz[a-z0-9]{1,18}$/.test(sinId.clientOrderId) && sinId.clientOrderId.length <= 20, 'sin clientOrderId se genera uno ≤ 20 alfanumérico que empieza por mz', sinId.clientOrderId);
  // 200 instantes DISTINTOS: dos ids del mismo milisegundo solo se distinguen por 4 letras al azar
  // (36⁴ = 1,68 M valores), y 200 en un mismo ms chocaban ~1 % de las veces sin que el código fallara.
  const ids = new Set(Array.from({ length: 200 }, (_, i) => O.clientOrderIdNuevo(1700000000000 + i)));
  igual(ids.size, 200, 'clientOrderIdNuevo no repite (200 instantes seguidos, todos distintos)');
  igual(O.clientOrderIdNuevo(0).slice(0, 3), 'mz0', 'lleva el tiempo en base 36');
}

// ════════════════ 2. v83 · Schwab salió de la app: sin constructor ni fila de órdenes de Schwab ════════════════
{
  igual(['construirOrdenSchwab', 'filaOrdenSchwab', 'ordenPreviewSchwab', 'ordenPlaceSchwab', 'cancelarOrdenSchwab', 'resumenPreviewSchwab', 'swMensajeError', 'swPost', 'swRead', 'swCreds']
    .filter(n => new RegExp('\\nfunction ' + n + '\\(|\\nasync function ' + n + '\\(').test(FUENTE)), [], '(v83) ninguna función de órdenes ni de sesión de Schwab');
  assert(!/\/schwab\//.test(FUENTE), '(v83) ninguna ruta /schwab/… del proxy');
}

// ════════════════ 2b. osiDe / desOsi (no son de Schwab: E*TRADE las usa en osiKey de posiciones y órdenes) ════════════════
{
  const S = construir(['osiDe', 'desOsi'], {});
  igual(S.osiDe('spy', '2026-09-26', 769, 'CALL'), 'SPY   260926C00769000', 'OSI: símbolo a 6, yymmdd, C/P y strike × 1000 a 8 dígitos');
  igual(S.osiDe('NVDA', '2026-10-03', 180.5, 'PUT'), 'NVDA  261003P00180500', 'un strike con medio dólar');
  igual(S.desOsi('NVDA  261003P00180500'), { symbol: 'NVDA', expiracion: '2026-10-03', strike: 180.5, direccion: 'PUT' }, 'desOsi deshace osiDe');
  igual(S.desOsi(S.osiDe('SPY', '2026-09-26', 769, 'CALL')).strike, 769, 'ida y vuelta');
  igual(S.desOsi('rarísimo'), null, 'un OSI mal formado → null');
}

// ════════════════ 3. validarOrden ════════════════
{
  const V = construir(['validarOrden'], {}, { consts: ['PRICE_TYPES'] });
  igual(V.validarOrden(f()), null, 'un formulario completo es válido');
  igual(V.validarOrden(f({ symbol: 'toolong1' })), 'Ticker inválido (1 a 6 letras).', 'ticker de 7 letras');
  igual(V.validarOrden(f({ symbol: 'brk.b' })), null, 'BRK.B (con punto) vale');
  igual(V.validarOrden(f({ tipo: 'FUT' })), 'Tipo inválido.', 'tipo raro');
  igual(V.validarOrden(f({ accion: 'hold' })), 'Acción inválida.', 'acción rara');
  igual(V.validarOrden(f({ cantidad: '1.5' })), 'La cantidad es un entero mayor que 0.', 'cantidad fraccionaria');
  igual(V.validarOrden(f({ cantidad: '0' })), 'La cantidad es un entero mayor que 0.', 'cantidad 0');
  igual(V.validarOrden(f({ strike: '' })), 'Falta el strike.', 'sin strike');
  igual(V.validarOrden(f({ expiracion: '26-09-26' })), 'Falta la expiración.', 'expiración mal formada');
  igual(V.validarOrden(f({ tipo: 'EQ', strike: '', expiracion: '' })), null, 'una acción no necesita strike ni expiración');
  igual(V.validarOrden(f({ priceType: 'STOP_LIMIT' })), 'Tipo de precio inválido.', 'STOP_LIMIT no está en el formulario');
  igual(V.validarOrden(f({ limitPrice: '' })), 'Falta el precio límite.', 'LIMIT sin precio');
  igual(V.validarOrden(f({ priceType: 'STOP', stopPrice: '0' })), 'Falta el precio stop.', 'STOP sin precio');
  igual(V.validarOrden(f({ priceType: 'TRAILING_STOP_PRCT', offsetValue: '100' })), 'El trailing stop es un % entre 0 y 100.', 'trailing de 100%');
  igual(V.validarOrden(f({ priceType: 'MARKET', limitPrice: '' })), null, 'MARKET no necesita precio');
  igual(V.validarOrden(f({ orderTerm: 'GOOD_UNTIL_CANCEL' })), 'Término inválido.', 'el término del formulario es DAY|GTC');
  igual(V.validarOrden(null), 'Ticker inválido (1 a 6 letras).', 'null no revienta');
}

// ════════════════ 4. normalizarRemota: FILLED, CANCELED parcial, vivas ════════════════
{
  const N = construir(['normalizarRemota', 'estadoLocalDe'], {});
  const et = (status, insts, extra) => ({ OrderDetail: [Object.assign({ status, Instrument: insts }, extra || {})] });
  const r1 = N.normalizarRemota('etrade', et('OPEN', [{ filledQuantity: 0, orderedQuantity: 2 }]));
  igual([r1.st, r1.nuevo, r1.qty, r1.vivo, r1.parcial], ['OPEN', null, 0, 'OPEN', null], 'E*TRADE OPEN: sigue activa');
  const r2 = N.normalizarRemota('etrade', et('EXECUTED', [{ filledQuantity: 2, averageExecutionPrice: 1.5 }], { executedTime: Date.parse('2026-09-24T14:00:00Z') }));
  igual([r2.nuevo, r2.qty, r2.fill, r2.ejecutadaAt], ['ejecutada', 2, 1.5, '2026-09-24T14:00:00.000Z'], 'EXECUTED: ejecutada con cantidad, precio y hora de ejecución');
  igual(N.normalizarRemota('etrade', et('INDIVIDUAL_FILLS', [{ filledQuantity: 1, averageExecutionPrice: 1.5 }, { filledQuantity: 1, averageExecutionPrice: 1.7 }])).fill, 1.6, 'varios fills: precio PROMEDIO ponderado');
  const r3 = N.normalizarRemota('etrade', et('CANCELLED', [{ filledQuantity: 1, averageExecutionPrice: 1.5, orderedQuantity: 3 }]));
  igual([r3.nuevo, r3.qty, r3.parcial], ['ejecutada', 1, { llenados: 1, pedidos: 3, final: 'CANCELLED' }], 'CANCELLED con contratos llenados = ejecución PARCIAL: lo llenado cuenta');
  igual(N.normalizarRemota('etrade', et('CANCELLED', [{ filledQuantity: 0 }])).nuevo, 'cancelada', 'CANCELLED sin fills = cancelada');
  igual(N.normalizarRemota('etrade', et('EXPIRED', [{ filledQuantity: 0 }])).nuevo, 'expirada', 'EXPIRED = expirada');
  igual(N.normalizarRemota('etrade', et('REJECTED', [])).nuevo, 'rechazada', 'REJECTED = rechazada');
  igual(N.normalizarRemota('etrade', et('OPEN', [{ filledQuantity: 1, averageExecutionPrice: 1.5, orderedQuantity: 3 }])).vivo, 'PARTIAL', 'OPEN con contratos llenados = PARCIAL (viva)');
  igual(N.normalizarRemota('etrade', et('CANCEL_REQUESTED', [{ filledQuantity: 1, averageExecutionPrice: 1.5 }])).vivo, 'CANCEL_REQUESTED', 'CANCEL_REQUESTED con fills sigue diciendo CANCEL_REQUESTED, no PARCIAL');
  igual(N.normalizarRemota('etrade', { OrderDetail: { status: 'OPEN', Instrument: { filledQuantity: 0 } } }).st, 'OPEN', 'OrderDetail e Instrument como objeto suelto también se leen');
  assert(/^\d{4}-\d{2}-\d{2}T/.test(N.normalizarRemota('etrade', et('EXECUTED', [{ filledQuantity: 1, averageExecutionPrice: 1 }])).ejecutadaAt), 'sin executedTime se usa AHORA como hora de ejecución');
  igual([N.estadoLocalDe('executed'), N.estadoLocalDe('CANCELLED'), N.estadoLocalDe('OPEN'), N.estadoLocalDe(null)], ['ejecutada', 'cancelada', null, null], 'estadoLocalDe: mapa E*TRADE → local, null = sigue activa');
  // v83: la rama de Schwab salió (sus órdenes ya no se vigilan); normalizarRemota es solo de E*TRADE
  assert(!/schwab/i.test(C.extraer('normalizarRemota').split('\n').slice(1).join('\n')), '(v83) normalizarRemota sin rama de Schwab');
}

// ════════════════ 5. etiquetaOrden y textoBotonPreview ════════════════
{
  const E = construir(['etiquetaOrden', 'textoBotonPreview'], {});
  igual(E.etiquetaOrden({ estado: 'enviada' }), 'ACTIVA', 'enviada sin detalle = ACTIVA');
  igual(E.etiquetaOrden({ estado: 'enviada', respuesta: { _vivo: { status: 'CANCEL_REQUESTED' } } }), 'CANCELANDO', 'con cancelación pedida = CANCELANDO');
  igual(E.etiquetaOrden({ estado: 'enviada', respuesta: { _vivo: { status: 'PENDING_CANCEL' } } }), 'CANCELANDO', 'PENDING_CANCEL (de una fila vieja de Schwab) también CANCELANDO');
  igual(E.etiquetaOrden({ estado: 'enviada', respuesta: { _vivo: { status: 'PARTIAL' } } }), 'PARCIAL', 'llenada en parte = PARCIAL');
  igual(E.etiquetaOrden({ estado: 'enviada', respuesta: { _etrade: { OrderDetail: [{ status: 'CANCEL_REQUESTED' }] } } }), 'CANCELANDO', 'el detalle sincronizado de E*TRADE también vale');
  igual(E.etiquetaOrden({ estado: 'enviada', respuesta: { _vivo: { status: 'OPEN' }, _etrade: { OrderDetail: [{ status: 'CANCEL_REQUESTED' }] } } }), 'ACTIVA', 'y el estado vivo más reciente manda sobre el detalle viejo');
  igual(E.etiquetaOrden({ estado: 'error' }), 'VERIFICA', 'sin respuesta clara = VERIFICA (jamás inventar éxito)');
  igual([E.etiquetaOrden({ estado: 'ejecutada' }), E.etiquetaOrden({ estado: 'preview' }), E.etiquetaOrden({})], ['EJECUTADA', 'PREVIEW', ''], 'los demás estados en mayúsculas');
  igual([E.textoBotonPreview('schwab'), E.textoBotonPreview('etrade'), E.textoBotonPreview(undefined)], ['Vista previa en E*TRADE', 'Vista previa en E*TRADE', 'Vista previa en E*TRADE'], '(v83) el botón siempre es el de E*TRADE (sin «Revisar orden» de Schwab)');
}

// ════════════════ 6. filaOrdenDe, propositoDe, semaforoRango, totales y presupuesto ════════════════
{
  const F = construir(['filaOrdenDe', 'construirOrden', 'clientOrderIdNuevo', 'propositoDe', 'semaforoRango', 'rangoValido', 'totalOrden', 'cantidadPorPresupuesto', 'presupuestoTicket', 'recortarJson', 'mensajeError', 'etError'], { presupuestoPct: () => 35 });
  const fila = F.filaOrdenDe(f(), F.construirOrden(f()), { proposito: 'entrada', senal_id: 9 });
  igual(fila, { broker: 'etrade', client_order_id: 'mzprueba1', symbol: 'SPY', security_type: 'OPTN', direccion: 'CALL', strike: 769, expiracion: '2026-09-26', accion: 'BUY_OPEN', cantidad: 2, price_type: 'LIMIT', limit_price: 3.3, stop_price: null, offset_value: null, order_term: 'GOOD_UNTIL_CANCEL', proposito: 'entrada', senal_id: 9 }, 'la fila de la bitácora sale de la orden construida, con lo extra fusionado');
  const filaEq = F.filaOrdenDe(f({ tipo: 'EQ' }), F.construirOrden(f({ tipo: 'EQ' })));
  igual([filaEq.security_type, filaEq.direccion, filaEq.strike, filaEq.expiracion, filaEq.accion], ['EQ', null, null, null, 'BUY'], 'una acción: sin dirección, strike ni expiración');
  igual(F.filaOrdenDe(f({ priceType: 'TRAILING_STOP_PRCT', offsetValue: '12', accion: 'venta', limitPrice: '' }), F.construirOrden(f({ priceType: 'TRAILING_STOP_PRCT', offsetValue: '12', accion: 'venta', limitPrice: '' }))).offset_value, 12, 'el trailing viaja en offset_value');
  igual([F.propositoDe({ accion: 'compra' }), F.propositoDe({ accion: 'venta', priceType: 'LIMIT' }), F.propositoDe({ accion: 'venta', priceType: 'LIMIT' }, { proposito: 'salida_corte' }), F.propositoDe({ accion: 'venta', priceType: 'TRAILING_STOP_PRCT' }), F.propositoDe({ accion: 'venta', priceType: 'MARKET' })],
    ['entrada', 'salida_gtc', 'salida_corte', 'salida_stop', 'otro'], 'propositoDe: entrada / salida_gtc / salida_corte (del corte) / salida_stop / otro');
  const rango = { lo: 35, hi: 90 };
  igual([F.semaforoRango(0.5, rango), F.semaforoRango(0.95, rango), F.semaforoRango(1.0, rango), F.semaforoRango(0.30, rango), F.semaforoRango(0.2, rango)], ['ok', 'aviso', 'alto', 'aviso', 'alto'], 'semáforo: dentro ok, en el borde del 15% aviso, fuera alto (por arriba y por abajo)');
  igual([F.semaforoRango(0.5, null), F.semaforoRango(0.5, { lo: 90, hi: 35 }), F.semaforoRango(0, rango), F.semaforoRango(0.5, { lo: null, hi: 90 })], [null, null, null, null], 'sin rango, rango invertido o sin prima no se juzga (null)');
  igual([F.totalOrden(f({ limitPrice: '2.5', cantidad: '3' })), F.totalOrden(f({ tipo: 'EQ', limitPrice: '2.5', cantidad: '3' })), F.totalOrden(f({ priceType: 'STOP', stopPrice: '2', cantidad: '1' })), F.totalOrden(f({ priceType: 'MARKET' })), F.totalOrden(f({ limitPrice: '' }))], [750, 7.5, 200, null, null], 'total: cantidad × precio × 100 en opciones (× 1 en acciones); sin precio, null');
  igual([F.cantidadPorPresupuesto(3500, 2.5, true), F.cantidadPorPresupuesto(3500, 2.5, false), F.cantidadPorPresupuesto(100, 2.5, true), F.cantidadPorPresupuesto(3500, 0, true), F.cantidadPorPresupuesto(null, 2.5, true)], [14, 1400, 1, null, null], 'contratos por presupuesto: ⌊presupuesto ÷ (precio × 100)⌋, mínimo 1; sin precio o presupuesto, null');
  igual([F.presupuestoTicket({ saldoBroker: 10000 }, 35), F.presupuestoTicket({ saldoBroker: 10000 }), F.presupuestoTicket({ saldoBroker: 0 }, 35), F.presupuestoTicket(null, 35)], [3500, 3500, null, null], 'presupuesto del ticket: % del saldo del bróker; sin saldo, null');
  igual(F.recortarJson({ a: 1 }), { a: 1 }, 'un JSON pequeño pasa tal cual');
  const grande = F.recortarJson({ t: 'x'.repeat(5000) }, 4096);
  assert(grande._recortado === true && grande.bytes > 4096 && grande.texto.length === 4096 - 80, 'uno grande se recorta y se dice (bytes y texto truncado)');
  igual(F.recortarJson(null), {}, 'null → {}');
  igual([F.mensajeError(null), F.mensajeError({ status: 404, data: {} }), F.mensajeError({ status: 403, data: {} }), F.mensajeError({ status: 500, data: {} }), F.mensajeError({ status: 200, data: {} })],
    ['sin respuesta del proxy', 'El proxy aún no tiene esta ruta de órdenes (despliegue pendiente en el VPS).', 'Órdenes desactivadas en el proxy.', 'HTTP 500', null], 'mensajeError por código cuando no hay texto');
  igual([F.mensajeError({ status: 400, data: { Error: { message: 'Insufficient funds' } } }), F.mensajeError({ status: 403, data: { error: 'no permitido' } })], ['Insufficient funds', 'no permitido'], 'y el texto literal de E*TRADE o del proxy cuando lo hay');
}

// ════════════════ 8. v83 · una orden de Schwab no va a ningún lado; la tarjeta ════════════════
{
  const prev = C.extraer('ordenPreview'), place = C.extraer('ordenPlace');
  assert(/if \(\(_ord\.broker \|\| 'etrade'\) === 'schwab'\) \{ err\.textContent = 'Schwab ya no se opera desde la Mesa: esta orden no se envía a ningún bróker\.'; return; \}/.test(prev), '(v83) ordenPreview: una orden con bróker Schwab corta con su aviso');
  assert(prev.indexOf('validarOrden(f)') < prev.indexOf("=== 'schwab'") && prev.indexOf("=== 'schwab'") < prev.indexOf('etCreds()'), '(v83) …tras validar y antes de tocar E*TRADE');
  assert(/if \(\(_ord\.broker \|\| 'etrade'\) === 'schwab'\) \{ err\.textContent = 'Schwab ya no se opera desde la Mesa: no se envió nada\.'; return; \}/.test(place) && place.indexOf("=== 'schwab'") < place.indexOf("etPost("), '(v83) ordenPlace: una orden de Schwab no se envía (antes de cualquier POST)');
  assert(place.indexOf('pedirPin()') < place.indexOf('etPost(') && place.indexOf('if (_ord !== o0) return;') > place.indexOf('pedirPin()') && place.indexOf('if (_ord !== o0) return;') < place.indexOf('etPost('), 'el PIN y la identidad del formulario van ANTES del envío');
  assert(/if \(broker === 'schwab'\) \{ toast\('Schwab ya no se opera desde la Mesa: cancélala en Schwab\.'\); return false; \}/.test(C.extraer('cancelarOrden')), '(v83) cancelarOrden: una de Schwab no se cancela desde la Mesa');
  const T = construir(['tarjetaOrden', 'etiquetaOrden', 'planCongelado', 'gtcLimite', 'fmtFechaNY'], { esc, BROKER_NOMBRE });
  const o = { id: 3, estado: 'enviada', broker: 'schwab', symbol: 'NVDA', direccion: 'CALL', strike: 180, expiracion: '2026-10-03', accion: 'BUY_OPEN', cantidad: 2, price_type: 'LIMIT', limit_price: 2.1, order_term: 'GOOD_UNTIL_CANCEL', proposito: 'entrada', orden_id_ext: '999', creado_at: '2026-09-24T14:00:00Z', preview: { _mz: { plan_pct: 10, stop_pct: 20, gtc_auto: true } }, overrides: ['Antes de las 10:30 ET'] };
  const h = T.tarjetaOrden(o);
  assert(/chip c-vig">ACTIVA/.test(h) && /chip c-esp">Charles Schwab/.test(h), 'la tarjeta (historia) dice ACTIVA y el bróker cuando no es E*TRADE', h.slice(0, 200));
  assert(/NVDA CALL 180 · 03 oct/.test(h) && /BUY_OPEN ×2/.test(h) && /entrada · límite \$2\.10 · GTC · #999/.test(h), 'contrato, acción, propósito, precio, término y número del bróker');
  assert(!/MZ\.cancelarOrden\(/.test(h), '(v83) una orden vieja de Schwab ya no ofrece Cancelar (se cancela en Schwab)');
  assert(/MZ\.cancelarOrden\(3, '999', 'etrade'\)/.test(T.tarjetaOrden({ ...o, broker: 'etrade' })), 'el botón Cancelar de E*TRADE lleva el bróker');
  assert(/ENVÍA sola la venta GTC \+10% \(≈ \$2\.33\)/.test(h), 'una compra activa anuncia la GTC automática con el plan CONGELADO en la orden (10%)');
  assert(/override: Antes de las 10:30 ET/.test(h), 'y los overrides quedan a la vista');
  assert(/te abre la venta GTC \+35%/.test(T.tarjetaOrden({ ...o, broker: 'etrade', preview: { _mz: { gtc_auto: false } } })), 'con la casilla apagada: «te abre» (no envía), y sin anotación de plan = 35%');
  assert(!/venta GTC/.test(T.tarjetaOrden({ ...o, accion: 'SELL_CLOSE' })), 'una venta no anuncia GTC automática');
  assert(/chip c-vet">VERIFICA/.test(T.tarjetaOrden({ ...o, estado: 'error' })) && /revísala en la app de Charles Schwab antes de repetirla/.test(T.tarjetaOrden({ ...o, estado: 'error' })), 'en error: VERIFICA y la instrucción de revisar en el bróker antes de repetir');
  assert(!/Cancelar</.test(T.tarjetaOrden({ ...o, orden_id_ext: null })), 'sin número del bróker no hay botón Cancelar');
}

// ════════════════ 9. v83 · ordenPlace con un formulario de Schwab: nada sale hacia ningún bróker ════════════════
function armar(E) {
  E = Object.assign({ armado: true }, E || {});
  const reg = { err: nodo(), btn: nodo({ tagName: 'BUTTON' }), posts: [], updates: [] };
  const nodos = { '#oErr': reg.err, '#oBtnPlace': reg.btn };
  const sb = sbFalso((tabla, cadena) => { if (cadena[0][0] === 'update') reg.updates.push(cadena[0][1][0]); return { data: [], error: null }; });
  const deps = { $: (s) => nodos[s] || null, sesionActiva: { user: { id: 'u1' } }, sb, armadoHasta: () => (E.armado ? Date.now() + 60000 : 0), pedirPin: async () => true,
    etCreds: () => ({ token: 't' }), etPost: async (cr, p, body) => { reg.posts.push([p, body]); return { status: 200, data: {} }; }, swPost: async (p, body) => { reg.posts.push([p, body]); return { status: 200, data: {} }; },
    mensajeError: () => null, etError: () => null, toast: () => {}, cerrarOrden: () => {}, ruta: () => {}, alert: () => {}, bloquearFormOrden: () => {} };
  const M = construir(['ordenPlace'], deps, { prefijo: 'let _ord = null; let _escriturasBroker = 0; function __setOrd(v) { _ord = v; }', extras: ['__setOrd'] });
  return { M, reg };
}
(async () => {
  {
    const { M, reg } = armar();
    const A = { pre: { proposito: 'entrada' }, broker: 'schwab', orden: { orderType: 'LIMIT' }, previewIds: [{ schwab: true }], filaId: 301, accountIdKey: 'HASH1', caduca: Date.now() + 60000 };
    M.__setOrd(A);
    await M.ordenPlace();
    igual([reg.posts.length, reg.updates.length, reg.err.textContent], [0, 0, 'Schwab ya no se opera desde la Mesa: no se envió nada.'], '(v83) un formulario de Schwab (p. ej. abierto antes de actualizar): ni un POST, nada anotado, y se dice');
  }
  C.resumen();
})().catch(e => { console.log('FALLA: excepción inesperada → ' + (e && e.stack || e)); process.exit(1); });
