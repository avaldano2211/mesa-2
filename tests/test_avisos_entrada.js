#!/usr/bin/env node
/* Pruebas de la v74 (spec75) · EL AVISO DE «CUÁNDO ENTRAR». Andrés, 12-dic-2026: «me gusta el modelo de notificaciones de
   Mesa de Mercado pero me gusta el modelo de Mesa 2.0», «quiero mejorar el aviso de cuándo entrar», «ok, arranca con los
   cambios en mesa 2.0». Lo que se prueba:
     B0. broker_trades PAGINADO (leerBrokerTradesTodos): con más de 1000 filas las vistas las ven todas (antes, 1000)
     B1. la franja «Este aparato no recibe tus avisos de entrada» (estado, HTML, caché, «Ocultar hasta mañana», Activar)
     B2. la clave de la señal, sw.js (requireInteraction, la clave en el mensaje 'navegar' y en ./?senal=…#/copiloto), la app
         con ?senal= al cargar (marca vista, resalta, limpia la URL) y con el mensaje del SW
     B3. tarjeta flotante + doble tono por Realtime (una vez por señal), campana, panel de 10 días, «Te perdiste…»
     B4. «vale hasta 9:47 ET» / «caducada hace N min» y la advertencia junto a «Operar en…»
     B5. «Esta compra va contra la señal de hoy (CT15A CALL 9:32 ET)» en la orden, SIN override
     y que lo que no se tocó sigue byte a byte como en la v73.
   rev (jueces): B0 por clave (un borrado entre páginas no salta filas); el respaldo de 60 s de Realtime también saca tarjeta y
   tono; «Te perdiste» con la lectura del focus fallida (sin gastar los 20 s, reintento, focus con 1,2 s); el audio de iOS
   suspendido tras el fondo se reanuda; las tarjetas no tapan un cuadro abierto; una CT15 que entra mientras carga el contexto
   de la orden no se pierde.
   Funciones REALES del fuente (casa_pruebas.js): nada se reimplementa. Datos de juguete (nada de Andrés).
   Uso: node test_avisos_entrada.js mesa-2-app/app/main.js */
'use strict';
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const { execFileSync } = require('child_process');
const casa = require(path.join(__dirname, 'casa_pruebas.js'));
const C = casa(process.argv[2], 'test_avisos_entrada.js');
const { FUENTE, assert, igual, construir, extraer, esc, haceCuanto, nodo, sbFalso, respirar } = C;
const RAIZ = path.join(path.dirname(path.resolve(process.argv[2])), '..');
const INDEX = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const SW = fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8');

// Lunes 14-dic-2026 (EST, UTC−5): la CT15A de TSLA suena a las 9:32:10 ET = 14:32:10Z y vale hasta las 9:47.
const DIA = '2026-12-14';
const T932 = Date.parse('2026-12-14T14:32:10Z');
const MIN = 60000;
const senal = (x) => Object.assign({ id: 101, fecha_ny: DIA, symbol: 'TSLA', estrategia_id: 'E8', direccion: 'CALL', titulo: '🐟 CT15A · COMPRAR CALL · TSLA',
  motivo: 'cambio de tendencia', creado_at: '2026-12-14T14:32:10Z', spot: 400,
  payload: { ticket: { symbol: 'TSLA', direccion: 'CALL', strike: 355, exp: '2026-12-12', ask: 1.85, spot: 400 } } }, x || {});

// Todas las funciones nuevas (puras y con estado) en UN módulo con sus dependencias reales donde se puede.
const PURAS = ['claveSenal', 'claveSenalValida', 'valeHastaSenal', 'horaCortaNY', 'validezSenal', 'textoValidezSenal', 'lineaValidezSenal', 'avisoCaducadaHtml',
  'attrSenal', 'etiquetaSenal', 'estrategiaSenal', 'normSimboloSenal', 'direccionSenal', 'nombreSenalCorto', 'contraSenalHoy', 'textoContraSenal', 'avisosContraOrden',
  'contratoTicketTxt', 'movimientoSenal', 'textoMovimientoSenal', 'haceSenalTxt', 'textoTePerdiste', 'avisoSenalHtml', 'avisosSenalHtml', 'senalesNoVistasHoy',
  'fusionarSenales', 'ymdMenosDias', 'panelSenalesHtml', 'avisoPushEstado', 'avisoPushHtml', 'idSenal', 'horaNY', 'ymdNY', 'fechaDiaMes', 'fechaCortaAviso'];
const P = construir(PURAS, { esc }, { consts: ['VALIDEZ_SENAL_MIN', 'ESTRATEGIAS_CONTRA', 'ETIQUETA_ESTRATEGIA', 'RE_CLAVE_SENAL', 'AV_SEN_MAX', 'SEN_AV_DIAS', 'ESTRATEGIA_NOMBRE', 'MESES_ES_C', 'MSG_IOS_INICIO'] });

(async () => {
  // ════════════════ 0. una sola fuente de verdad ════════════════
  {
    igual([P.VALIDEZ_SENAL_MIN, P.ESTRATEGIAS_CONTRA], [15, ['E8', 'E9']], 'VALIDEZ_SENAL_MIN = 15 y ESTRATEGIAS_CONTRA = E8/E9 (las mismas del worker 0.1.18)');
    igual((FUENTE.match(/^const VALIDEZ_SENAL_MIN = /mg) || []).length + (FUENTE.match(/^const ESTRATEGIAS_CONTRA = /mg) || []).length, 2, 'declaradas UNA vez cada una');
    igual((FUENTE.match(/VALIDEZ_SENAL_MIN \* 60000/g) || []).length, 1, 'los 15 min se cuentan en UN sitio (valeHastaSenal): todo lo demás pregunta a validezSenal');
    assert(/VALIDEZ_SENAL_MIN \* 60000/.test(extraer('valeHastaSenal')), '…que es valeHastaSenal');
  }

  // ════════════════ 1. B2 · la clave de la señal ════════════════
  {
    igual(P.claveSenal(senal()), '2026-12-14|TSLA|E8', 'claveSenal: fecha_ny|SYMBOL|estrategia_id, la misma que manda el worker en el push');
    igual(P.claveSenal(senal({ symbol: ' tsla ' })), '2026-12-14|TSLA|E8', 'el símbolo va en mayúsculas y sin espacios');
    igual(P.claveSenal(senal({ fecha_ny: null, creado_at: '2026-12-15T02:30:00Z' })), '2026-12-14|TSLA|E8', 'sin fecha_ny, la fecha NY de creado_at (las 21:30 ET del 14)');
    igual([P.claveSenal(senal({ estrategia_id: null })), P.claveSenal(senal({ symbol: "TS'LA" })), P.claveSenal(null), P.claveSenal({})], ['', '', '', ''], 'sin estrategia (señal de bloque), con un símbolo raro o sin nada: sin clave (no hay tarjeta que abrir)');
    igual([P.claveSenalValida(' 2026-12-14|SPX|E9 '), P.claveSenalValida("2026-12-14|TSLA|E8');alert(1)//"), P.claveSenalValida('2026-12-14|TSLA|E8<b>'), P.claveSenalValida(null), P.claveSenalValida('x|y|z')],
      ['2026-12-14|SPX|E9', '', '', '', ''], 'claveSenalValida: solo la forma de la casa (ni comillas, ni <>, ni otra cosa) — va tal cual en un onclick y en un selector');
    assert(/^const RE_CLAVE_SENAL = \/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\\\|\[A-Z\]\[A-Z0-9\.\]\{0,9\}\\\|\[A-Za-z0-9_\]\{1,12\}\$\/;/m.test(FUENTE)
      && SW.includes('/^\\d{4}-\\d{2}-\\d{2}\\|[A-Z][A-Z0-9.]{0,9}\\|[A-Za-z0-9_]{1,12}$/'), 'la app y sw.js validan la clave con la MISMA regla');
    igual(P.attrSenal(senal()), ' data-senal="2026-12-14|TSLA|E8"', 'la tarjeta lleva su clave en data-senal');
    igual(P.attrSenal({ symbol: 'TSLA' }), '', 'sin clave, sin atributo');
  }

  // ════════════════ 2. B4 · válida 15 min ════════════════
  {
    const s = senal();
    igual(P.valeHastaSenal(s), T932 + 15 * MIN, 'vale hasta creado_at + 15 min');
    igual([P.valeHastaSenal({}), P.valeHastaSenal({ creado_at: 'no' }), P.valeHastaSenal(null)], [null, null, null], 'sin fecha válida: null');
    const v1 = P.validezSenal(s, T932 + 7 * MIN);
    igual([v1.caducada, v1.hora, v1.min], [false, '9:47', 8], 'a las 9:39: vale, hasta las 9:47 (sin el cero de delante), faltan 8 min');
    igual(P.textoValidezSenal(v1), 'vale hasta 9:47 ET', '«vale hasta 9:47 ET»');
    igual(P.textoValidezSenal(P.validezSenal(s, T932 + 15 * MIN)), 'caducada ahora', 'justo a las 9:47:10: «caducada ahora»');
    igual(P.textoValidezSenal(P.validezSenal(s, T932 + 38 * MIN)), 'caducada hace 23 min', 'a las 10:10: «caducada hace 23 min»');
    igual(P.textoValidezSenal(P.validezSenal(s, T932 + 140 * MIN)), 'caducada hace 2 h 5 min', 'pasada la hora: «caducada hace 2 h 5 min»');
    igual(P.textoValidezSenal(P.validezSenal(s, T932 + 135 * MIN)), 'caducada hace 2 h', '…y «2 h» a secas en hora redonda');
    igual(P.lineaValidezSenal(s, T932 + MIN), '<div class="senval">vale hasta 9:47 ET</div>', 'la línea de la tarjeta, en oro (.senval)');
    igual(P.lineaValidezSenal(s, T932 + 20 * MIN), '<div class="senval cad">caducada hace 5 min</div>', 'caducada: atenuada (.senval.cad)');
    igual(P.lineaValidezSenal({ titulo: 'x' }, T932), '', 'sin creado_at: ni una línea inventada');
    igual(P.avisoCaducadaHtml(s, T932 + 20 * MIN), '<div class="sencadav">⚠ la señal caducó a las 9:47 ET</div>', 'junto a «Operar en…»: «la señal caducó a las 9:47 ET»');
    igual(P.avisoCaducadaHtml(s, T932 + MIN), '', 'mientras vale, ninguna advertencia');
    // verano (EDT): la misma regla con el horario de NY de ese día
    igual(P.validezSenal({ creado_at: '2026-10-12T13:31:27Z' }, Date.parse('2026-10-12T13:40:00Z')).hora, '9:46', 'en horario de verano (EDT) también: 9:31:27 → vale hasta 9:46');
  }

  // ════════════════ 3. etiquetas, dirección, contrato ════════════════
  {
    igual([P.etiquetaSenal(senal()), P.etiquetaSenal(senal({ estrategia_id: 'E9', titulo: 'x' })), P.etiquetaSenal(senal({ estrategia_id: 'E5', titulo: '🐟 E5 · COMPRAR PUT · SPY' })), P.etiquetaSenal({ estrategia_id: 'E8', titulo: 'nada' }), P.etiquetaSenal({ estrategia_id: 'E8', payload: { detector: 'E8 CT15A · cambio de tendencia' } })],
      ['CT15A', 'CT15B', 'E5', 'CT15A', 'CT15A'], 'etiquetaSenal: E8 = CT15A, E9 = CT15B (por el id aunque el título no lo diga), E5 tal cual, o el código del detector');
    igual([P.direccionSenal(senal()), P.direccionSenal(senal({ direccion: 'put' })), P.direccionSenal({ payload: { ticket: { direccion: 'PUT' } } }), P.direccionSenal({ direccion: 'X' })], ['CALL', 'PUT', 'PUT', ''], 'direccionSenal: CALL/PUT (la del ticket si falta); otra cosa, nada');
    igual(P.nombreSenalCorto(senal()), 'TSLA CALL CT15A', 'nombreSenalCorto: «TSLA CALL CT15A»');
    igual([P.normSimboloSenal('spxw'), P.normSimboloSenal(' SPX '), P.normSimboloSenal('TSLA')], ['SPX', 'SPX', 'TSLA'], 'SPXW = SPX');
    igual(P.contratoTicketTxt(senal()), '355C 12-dic', 'contratoTicketTxt: «355C 12-dic», como el push');
    igual(P.contratoTicketTxt(senal({ direccion: 'PUT', payload: { ticket: { strike: 737.5, exp: '2026-12-14', direccion: 'PUT' } } })), '737.5P 14-dic', 'un PUT con medio punto');
    igual([P.contratoTicketTxt({ payload: {} }), P.contratoTicketTxt({ payload: { ticket: { strike: 'x' } } }), P.contratoTicketTxt({ payload: { ticket: { strike: true } } }), P.contratoTicketTxt(null)], ['', '', '', ''], 'sin ticket o con un strike que no es número: nada (jamás un número inventado)');
  }

  // ════════════════ 4. B5 · contra la señal de hoy ════════════════
  {
    const ct = senal({ direccion: 'CALL' });
    const lista = [ct, senal({ id: 102, symbol: 'SPY', estrategia_id: 'E9', direccion: 'PUT', creado_at: '2026-12-14T14:33:00Z' })];
    igual((P.contraSenalHoy(lista, 'TSLA', 'PUT', DIA) || {}).id, 101, 'compra PUT de TSLA con la CT15A CALL de TSLA de hoy: va CONTRA');
    igual(P.contraSenalHoy(lista, 'TSLA', 'CALL', DIA), null, 'en la misma dirección: nada');
    igual(P.contraSenalHoy(lista.concat([senal({ id: 103, estrategia_id: 'E9', direccion: 'PUT' })]), 'TSLA', 'PUT', DIA), null, 'con señales de hoy en LAS DOS direcciones: nada (el día no filtra)');
    igual(P.contraSenalHoy([senal({ estrategia_id: 'E5', titulo: 'E5' })], 'TSLA', 'PUT', DIA), null, 'la de E5 no cuenta (alineados con E5 también se pierde)');
    igual(P.contraSenalHoy(lista, 'TSLA', 'PUT', '2026-12-15'), null, 'la señal de otro día no cuenta');
    igual(P.contraSenalHoy(lista, 'AAPL', 'PUT', DIA), null, 'otro símbolo: nada');
    igual((P.contraSenalHoy([senal({ symbol: 'SPX', direccion: 'PUT' })], 'SPXW', 'CALL', DIA) || {}).symbol, 'SPX', 'SPXW contra la señal de SPX: cuenta (mismo índice)');
    igual(P.contraSenalHoy(lista, 'TSLA', 'EQ', DIA), null, 'una acción (no CALL/PUT): nada');
    igual((P.contraSenalHoy([senal({ id: 9, creado_at: '2026-12-14T14:40:00Z', estrategia_id: 'E9' }), senal({ id: 8 })], 'TSLA', 'PUT', DIA) || {}).id, 8, 'con dos en contra: la más temprana');
    igual(P.textoContraSenal(ct), 'Esta compra va contra la señal de hoy (CT15A CALL 9:32 ET)', '«Esta compra va contra la señal de hoy (CT15A CALL 9:32 ET)»');
    const ctx = { senalesContra: lista };
    igual(P.avisosContraOrden({ accion: 'compra', tipo: 'PUT', symbol: 'TSLA' }, ctx, {}, DIA, T932 + MIN), ['Esta compra va contra la señal de hoy (CT15A CALL 9:32 ET)'], 'la orden: compra PUT TSLA → la advertencia');
    igual(P.avisosContraOrden({ accion: 'venta', tipo: 'PUT', symbol: 'TSLA' }, ctx, {}, DIA, T932), [], 'una VENTA (salida) nunca se advierte');
    igual(P.avisosContraOrden({ accion: 'compra', tipo: 'CALL', symbol: 'TSLA' }, ctx, {}, DIA, T932), [], 'a favor: nada');
    const pre = { symbol: 'TSLA', senal_creado_at: '2026-12-14T14:32:10Z' };
    igual(P.avisosContraOrden({ accion: 'compra', tipo: 'CALL', symbol: 'TSLA' }, ctx, pre, DIA, T932 + 20 * MIN), ['La señal caducó a las 9:47 ET'], 'desde «Operar en…» con la señal caducada: «La señal caducó a las 9:47 ET»');
    igual(P.avisosContraOrden({ accion: 'compra', tipo: 'CALL', symbol: 'TSLA' }, ctx, pre, DIA, T932 + 5 * MIN), [], '…mientras vale, nada');
    igual(P.avisosContraOrden({ accion: 'compra', tipo: 'CALL', symbol: 'AAPL' }, ctx, pre, DIA, T932 + 20 * MIN), [], 'si cambió el ticker del formulario, la caducidad de aquella señal ya no aplica');
    igual(P.avisosContraOrden({ accion: 'compra', tipo: 'PUT', symbol: 'TSLA' }, null, null, DIA, T932), [], 'sin contexto (lectura fallida): nada, nunca revienta');
    // no bloquea ni pide override: vive FUERA de avisosOrden / requiereOverride
    const ao = extraer('avisosOrden') + extraer('requiereOverride');
    assert(!/contraSenal|avisosContraOrden|caduc/.test(ao), 'avisosOrden y requiereOverride NO conocen la contra-señal (no pide «Entiendo, rompo la regla»)');
    assert(/pintarContraOrden\(f, c\);/.test(extraer('pintarAvisosOrden')) && extraer('pintarAvisosOrden').indexOf('pintarContraOrden(f, c);') < extraer('pintarAvisosOrden').indexOf('if (txt === _ord.avisosTxt) return;'), 'pintarAvisosOrden pinta su caja ANTES de su salida temprana (sin cambios de doctrina también se repinta)');
    assert(/<div id="oContra"><\/div>\s*<div id="oAvisos"><\/div>/.test(extraer('abrirOrden')), 'el formulario tiene su caja propia (#oContra) encima de los avisos de doctrina');
    const cc = extraer('cargarCtxOrden');
    assert(/from\('senales'\)\.select\('id,fecha_ny,symbol,estrategia_id,direccion,titulo,creado_at'\)\.eq\('fecha_ny', hoyCtx\)\.in\('estrategia_id', ESTRATEGIAS_CONTRA\)/.test(cc) && /\.catch\(\(\) => null\)/.test(cc) && /senalesContra: senalesContraOrden\(senC, _ord, hoyCtx\)/.test(cc)
      && /const base = \(senC && !senC\.error && Array\.isArray\(senC\.data\)\) \? senC\.data : \[\];/.test(extraer('senalesContraOrden')),
      'cargarCtxOrden lee las E8/E9 de HOY (una consulta pequeña); si falla, de esa lectura ninguna');
    // la caja de verdad
    const caja = nodo();
    const K = construir(['pintarContraOrden'], { $: (s) => (s === '#oContra' ? caja : null), esc, hoyNY: () => DIA, avisosContraOrden: P.avisosContraOrden },
      { prefijo: 'let _ord = { pre: {}, ctx: null };', extras: ['_ord'] });
    K.pintarContraOrden({ accion: 'compra', tipo: 'PUT', symbol: 'TSLA' }, ctx);
    igual(caja.innerHTML, '<div class="aviso avcontra"><div>⚠ Esta compra va contra la señal de hoy (CT15A CALL 9:32 ET)</div></div>', '#oContra: la advertencia, sin casilla de override');
    K.pintarContraOrden({ accion: 'compra', tipo: 'CALL', symbol: 'TSLA' }, ctx);
    igual(caja.innerHTML, '', 'y se vacía al cambiar a la dirección de la señal');
  }

  // ════════════════ 5. B3 · movimiento y «Te perdiste…» ════════════════
  {
    const s = senal();
    C.cerca(P.movimientoSenal(s, 401.28), 0.32, 'CALL: la acción subió 0.32 % → +0.32 a favor', 1e-9);
    C.cerca(P.movimientoSenal(senal({ direccion: 'PUT', payload: {} }), 400.4), -0.1, 'PUT: la acción subió 0.10 % → −0.10 (en contra)', 1e-9);
    igual([P.movimientoSenal(s, null), P.movimientoSenal(senal({ spot: null, payload: {} }), 401), P.movimientoSenal(senal({ direccion: null, payload: {} }), 401)], [null, null, null], 'sin spot de la señal, sin spot de ahora o sin dirección: null');
    C.cerca(P.movimientoSenal(senal({ spot: null }), 404), 1, 'sin senales.spot, el del ticket', 1e-9);
    igual([P.textoMovimientoSenal(0.3214), P.textoMovimientoSenal(-0.1), P.textoMovimientoSenal(0.001), P.textoMovimientoSenal(null)], ['ya corrió +0.32 % a favor', '−0.10 % en contra', 'la acción sigue donde sonó (0.00 %)', ''], 'los textos del movimiento');
    igual(P.textoTePerdiste(s, T932 + 6 * MIN, P.movimientoSenal(s, 401.28)), 'Te perdiste: TSLA CALL CT15A hace 6 min · vale hasta 9:47 ET · ya corrió +0.32 % a favor', '«Te perdiste: TSLA CALL CT15A hace 6 min · vale hasta 9:47 ET · ya corrió +0.32 % a favor»');
    igual(P.textoTePerdiste(s, T932 + 30 * MIN, null), 'Te perdiste: TSLA CALL CT15A hace 30 min · caducada', 'caducada y sin dato del movimiento: sin esa parte');
    assert(!/compra|vend|mant|recomend/i.test(P.textoTePerdiste(s, T932 + 6 * MIN, 0.5) + P.textoContraSenal(s).replace('Esta compra va', '')), 'solo hechos: nada recomienda comprar, vender ni mantener');
  }

  // ════════════════ 6. B3 · tarjetas flotantes, no vistas, fusión, panel ════════════════
  {
    const s = senal();
    const h = P.avisoSenalHtml({ modo: 'nueva', s, sinSonido: true }, T932 + MIN);
    assert(/^<div class="avsenit nueva" data-senal="2026-12-14\|TSLA\|E8" role="alert">/.test(h) && /<b>Señal nueva · TSLA CALL CT15A<\/b><span>355C 12-dic · ask al sonar 1\.85 · vale hasta 9:47 ET<\/span>/.test(h), 'nueva: «Señal nueva · TSLA CALL CT15A» y «355C 12-dic · ask al sonar 1.85 · vale hasta 9:47 ET»', h);
    assert(/onclick="MZ\.senalVer\('2026-12-14\|TSLA\|E8'\)">Ver<\/button>/.test(h) && /onclick="MZ\.senalCerrar\('2026-12-14\|TSLA\|E8'\)" aria-label="Cerrar este aviso">✕<\/button>/.test(h), 'con «Ver» (lleva a la tarjeta) y «✕» (no se cierra sola)');
    assert(/toca para activar el sonido/.test(h) && !/toca para activar el sonido/.test(P.avisoSenalHtml({ modo: 'nueva', s }, T932)), '«toca para activar el sonido» solo si no pudo sonar');
    const hp = P.avisoSenalHtml({ modo: 'perdida', s, mov: 0.32 }, T932 + 6 * MIN);
    assert(/class="avsenit perdida"/.test(hp) && !/role="alert"/.test(hp) && /Te perdiste: TSLA CALL CT15A hace 6 min · vale hasta 9:47 ET · ya corrió \+0\.32 % a favor/.test(hp), 'perdida: el texto de «Te perdiste…»');
    const mala = P.avisoSenalHtml({ modo: 'nueva', s: senal({ titulo: '<img src=x onerror=1>', motivo: '<b>' }) }, T932);
    assert(!/<img|onerror/.test(mala), 'el título y el motivo de la base no entran en la tarjeta flotante (solo símbolo, dirección y estrategia validados)');
    const malaP = P.panelSenalesHtml([senal({ id: 9, symbol: '<img src=x>', fecha_ny: '2026-12-11', creado_at: '2026-12-11T14:31:00Z' })], DIA, T932, null, null);
    assert(!/<img/.test(malaP) && /&lt;img src=x&gt;/i.test(malaP) && !/senalIr/.test(malaP), 'en el panel, un símbolo raro va escapado y sin botón (no tiene clave)');
    igual(P.avisoSenalHtml({ modo: 'nueva', s: senal({ symbol: '<x>' }) }, T932), '', 'una señal sin clave válida no pinta tarjeta (ni un onclick con texto de la base)');
    const pila = P.avisosSenalHtml([1, 2, 3, 4, 5].map(i => ({ modo: 'perdida', s: senal({ id: i, symbol: 'T' + i, creado_at: new Date(T932 + i * MIN).toISOString() }) })), T932);
    igual((pila.match(/class="avsenit /g) || []).length, 3, 'como mucho 3 tarjetas a la vista');
    assert(pila.indexOf('T5 ') < pila.indexOf('T4 ') && /\+2 señales más · 🔔/.test(pila) && /onclick="MZ\.abrirSenales\(\)"/.test(pila), 'la más nueva arriba; el resto, «+2 señales más · 🔔» (abre el panel)');
    igual(P.avisosSenalHtml([], T932) + P.avisosSenalHtml(null, T932), '', 'sin señales, nada');
    // no vistas de hoy
    const hoyL = [senal({ id: 1, creado_at: '2026-12-14T14:45:00Z', estrategia_id: 'E5' }), senal({ id: 2 }), senal({ id: 3, symbol: 'SPY' }), senal({ id: 4, fecha_ny: '2026-12-11', creado_at: '2026-12-11T14:32:00Z' }), senal({ id: 5, symbol: 'META' })];
    const nv = P.senalesNoVistasHoy(hoyL, DIA, { '2026-12-14|SPY|E8': '2026-12-14' }, (id) => String(id) === '5');
    igual(nv.map(s => s.id), [2, 1], 'no vistas de HOY: sin las vistas, sin las quitadas, sin las de otro día, de la más vieja a la más nueva');
    igual(P.senalesNoVistasHoy(hoyL.concat([senal({ id: 22 })]), DIA, {}, null).filter(s => s.symbol === 'TSLA' && s.estrategia_id === 'E8').length, 1, 'una por clave');
    // fusión
    const f = P.fusionarSenales([senal({ id: 1, titulo: 'vieja' }), senal({ id: 7, fecha_ny: '2026-12-01' })], [senal({ id: 1, titulo: 'nueva' }), senal({ id: 2, creado_at: '2026-12-14T15:00:00Z' }), { titulo: 'sin id' }], '2026-12-05');
    igual(f.map(s => [s.id, s.titulo]), [[2, '🐟 CT15A · COMPRAR CALL · TSLA'], [1, 'nueva']], 'fusionarSenales: por id (la segunda manda), desde la fecha, de la más nueva a la más vieja, sin filas sin id');
    igual(P.ymdMenosDias('2026-12-14', 9), '2026-12-05', 'ymdMenosDias: los 10 días del panel empiezan el 5-dic');
    // panel
    const panel = P.panelSenalesHtml([senal(), senal({ id: 2, symbol: 'SPY', direccion: 'PUT', estrategia_id: 'E9', titulo: '🐟 CT15B · COMPRAR PUT · SPY', creado_at: '2026-12-14T14:33:00Z' }), senal({ id: 3, fecha_ny: '2026-12-11', creado_at: '2026-12-11T14:31:00Z' })],
      DIA, T932 + MIN, (id) => String(id) === '2', null);
    assert(panel.indexOf('HOY · lun 14-dic') >= 0 && panel.indexOf('HOY · lun 14-dic') < panel.indexOf('vie 11-dic'), 'por día, hoy primero (HOY · lun 14-dic, luego vie 11-dic)');
    assert(/<button type="button" class="senrow" onclick="MZ\.senalIr\('2026-12-14\|TSLA\|E8'\)"><span class="senh mono">9:32<\/span><b>CT15A<\/b><span class="sendir call">CALL<\/span><b>TSLA<\/b><span class="mono">355C 12-dic<\/span><span class="senest viva">vale hasta 9:47 ET<\/span><\/button>/.test(panel),
      'la de hoy: hora, etiqueta, CALL/PUT, ticker, contrato, «vale hasta» y lleva a su tarjeta', panel);
    assert(/<div class="senrow q"><span class="senh mono">9:33<\/span><b>CT15B<\/b><span class="sendir put">PUT<\/span><b>SPY<\/b>[\s\S]*?<span class="senq">quitada<\/span><\/div>/.test(panel), 'la quitada: «quitada», atenuada y sin botón');
    assert(/<div class="senrow"><span class="senh mono">9:31<\/span><b>CT15A<\/b>[\s\S]*?<span class="senest">caducada<\/span><\/div>/.test(panel), 'la de otro día: «caducada», sin botón');
    igual(P.panelSenalesHtml(null, DIA, T932, null, null), '<div class="mut">leyendo…</div>', 'aún leyendo');
    igual(P.panelSenalesHtml([], DIA, T932, null, null), '<div class="mut">Sin señales en los últimos 10 días.</div>', 'sin señales');
    assert(/No pude leer las señales: timeout/.test(P.panelSenalesHtml([], DIA, T932, null, 'timeout')), 'con error, se dice');
  }

  // ════════════════ 7. B1 · la franja «Este aparato no recibe tus avisos de entrada» ════════════════
  {
    const E = (motivo, subs, x) => P.avisoPushEstado(Object.assign({ est: motivo ? { motivo, txt: 'T' } : null, subs }, x || {}));
    igual([E('activo', 0), E(null, 0), E('inactivo', 1, { oculto: true }), E('error', 1), E('raro', 0)], [null, null, null, null, null],
      'sin franja: este aparato los recibe, aún no se sabe, oculta hasta mañana, error sin saber nada seguro, estado desconocido');
    igual([E('inactivo', 1), E('inactivo', 0), E('ios', null), E('denegado', 0), E('nosoporta', 2), E('error', 0)],
      [{ tipo: 'activar', ninguno: false }, { tipo: 'activar', ninguno: true }, { tipo: 'ios', ninguno: false }, { tipo: 'denegado', ninguno: true }, { tipo: 'nosoporta', ninguno: false }, { tipo: 'error', ninguno: true, txt: 'T' }],
      'los estados de la franja (ninguno = la consulta propia a push_suscripciones dio 0 filas)');
    const act = P.avisoPushHtml(E('inactivo', 1));
    assert(/<b class="avtit">Este aparato no recibe tus avisos de entrada<\/b>/.test(act) && /onclick="MZ\.avisoPushActivar\(\)">Activar<\/button>/.test(act) && !/Ningún aparato/.test(act), '«Este aparato no recibe tus avisos de entrada» con «Activar»');
    assert(/onclick="MZ\.avisoPushOcultar\(\)"[^>]*>Ocultar hasta mañana<\/button>/.test(act) && /id="avpEstado"/.test(act), '«Ocultar hasta mañana» y el hueco donde Activar dice lo que pasa');
    assert(/Ningún aparato tuyo recibe avisos/.test(P.avisoPushHtml(E('inactivo', 0))), '0 filas propias: «Ningún aparato tuyo recibe avisos»');
    const ios = P.avisoPushHtml(E('ios', 1));
    assert(ios.includes(esc(P.MSG_IOS_INICIO)) && !/Activar<\/button>/.test(ios), 'iPhone sin instalar: el texto de MSG_IOS_INICIO, SIN botón');
    const den = P.avisoPushHtml(E('denegado', 1));
    assert(/permiso de avisos está bloqueado/.test(den) && /Ajustes › Notificaciones › Mesa 2\.0/.test(den) && !/Activar<\/button>/.test(den), 'permiso denegado: cómo arreglarlo, sin botón');
    assert(/^<div class="avl ambar" data-push="error"><div class="avt"><b class="avtit">Ningún aparato tuyo recibe avisos<\/b> — no pude comprobar este aparato \(T\)\./.test(P.avisoPushHtml(E('error', 0))), 'sin poder mirar este aparato, solo lo seguro: ningún aparato tuyo');
    igual(P.avisoPushHtml(null), '', 'sin línea, nada');
    // con estado: caché, consulta propia, DOM, ocultar
    let estado = { motivo: 'inactivo', txt: 'desactivados', puede: true }, subs = [];
    const franja = nodo(); franja.id = 'avisoPush';
    const alm = C.localStorageFalso();
    const sb = sbFalso((t) => (t === 'push_suscripciones' ? { data: subs, error: null } : { data: [], error: null }));
    const ses = { user: { id: 'u1' } };
    const B = construir(['avisoPushRefrescar', 'pintarAvisoPush', 'avisoPushEstado', 'avisoPushHtml', 'avisoPushOculto', 'avisoPushOcultar'], {
      avisosEstado: async () => estado, sb, planUid: () => ses.user.id, $: (s) => (s === '#avisoPush' ? franja : null), document: {}, hoyNY: () => DIA,
      localStorage: alm, esc, location: { hash: '#/copiloto' },
    }, { consts: ['_avPush', 'AVISO_PUSH_K', 'AV_PUSH_TTL_MS', 'MSG_IOS_INICIO'], prefijo: 'let sesionActiva = { user: { id: "u1" } };' });
    igual(B.pintarAvisoPush(), '', 'la primera vez aún no se sabe: nada (jamás una alarma por no haber preguntado)');
    await respirar(); await respirar(); await respirar();
    assert(/Este aparato no recibe tus avisos de entrada/.test(franja.innerHTML) && /Ningún aparato tuyo recibe avisos/.test(franja.innerHTML), 'al volver la consulta: la franja con las dos líneas', franja.innerHTML);
    const ps = sb.llamadas.filter(l => l.tabla === 'push_suscripciones');
    igual(ps.map(l => l.cadena), [[['select', ['id']], ['eq', ['user_id', 'u1']], ['limit', [1]]]], 'UNA consulta propia y mínima a push_suscripciones (id, tu user_id, limit 1)');
    B.pintarAvisoPush(); await respirar();
    igual(sb.llamadas.length, 1, 'dentro de los 10 min no se vuelve a preguntar (ruta corre cada minuto)');
    subs = [{ id: 9 }]; await B.avisoPushRefrescar(true);
    assert(/Este aparato no recibe/.test(franja.innerHTML) && !/Ningún aparato/.test(franja.innerHTML), 'forzado: con un aparato tuyo suscrito, solo «este aparato»');
    estado = { motivo: 'activo', activo: true, puede: true, txt: 'activos' }; const n0 = sb.llamadas.length;
    await B.avisoPushRefrescar(true);
    igual([franja.innerHTML, sb.llamadas.length], ['', n0], 'este aparato los recibe: la franja se va y ni se pregunta por los demás');
    estado = { motivo: 'inactivo', puede: true }; await B.avisoPushRefrescar(true);
    assert(franja.innerHTML !== '', 'vuelve si se desactivan');
    B.avisoPushOcultar();
    igual([franja.innerHTML, alm.almacen.mz_aviso_push_oculto], ['', DIA], '«Ocultar hasta mañana»: se va y se guarda el día NY');
    // otra pestaña
    const B2 = construir(['pintarAvisoPush', 'avisoPushEstado', 'avisoPushHtml', 'avisoPushOculto'], { avisoPushRefrescar: () => Promise.resolve(false), planUid: () => 'u1', $: (s) => (s === '#avisoPush' ? franja : null),
      document: {}, hoyNY: () => DIA, localStorage: C.localStorageFalso(), esc, location: { hash: '#/cuentas' } },
      { consts: ['AVISO_PUSH_K', 'MSG_IOS_INICIO'], prefijo: 'let sesionActiva = { user: { id: "u1" } }; const _avPush = { uid: "u1", est: { motivo: "inactivo" }, subs: 0, mem: "" };' });
    franja._avisoHtml = 'x'; franja.innerHTML = 'x';
    igual([B2.pintarAvisoPush(), franja.innerHTML], ['', ''], 'fuera del Informe y el Copiloto la franja se vacía');
    // Activar directo (sin ⚙) y ⚙ como siempre
    assert(/^function avisoPushActivar\(\) \{ return avisosActivar\(\{ est: \$\('#avpEstado'\), btn: \$\('#avpBtn'\) \}\); \}$/m.test(FUENTE), '«Activar» de la franja = avisosActivar directo, escribiendo en la franja');
    const aa = extraer('avisosActivarEn');
    assert(aa.indexOf('Notification.requestPermission()') > 0 && !/await /.test(aa.slice(0, aa.indexOf('await Notification.requestPermission()'))), 'el permiso se pide antes de cualquier espera (dentro del toque: iOS lo exige)');
    assert(/const est = \(ui && ui\.est\) \|\| \$\('#avEstado'\) \|\| papel\(\), btn = \(ui && ui\.btn\) \|\| \$\('#avBtn'\) \|\| papel\(\);/.test(extraer('avisosActivar')) && /return btn\.dataset\.activo \? avisosDesactivar\(\) : avisosActivar\(\);/.test(extraer('avisosToggle')), 'sin ui, el cuadro de ⚙ de siempre (avisosToggle no cambia)');
    assert(/motivo: 'ios'/.test(extraer('avisosEstado')) && /motivo: 'denegado'/.test(extraer('avisosEstado')) && /motivo: 'activo'/.test(extraer('avisosEstado')) && /motivo: 'inactivo'/.test(extraer('avisosEstado')), 'avisosEstado dice el motivo (la franja no lee el texto)');
    const ru = extraer('ruta');
    assert(ru.indexOf('pintarAvisoPush()') > 0 && ru.indexOf('pintarAvisoPush()') < ru.indexOf('await '), 'ruta(): la franja, la campana y las tarjetas flotantes antes del primer await (sin red)');
  }

  // ════════════════ 8. B0 · broker_trades PAGINADO ════════════════
  {
    const filas = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1 }));
    // PostgREST de juguete: aplica gt(id), order(id) y range sobre la tabla VIVA (T puede cambiar entre página y página) y
    // corta en 1000 filas
    const pgrst = (T, cad) => {
      const g = cad.find(c => c[0] === 'gt'); const r = cad.find(c => c[0] === 'range'); const [a, b] = r ? r[1] : [0, 999];
      const vis = T.filter(f => !g || f.id > g[1][1]).sort((x, y) => x.id - y.id);
      return vis.slice(a, Math.min(b + 1, a + 1000));
    };
    const armarBT = (n, falla, trasPagina) => {
      const T = filas(n); let pag = 0;
      const sb = sbFalso((t, cad) => {
        if (falla && cad.some(c => c[0] === 'gt')) return { data: null, error: { message: 'timeout' } };
        const d = pgrst(T, cad);
        if (trasPagina) trasPagina(++pag, T);   // lo que pasa en la base DESPUÉS de servir esta página
        return { data: d, error: null };
      });
      return { sb, T, L: construir(['leerBrokerTradesTodos'], { sb }) };
    };
    const A = armarBT(2500);
    const r = await A.L.leerBrokerTradesTodos();
    igual([r.error, r.data.length, r.data[0].id, r.data[2499].id], [null, 2500, 1, 2500], 'con 2500 filas: las 2500, en orden');
    igual(A.sb.llamadas.map(l => l.cadena), [null, 1000, 2000].map(u => [['select', ['*']]].concat(u == null ? [] : [['gt', ['id', u]]], [['order', ['id', { ascending: true }]], ['range', [0, 999]]])),
      'rev (jueces): tres páginas de 1000 por CLAVE (id > el último leído, order id), como la lectura incremental de leerFillsTodos');
    const B1 = armarBT(1000); const r1 = await B1.L.leerBrokerTradesTodos();
    igual([r1.data.length, B1.sb.llamadas.length], [1000, 2], 'exactamente 1000: pregunta una página más (vacía) para saber que no hay más');
    const B0 = armarBT(3); igual([(await B0.L.leerBrokerTradesTodos()).data.length, B0.sb.llamadas.length], [3, 1], 'pocas filas: UNA consulta, como antes');
    const F = armarBT(1500, true); const rf = await F.L.leerBrokerTradesTodos();
    igual([rf.data, rf.error && rf.error.message], [null, 'timeout'], 'una página que falla: { data: null, error } (la vista lo trata como siempre)');
    // rev (jueces): un BORRADO entre página y página (la app retira supersedidas de E*TRADE o el «>venc» de Schwab, el worker
    // las de moomoo o una exclusión) mientras ruta() lee: 1472 filas y se borra la id 37 justo después de servir la página 1
    const D = armarBT(1472, false, (pag, T) => { if (pag === 1) T.splice(T.findIndex(f => f.id === 37), 1); });
    const rd = await D.L.leerBrokerTradesTodos();
    const ids = rd.data.map(f => f.id);
    igual([rd.error, ids.length, ids.includes(1001), new Set(ids).size, ids.slice(998, 1002)], [null, 1472, true, 1472, [999, 1000, 1001, 1002]],
      'borrado entre páginas: la página 2 empieza en la id 1001 (con offset empezaba en la 1002 y la 1001, VIVA, faltaba); ninguna repetida');
    // la misma carrera con el paginado por OFFSET de la primera v74: se saltaba la 1001 (la prueba distingue los dos)
    const OFF = filas(1472); let pg = 0; const offset = [];
    for (let v = 0; v < 3; v++) { const d = pgrst(OFF, [['range', [v * 1000, v * 1000 + 999]]]); if (++pg === 1) OFF.splice(36, 1); offset.push(...d); if (d.length < 1000) break; }
    igual([offset.length, offset.some(f => f.id === 1001)], [1471, false], '(la prueba muerde: con range(1000, 1999) tras el borrado, la 1001 no salía)');
    // filas que no avanzan (sin id): no da vueltas hasta el tope
    const sbSin = sbFalso(() => ({ data: Array.from({ length: 1000 }, () => ({ x: 1 })), error: null }));
    const rs = await construir(['leerBrokerTradesTodos'], { sb: sbSin }).leerBrokerTradesTodos();
    igual([rs.data.length, sbSin.llamadas.length], [1000, 1], 'una página sin ids (no se puede seguir por clave): se para, no pide 30 páginas iguales');
    // las seis lecturas usan el lector
    const VISTAS = ['opsInforme', 'vistaCopiloto', 'vistaCuentasSaldos', 'cargarCtxOrden', 'vistaDisciplina', 'vistaDiario'];
    VISTAS.forEach(v => assert(/leerBrokerTradesTodos\(\)/.test(extraer(v)) && !/from\('broker_trades'\)\.select\('\*'\)/.test(extraer(v)), v + ' lee broker_trades ENTERO (leerBrokerTradesTodos)'));
    igual((FUENTE.match(/from\('broker_trades'\)\.select\('\*'\)/g) || []).length, 1, 'el único select(*) de broker_trades que queda es el del lector paginado');
    // de punta a punta: Informe («Tu plan hoy») con 1500 idas y vueltas
    const BT = [];
    for (let i = 0; i < 1500; i++) { const d = new Date(Date.UTC(2026, 5, 1) + i * 5 * 3600000); BT.push({ id: i + 1, user_id: 'u1', broker: 'tasty', symbol: 'AAPL', direccion: 'CALL', strike: 100 + i, expiracion: '2026-12-31', contratos: 1, prima_fill: 1, prima_salida: 1.1, abierta_at: d.toISOString(), cerrada_at: new Date(d.getTime() + 600000).toISOString(), resultado_usd: 10, fees: 0, clave_ext: 'k' + i }); }
    const sbM = sbFalso((t, cad) => (t !== 'broker_trades' ? { data: [], error: null } : { data: pgrst(BT, cad), error: null }));
    const canal = () => { const c = { on() { return c; }, subscribe() { return c; } }; return c; };
    const M = C.cargarModuloEntero({ src: './app/main.js?v=74', supabase: { createClient: () => ({ from: sbM.from, channel: canal, auth: { onAuthStateChange() {}, getSession: () => Promise.resolve({ data: { session: null } }) } }) } });
    assert(M.cargo, 'main.js entero carga', M.error);
    M.ev("sesionActiva = { user: { id: 'u1' } };");
    const o = await M.ev('opsInforme()');
    igual([o.error, o.ops && o.ops.length], [null, 1500], 'opsInforme con 1500 filas en broker_trades: 1500 operaciones (con el select a pelo eran 1000)');
  }

  // ════════════════ 9. B2 · sw.js ════════════════
  {
    const oy = {}, mostradas = [], abiertas = [], mensajes = [];
    let clientes = [];
    const ctx = { self: { addEventListener: (t, f) => { oy[t] = f; }, registration: { scope: 'https://avaldano2211.github.io/mesa-2/', showNotification: (t, op) => { mostradas.push({ t, op }); return Promise.resolve(); } },
      clients: { matchAll: () => Promise.resolve(clientes), openWindow: (u) => { abiertas.push(u); return Promise.resolve(null); } } },
      location: { origin: 'https://avaldano2211.github.io' }, URL, Promise, console, caches: {}, fetch: () => Promise.reject(new Error('x')) };
    vm.createContext(ctx); vm.runInContext(SW, ctx, { filename: 'sw.js' });
    igual(/const VER = '(mesa2-v\d+)'/.exec(SW)[1], 'mesa2-v73', 'sw.js VER mesa2-v73 (la caché vieja se borra al activarse)');
    const push = async (d) => { let p = null; oy.push({ data: { json: () => d, text: () => JSON.stringify(d) }, waitUntil: (x) => { p = x; } }); await p; return mostradas[mostradas.length - 1]; };
    const CL = '2026-12-14|TSLA|E8';
    const a = await push({ titulo: '🐟 CT15A · COMPRAR CALL · TSLA', cuerpo: 'TSLA 355C 12-dic · ask 1.85 · vale hasta 9:47 ET · tu plan: GTC +10 %', tag: 'senal-' + CL, url: '#/copiloto', tipo: 'senal', senal: CL, vale_hasta: '2026-12-14T09:47:10-05:00' });
    igual([a.t, a.op.body, a.op.requireInteraction, a.op.data, a.op.tag, a.op.renotify], ['🐟 CT15A · COMPRAR CALL · TSLA', 'TSLA 355C 12-dic · ask 1.85 · vale hasta 9:47 ET · tu plan: GTC +10 %', true, { url: '#/copiloto', senal: CL, tipo: 'senal' }, 'senal-' + CL, true],
      'push de señal (contrato del worker 0.1.18, plano): requireInteraction, la clave y el tipo en data');
    const b = await push({ titulo: '⚠️ Contra la señal de hoy · TSLA', cuerpo: 'Compraste PUT TSLA 350P; la señal de hoy es CALL (CT15A 9:32 ET).', data: { tipo: 'contra', senal: CL, url: '#/copiloto' } });
    igual([b.op.requireInteraction, b.op.data], [true, { url: '#/copiloto', senal: CL, tipo: 'contra' }], 'push «contra» con los campos dentro de data: también se entiende');
    const c = await push({ titulo: 'Mesa de Mercado 2.0 · prueba de avisos', cuerpo: 'x', tag: 'prueba-1', url: 'https://otro.sitio/x', senal: "2026-12-14|TSLA|E8');alert(1)//" });
    igual([c.op.requireInteraction, c.op.data], [undefined, { url: '#/copiloto' }], 'sin tipo (la prueba de avisos): como antes, se cierra sola; una url externa o una clave rara NO pasan');
    // tocar: con ventana abierta → foco + mensaje con la clave
    const cli = { url: 'https://avaldano2211.github.io/mesa-2/#/informe', focus() { return Promise.resolve(cli); }, postMessage: (m) => mensajes.push(m) };
    clientes = [cli];
    const tocar = async (data) => { let p = null; oy.notificationclick({ notification: { data, close() {} }, waitUntil: (x) => { p = x; } }); await p; };
    await tocar(a.op.data);
    igual(mensajes, [{ tipo: 'navegar', url: '#/copiloto', senal: CL }], 'con la Mesa abierta: el mensaje navegar lleva la clave de la señal');
    await tocar(c.op.data);
    igual(mensajes[1], { tipo: 'navegar', url: '#/copiloto' }, 'un aviso sin clave: el mensaje de siempre (sin «senal»)');
    clientes = [];
    await tocar(a.op.data);
    igual(abiertas, ['https://avaldano2211.github.io/mesa-2/?senal=2026-12-14%7CTSLA%7CE8#/copiloto'], 'con la Mesa CERRADA: abre ./?senal=<clave>#/copiloto, dentro de la app');
    await tocar({ url: '#/copiloto', senal: '<b>' });
    igual(abiertas[1], 'https://avaldano2211.github.io/mesa-2/#/copiloto', 'una clave rara no viaja: la ruta de siempre');
  }

  // ════════════════ 10. B2/B3 en el módulo ENTERO (Realtime, sonido, campana, ?senal=, mensaje del SW) ════════════════
  function cargar(op) {
    op = op || {};
    const almacen = Object.assign({}, op.almacen || {});
    const oyentesSW = {}, oyentesDoc = {}, oyentesWin = {}, canales = [], historial = [], timers = [], osc = [], toasts = [];
    const nodos = {};
    const N = (s) => nodos[s] || (nodos[s] = nodo({ id: s }));
    const sb = sbFalso(op.enrutar || (() => ({ data: [], error: null })));
    const canal = (nombre) => { const c = { nombre, regs: [], on(_e, cfg, cb) { c.regs.push({ event: cfg && cfg.event, table: cfg && cfg.table, cb }); return c; }, subscribe() { return c; } }; canales.push(c); return c; };
    class AC {
      constructor() { this.state = op.audio || 'running'; this.currentTime = 0; this.destination = {}; }
      resume() { this.state = 'running'; return Promise.resolve(); }
      createBuffer() { return {}; } createBufferSource() { return { connect() {}, start() {} }; }
      createOscillator() { const o = { type: '', frequency: { value: 0 }, connect() {}, start() {}, stop() {} }; osc.push(o); return o; }
      createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
    }
    const body = nodo({ appendChild: (n) => { if (n && n.className === 'toast') toasts.push(n.textContent); } });
    const win = { MESA2: { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'k', PROXY_URL: 'https://proxy' },
      supabase: { createClient: () => ({ from: sb.from, channel: canal, auth: { onAuthStateChange() {}, getSession: () => Promise.resolve({ data: { session: null } }) } }) },
      localStorage: { getItem: (k) => (k in almacen ? almacen[k] : null), setItem: (k, v) => { almacen[k] = String(v); }, removeItem: (k) => { delete almacen[k]; } },
      addEventListener: (t, f) => { (oyentesWin[t] = oyentesWin[t] || []).push(f); }, location: { hash: op.hash || '#/informe', search: op.search || '', pathname: '/mesa-2/', reload() {} },
      history: { state: null, replaceState: (_st, _t, url) => historial.push(url) }, URLSearchParams,
      Intl, Date, Math, JSON, setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, console,
      fetch: () => Promise.reject(new Error('sin red')),
      navigator: { serviceWorker: { register: () => Promise.resolve(), addEventListener: (t, f) => { oyentesSW[t] = f; } }, userAgent: 'prueba' },
      document: { querySelector: (s) => (op.qs ? op.qs(s, N) : N(s)), querySelectorAll: () => [], createElement: () => nodo(), addEventListener: (t, f) => { (oyentesDoc[t] = oyentesDoc[t] || []).push(f); },
        removeEventListener: (t, f) => { oyentesDoc[t] = (oyentesDoc[t] || []).filter(x => x !== f); }, body, currentScript: { src: './app/main.js?v=74' }, visibilityState: 'visible' } };
    if (op.audio) win.AudioContext = AC;
    win.window = win;
    vm.createContext(win);
    let cargo = true, error = null;
    try { vm.runInContext(FUENTE, win, { filename: 'main.js' }); } catch (e) { cargo = false; error = String(e && e.stack); }
    return { win, cargo, error, sb, canales, almacen, oyentesSW, oyentesDoc, oyentesWin, historial, timers, osc, toasts, N, nodos, ev: (t) => vm.runInContext(t, win) };
  }
  const HOY = C.ymdNY();
  const ahoraIso = (min) => new Date(Date.now() - min * MIN).toISOString();
  const senHoy = (x) => senal(Object.assign({ fecha_ny: HOY, creado_at: ahoraIso(2) }, x || {}));
  const claveHoy = (sym, e) => `${HOY}|${sym || 'TSLA'}|${e || 'E8'}`;
  {
    // a) Realtime: la tarjeta flotante y el doble tono, una vez por señal
    const R = cargar({ audio: 'suspended' });
    assert(R.cargo, 'main.js entero carga (con AudioContext, history y URLSearchParams de juguete)', R.error);
    await respirar();   // al cargar, getSession() de juguete (sin sesión) llama a arrancar(null): la sesión va después
    const mesa2 = R.canales.find(c => c.nombre === 'mesa2');
    R.ev("sesionActiva = { user: { id: 'u1' } }; suscribir();");
    const c2 = R.canales.find(c => c.nombre === 'mesa2');
    const ins = c2 && c2.regs.find(r => r.event === 'INSERT' && r.table === 'senales');
    assert(!mesa2 && ins && ins.cb.name === 'senalNuevaRT' && c2.regs.some(r => r.event === '*' && r.table === 'senales' && r.cb.name === 'ruta'), 'suscribir(): INSERT de senales → senalNuevaRT, además del redibujo de siempre (* → ruta)');
    assert(['click', 'keydown', 'pointerdown', 'touchend'].every(t => (R.oyentesDoc[t] || []).length === 1), 'el primer toque o tecla desbloquea el audio (oyentes en captura)');
    const s1 = senHoy();
    igual(ins.cb({ new: s1 }), true, 'una señal nueva de hoy: tarjeta flotante');
    igual([R.osc.length, R.ev(`_senAv.avisos.get('${claveHoy()}').sinSonido`), R.ev(`_senAv.avisos.get('${claveHoy()}').modo`)], [0, true, 'nueva'], 'sin un toque previo el navegador no deja sonar: «toca para activar el sonido»');
    const avSen = R.nodos['#avSen'];
    assert(avSen && /Señal nueva · TSLA CALL CT15A/.test(avSen.innerHTML) && /toca para activar el sonido/.test(avSen.innerHTML), 'la tarjeta flotante en #avSen', avSen && avSen.innerHTML);
    R.oyentesDoc.pointerdown[0]();   // el primer toque de Andrés
    await respirar();
    igual(R.ev('_sonido.ctx.state'), 'running', 'el primer toque reanuda el audio');
    assert(!/toca para activar el sonido/.test(avSen.innerHTML), '…y la pista se quita de la tarjeta');
    igual(['click', 'keydown', 'pointerdown', 'touchend'].map(t => (R.oyentesDoc[t] || []).length), [1, 1, 1, 1], 'rev (jueces): los oyentes de gesto se QUEDAN (en el iPhone el audio vuelve a suspenderse tras el fondo)');
    igual(ins.cb({ new: senHoy({ id: 102, symbol: 'SPY', estrategia_id: 'E9', direccion: 'PUT' }) }), true, 'otra señal');
    igual(R.osc.map(o => o.frequency.value), [660, 440], 'con el audio desbloqueado: el DOBLE TONO, 660 y luego 440 Hz');
    igual(ins.cb({ new: senHoy({ id: 102, symbol: 'SPY', estrategia_id: 'E9', direccion: 'PUT' }) }), false, 'la misma señal otra vez (Realtime repetido): nada');
    igual(R.osc.length, 2, '…ni suena dos veces');
    igual(ins.cb({ new: senHoy({ id: 103, symbol: 'META', fecha_ny: '2026-01-02' }) }), false, 'una de otro día: nada');
    R.ev("_ocultas.hoy = new Set(['104']); _ocultas.ids = new Set(['104']);");
    igual(ins.cb({ new: senHoy({ id: 104, symbol: 'NVDA' }) }), false, 'una quitada: nada');
    igual(ins.cb({ new: senHoy({ id: 105, symbol: 'AAPL', creado_at: ahoraIso(40) }) }), true, 'una que llega ya caducada…');
    igual([R.ev(`_senAv.avisos.get('${claveHoy('AAPL')}').modo`), R.osc.length], ['perdida', 2], '…va como «Te perdiste» y SIN sonido');
    igual(R.ev('pintarCampana()'), 3, 'la campana cuenta las de hoy sin ver (TSLA, SPY y AAPL; sin la quitada ni la de otro día)');
    igual(R.nodos['#campanaN'].textContent, '3', '#campanaN dice 3');
    // ✕: vista, se va y no vuelve
    R.ev(`senalCerrar('${claveHoy()}')`);
    assert(!/TSLA CALL CT15A/.test(avSen.innerHTML) && JSON.parse(R.almacen.mz_senales_vistas)[claveHoy()] === HOY, '✕: la tarjeta se va y la señal queda vista (localStorage)');
    igual([ins.cb({ new: s1 }), R.ev('pintarCampana()')], [false, 2], 'una vista no vuelve a avisar; la campana baja a 2');
    // Ver: al Copiloto, vista y resaltada
    R.ev("location.hash = '#/informe';");
    R.ev(`senalVer('${claveHoy('SPY', 'E9')}')`);
    igual([R.win.location.hash, R.ev('_irSenal.clave'), R.ev('pintarCampana()')], ['#/copiloto', claveHoy('SPY', 'E9'), 1], '«Ver»: va al Copiloto con la señal pendiente de resaltar, y queda vista');
    // resaltar la tarjeta en cuanto el Copiloto la pinte
    const tarjeta = nodo({ classList: { add(c) { tarjeta.clases.push(c); }, remove() {} }, clases: [], scrollIntoView(o) { tarjeta.scroll = o; } });
    let selector = null;
    R.win.document.querySelector = (s) => (s === '#vista' ? nodo({ querySelector: (q) => { selector = q; return tarjeta; } }) : R.N(s));
    igual(R.ev('resaltarSenalPendiente(true)'), true, 'tras pintar el Copiloto: la tarjeta pendiente se encuentra…');
    igual([selector, tarjeta.clases, tarjeta.scroll && tarjeta.scroll.block, R.ev('_irSenal.clave')], [`[data-senal="${claveHoy('SPY', 'E9')}"]`, ['senfoco'], 'center', null], '…por su data-senal, se lleva a la vista y se resalta');
    assert(/resaltarSenalPendiente\(true\)/.test(extraer('vistaCopiloto')), 'vistaCopiloto la busca al pintar');
    // pendiente que no aparece (quitada / de otro día): se dice
    R.win.document.querySelector = (s) => (s === '#vista' ? nodo({ querySelector: () => null }) : R.N(s));
    R.ev("_irSenal.clave = '2026-01-02|META|E8'; _irSenal.ts = Date.now();");
    igual(R.ev('resaltarSenalPendiente(false)'), false, 'sin su tarjeta en un pintado intermedio: sigue pendiente');
    R.ev('resaltarSenalPendiente(true)');
    assert(R.toasts.some(t => /no está entre las de hoy/.test(t)) && R.ev('_irSenal.clave') === null, 'sin su tarjeta en el pintado final: se dice (no se queda callada)');
  }
  {
    // b) «Te perdiste…» al abrir: lectura de 10 días + quitadas, con el movimiento de la acción desde la señal
    const lista = [senHoy({ id: 201, creado_at: ahoraIso(6) }), senHoy({ id: 202, symbol: 'SPY', estrategia_id: 'E9', direccion: 'PUT', spot: 600, creado_at: ahoraIso(3) }), senHoy({ id: 203, symbol: 'META' }),
      senal({ id: 204, fecha_ny: '2020-01-01', creado_at: '2020-01-01T14:32:00Z' })];
    const R = cargar({ enrutar: (t) => (t === 'senales' ? { data: lista, error: null } : t === 'senales_ocultas' ? { data: [{ senal_id: 203 }], error: null } : { data: [], error: null }) });
    await respirar();
    R.ev("sesionActiva = { user: { id: 'u1' } };");
    R.ev("_velas.set('TSLA|m15', { fila: { symbol: 'TSLA', payload: { niveles: { spot: 401.28 } }, actualizado_at: new Date().toISOString() }, ts: Date.now() });");
    R.almacen.mz_senales_vistas = JSON.stringify({ [`${HOY}|SPY|E9`]: HOY });
    const n = await R.ev('revisarSenalesPerdidas(true)');
    igual(n, 1, 'una sola sin ver de hoy (SPY ya vista, META quitada)');
    const sen = R.sb.llamadas.find(l => l.tabla === 'senales'), oc = R.sb.llamadas.find(l => l.tabla === 'senales_ocultas');
    assert(sen && sen.cadena.some(c => c[0] === 'gte' && c[1][0] === 'fecha_ny' && c[1][1] === R.ev(`ymdMenosDias(hoyNY(), 9)`)) && sen.cadena.some(c => c[0] === 'limit'), 'lee las señales de los últimos 10 días (con tope)');
    assert(oc && oc.cadena.some(c => c[0] === 'eq' && c[1][0] === 'user_id' && c[1][1] === 'u1') && oc.cadena.some(c => c[0] === 'in'), '…y TUS quitadas de esas señales');
    assert(!R.sb.llamadas.some(l => l.cadena.some(c => ['insert', 'update', 'upsert', 'delete'].includes(c[0]))), 'solo LEE');
    const h = R.nodos['#avSen'].innerHTML;
    assert(/Te perdiste: TSLA CALL CT15A hace 6 min · vale hasta \d{1,2}:\d{2} ET · ya corrió \+0\.32 % a favor/.test(h), '«Te perdiste: TSLA CALL CT15A hace 6 min · vale hasta … ET · ya corrió +0.32 % a favor» (spot de las velas del worker)', h);
    igual(await R.ev('revisarSenalesPerdidas(false)'), 0, 'al volver enseguida (focus + visibilitychange juntos): no se repite');
    igual(R.ev('pintarCampana()'), 1, 'la campana: 1');
    // el panel de la campana: abrirlo es verlas
    let panel = '';
    const p = nodo(); Object.defineProperty(p, 'innerHTML', { set(v) { panel = v; }, get() { return panel; } });
    R.win.document.querySelector = (s) => (s === '#senPanel' ? p : s === '#modalSenales' ? nodo() : R.N(s));
    let quitada = false; R.nodos['#avSen'].remove = () => { quitada = true; };
    await R.ev('abrirSenales()');
    assert(/HOY · /.test(panel) && /<span class="senq">quitada<\/span>/.test(panel) && /MZ\.senalIr\('[^']*\|TSLA\|E8'\)/.test(panel), 'el panel: por día, con la quitada marcada y las de hoy que llevan a su tarjeta', panel);
    assert(!/1-ene/.test(panel), 'lo de fuera de los 10 días no entra aunque la lectura lo trajera');
    igual([R.ev('pintarCampana()'), R.ev('_senAv.avisos.size'), quitada], [0, 0, true], 'abrir el panel es verlas: la campana a 0 y las tarjetas flotantes se van (#avSen fuera)');
    assert(/^\s*\(function senalDeLaUrl\(\) \{/m.test(FUENTE) && /visibilityState === 'hidden'/.test(FUENTE) && /revisarSenalesPerdidas\(false\)/.test(FUENTE) && /revisarSenalesPerdidas\(true\)\.catch/.test(extraer('arrancar')), 'se revisa al arrancar (una vez) y al volver a primer plano');
  }
  {
    // c) ?senal= al cargar: vista, al Copiloto, parámetro limpio
    const R = cargar({ search: '?senal=2026-12-14%7CTSLA%7CE8', hash: '#/copiloto' });
    assert(R.cargo, 'carga con ?senal=', R.error);
    igual([R.historial, R.ev('_irSenal.clave'), JSON.parse(R.almacen.mz_senales_vistas || '{}')['2026-12-14|TSLA|E8'] != null, R.win.location.hash], [['/mesa-2/#/copiloto'], '2026-12-14|TSLA|E8', true, '#/copiloto'],
      '?senal=<clave>: queda vista, pendiente de resaltar en el Copiloto, y la URL se limpia (history.replaceState)');
    const R2 = cargar({ search: '?senal=%3Cscript%3E&x=1', hash: '#/informe' });
    igual([R2.historial, R2.ev('_irSenal.clave'), R2.win.location.hash], [['/mesa-2/?x=1#/informe'], null, '#/informe'], 'una clave rara: se limpia y se ignora (los demás parámetros se quedan)');
    const R3 = cargar({ search: '', hash: '#/informe' });
    igual(R3.historial, [], 'sin ?senal=, ni se toca la URL');
    // el mensaje 'navegar' del SW
    const R4 = cargar({ hash: '#/informe' });
    await respirar();
    R4.ev("sesionActiva = { user: { id: 'u1' } };");
    R4.oyentesSW.message({ data: { tipo: 'navegar', url: '#/copiloto', senal: '2026-12-14|SPY|E9' } });
    igual([R4.win.location.hash, R4.ev('_irSenal.clave')], ['#/copiloto', '2026-12-14|SPY|E9'], "el mensaje 'navegar' con la clave: al Copiloto a resaltar esa tarjeta");
    R4.ev("location.hash = '#/informe'; _irSenal.clave = null;");
    R4.oyentesSW.message({ data: { tipo: 'navegar', url: '#/cuentas', senal: "x');alert(1)//" } });
    igual([R4.win.location.hash, R4.ev('_irSenal.clave')], ['#/cuentas', null], 'una clave rara en el mensaje: la ruta de siempre');
  }

  // ════════════════ 11. B4 · las tarjetas del Informe y del Copiloto ════════════════
  {
    const R = cargar({ hash: '#/copiloto' });
    const viva = senHoy({ creado_at: ahoraIso(3) }), vieja = senHoy({ id: 301, creado_at: ahoraIso(40) });
    const inf = R.ev(`tarjetaSenalInforme(${JSON.stringify(viva)}, PLANES.PLAN_35)`);
    assert(/^<div class="card" data-senal="[^"]+\|TSLA\|E8">/.test(inf) && /<div class="senval">vale hasta \d{1,2}:\d{2} ET<\/div>/.test(inf), 'Informe: la tarjeta lleva su clave y «vale hasta … ET»', inf);
    const infV = R.ev(`tarjetaSenalInforme(${JSON.stringify(vieja)}, PLANES.PLAN_35)`);
    assert(/^<div class="card sencad"/.test(infV) && /<div class="senval cad">caducada hace 25 min<\/div>/.test(infV), 'Informe, caducada: atenuada y «caducada hace 25 min»');
    const cop = R.ev(`tarjetaSenal(${JSON.stringify(vieja)}, [], { elegida: 'etrade', disponibles: ['etrade'] })`);
    assert(/^<div class="card sencad" style="border-color:rgba\(231,181,77,\.45\)" data-senal=/.test(cop) && /Operar en E\*TRADE<\/button><\/div><div class="sencadav">⚠ la señal caducó a las \d{1,2}:\d{2} ET<\/div>/.test(cop), 'Copiloto, caducada: «Operar en…» SIGUE, con «la señal caducó a las … ET»', cop);
    assert(/"senal_creado_at":"[^"]+"/.test(cop), '«Operar en…» lleva el instante de la señal (el formulario dice si caducó)');
    const copV = R.ev(`tarjetaSenal(${JSON.stringify(viva)}, [], { elegida: 'etrade', disponibles: ['etrade'] })`);
    assert(!/sencad/.test(copV) && /vale hasta/.test(copV), 'mientras vale, sin advertencia ni atenuado');
    const sinFecha = R.ev(`tarjetaSenalInforme(${JSON.stringify(Object.assign({}, viva, { creado_at: null }))}, PLANES.PLAN_35)`);
    assert(!/senval|sencad/.test(sinFecha), 'sin creado_at: ni «vale hasta» ni «caducada» inventados');
  }

  // ════════════════ 12. cabecera, CSS y versión ════════════════
  {
    assert(/onclick="MZ\.abrirCuenta\(\)"[^>]*>⚙<\/button>\s*<button class="cfg campana" id="campana" type="button" onclick="MZ\.abrirSenales\(\)" aria-label="Señales"[^>]*><span aria-hidden="true">🔔<\/span><span class="campn oculto" id="campanaN"><\/span><\/button>/.test(INDEX), 'la campana 🔔 en la cabecera, junto a ⚙, con su número oculto mientras no haya señales sin ver');
    const css = (INDEX.match(/<style>[\s\S]*?<\/style>/) || [''])[0];
    const z = (sel) => Number((new RegExp('\\.' + sel + '\\{[^}]*z-index:(\\d+)').exec(css) || [])[1]);
    assert(z('avsen') > z('modal') && z('avsen') < z('vernueva'), 'las tarjetas flotantes por encima de un cuadro abierto y por debajo de la franja de versión nueva');
    assert(/\.avsen\{[^}]*width:min\(440px,calc\(100vw - 24px\)\)/.test(css) && /\.avsent\{[^}]*overflow-wrap:anywhere/.test(css) && /\.senrow\{[^}]*overflow-wrap:anywhere/.test(css), 'a 375 px nada desborda de lado');
    assert(/body\.con-vernueva \.avsen\{/.test(css), 'con la franja de versión nueva, las tarjetas bajan');
    assert(/\.card\.sencad\{opacity:\.72\}/.test(css) && /\.senval\.cad\{/.test(css), 'la caducada, atenuada');
    assert(/config\.js\?v=84"/.test(INDEX) && /app\/main\.js\?v=84"/.test(INDEX), 'index.html carga config.js?v=84 y app/main.js?v=84');
    const M = C.cargarModuloEntero({ src: './app/main.js?v=74' });
    assert(M.cargo, 'el módulo entero carga en el DOM de juguete de la casa', M.error);
    if (M.cargo) {
      igual(['avisoPushActivar', 'avisoPushOcultar', 'abrirSenales', 'cerrarSenales', 'senalVer', 'senalCerrar', 'senalIr', 'senalSonido'].map(k => typeof M.win.MZ[k]), Array(8).fill('function'), 'window.MZ: lo nuevo cuelga de MZ…');
      igual(['abrirCuenta', 'avisos', 'avisoOcultar', 'quitarSenal', 'abrirOrden', 'actualizarAhora'].map(k => typeof M.win.MZ[k]), Array(6).fill('function'), '…sin pisar lo de antes');
    }
  }

  // ════════════════ 13. todo apagado / sin señales: lo demás, IDÉNTICO a la v73 ════════════════
  {
    const V73 = 'fd2697f';
    let F73 = null;
    try {
      F73 = execFileSync('git', ['-C', RAIZ, 'show', V73 + ':app/main.js'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
    } catch (e) { console.log('nota: sin el main.js de la v73 (git show ' + V73 + ' falló): se omite la comparación byte a byte'); }
    if (F73) {
      const C73 = casa('git:' + V73 + ':app/main.js', 'v73', { auxiliar: true, fuente: F73 });
      // v76 (spec78 7, rev jueces): unirOperaciones sale de esta lista: casa en una 2ª pasada la SPX a mano con la SPXW del
      // bróker (abajo: idéntica a la v73 salvo ese bloque, y con el mismo resultado que la v73 cuando todo casa por el símbolo exacto)
      const IGUALES = ['seccionSenales', 'cabeceraSenal', 'motivoSenal', 'lineasGtcSenal', 'requiereOverride',
        'tarjetaTicker', 'vistaTickers', 'leerFillsTodos', 'leerSenalesCuentas', 'pintarAvisos', 'avisosDesactivar', 'emparejarFillsFIFO'];
      // v83 (Schwab fuera de la app): seccionPosiciones (su texto vacío ya no dice «o Schwab»), pintarAvisoBrokers y avisoBrokersHtml
      // (la franja es solo de E*TRADE) cambian A PROPÓSITO: salen de la lista y se comprueba que no nombran a Schwab
      igual(['seccionPosiciones', 'pintarAvisoBrokers', 'avisoBrokersHtml'].filter(n => /schwab|swCreds|SW_K/i.test(extraer(n))), [], '(v83) seccionPosiciones y la franja de brókeres sin Schwab');
      const distintas = IGUALES.filter(n => extraer(n) !== C73.extraer(n));
      igual(distintas, [], 'byte a byte como en la v73: secciones de señales, avisos de doctrina, unirOperaciones, el gestor, la franja de brókeres, el libro…');
      // v75 (rev jueces, spec77 A1): detalleSenalInforme (Informe) y textoTicket (Copiloto) cambian A PROPÓSITO solo el RÓTULO del rango
      // por delta de la señal («referencia por delta»: el rango óptimo es ahora la tabla de la academia). Sin comentarios y con ese
      // rótulo deshecho, siguen byte a byte como en la v73
      const sinCom = (t) => t.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
      const cambiar = (t, de, a) => t.split(de).join(a);   // literal (sin los $ especiales de String.replace)
      const deshacer = (t) => [['referencia por delta <b>—</b> rango inválido', 'rango óptimo <b>—</b> rango inválido'],
        ['</b> por contrato${exp}</span>`);', '</b> por contrato · por delta${exp}</span>`);'], ['<span>referencia por delta <b>$${', '<span>rango óptimo <b>$${'],
        [' · referencia por delta $${', ' · rango $${'], [" · referencia por delta: rango inválido'", " · rango inválido'"]].reduce((x, [de, a]) => cambiar(x, de, a), sinCom(t));
      igual(['detalleSenalInforme', 'textoTicket'].filter(n => deshacer(extraer(n)) !== sinCom(C73.extraer(n))), [], '(v75) detalleSenalInforme y textoTicket: como en la v73 salvo el rótulo «referencia por delta»');
      assert(/referencia por delta/.test(extraer('detalleSenalInforme')) && /referencia por delta/.test(extraer('textoTicket')), '(v75) …que sí cambió');
      // v76 (spec78 7): avisosOrden compara el catálogo y la compañía de hoy NORMALIZADOS (simboloEnLista / mismoSimbolo: SPXW = SPX).
      // Sin comentarios y con esas dos comparaciones deshechas, sigue byte a byte como en la v73 (los textos de los avisos, iguales)
      const deshacerV76 = (t) => [['!simboloEnLista(sym, TICKERS)', '!TICKERS.includes(sym)'], ['!mismoSimbolo(sym, ctx.focoHoy)', 'sym !== ctx.focoHoy'],
        ['`);   // v76: spec78 7 · SPXW = SPX', '`);']].reduce((x, [de, a]) => cambiar(x, de, a), sinCom(t));
      // v80 (spec82 C1): avisosOrden suma A PROPÓSITO el aviso del mensual AM (la línea de ctx.mensualAm); sin ella, lo de arriba
      const sinV80 = (t) => t.split('\n').filter(l => !/ctx\.mensualAm\) av\.push\(/.test(l)).join('\n');
      // v81 (P33): avisosOrden pierde A PROPÓSITO el aviso «Vence hoy y ya pasaron las 10:30 ET → la siguiente fecha» (la regla
      // se quitó en toda la app); se quita ese bloque de la v73 y lo demás sigue byte a byte
      const BLQ_P33 = "\n  if (plan.avisoExpHoy && esOpt && ctx.expHoyTras1030 && String(f.expiracion || '') === String(ctx.expHoyTras1030)) {\n    av.push('Vence hoy y ya pasaron las 10:30 ET: la doctrina compra la siguiente fecha de expiración');\n  }";
      const v73SinP33 = (t) => { assert(t.includes(BLQ_P33), '(v81 P33) el bloque del aviso de las 10:30 estaba en la v73'); return t.split(BLQ_P33).join(''); };
      // v81 (spec83 P3, aceptada): el aviso del spread salta con MÁS de 10 % (en centavos, spreadAlto) y su texto dice «con más
      // de 10%»; con esas dos cosas deshechas, lo de arriba
      const deshacerP3 = (t) => [["  if (ctx.spread && ctx.spread.pct != null && (ctx.spread.bid != null && ctx.spread.ask != null\n      ? spreadAlto(ctx.spread.bid, ctx.spread.ask) : ctx.spread.pct > SPREAD_MAX_PCT)) {",
        "  if (ctx.spread && ctx.spread.pct != null && ctx.spread.pct >= SPREAD_MAX_PCT) {"],
        ['NO comprar con más de ${SPREAD_MAX_PCT}% (desde', 'NO comprar con ${SPREAD_MAX_PCT}% o más (desde']].reduce((x, [de, a]) => cambiar(x, de, a), t);
      assert(deshacerP3(extraer('avisosOrden')) !== extraer('avisosOrden'), '(v81 P3) el aviso del spread sí cambió');
      // v82 (Andrés, 21-dic, «quítala de todas partes en la v82»): avisosOrden pierde A PROPÓSITO el aviso «Antes de las 10:30 ET: la
      // doctrina espera a que el mercado defina» (y el plan por defecto queda sin ventana); con eso deshecho, lo de arriba
      const deshacerV82 = (t) => [["ventana: null };", "ventana: 'no_antes_1030' };"],
        ["  if (plan.ventana === 'apertura_15' && ctx.fueraVentana) av.push('Fuera de 9:30–9:45 ET: el Plan 10% identifica el movimiento en los primeros 15 minutos de la apertura');",
          "  if (plan.ventana === 'apertura_15') {\n    if (ctx.fueraVentana) av.push('Fuera de 9:30–9:45 ET: el Plan 10% identifica el movimiento en los primeros 15 minutos de la apertura');\n  } else if (ctx.antes1030) av.push('Antes de las 10:30 ET: la doctrina espera a que el mercado defina');"]].reduce((x, [de, a]) => { assert(x.includes(de), '(v82) avisosOrden: ' + de.slice(0, 40)); return cambiar(x, de, a); }, t);
      igual(deshacerV82(deshacerV76(sinV80(deshacerP3(extraer('avisosOrden'))))) === v73SinP33(sinCom(C73.extraer('avisosOrden'))), true, '(v76) avisosOrden: como en la v73 salvo las dos comparaciones normalizadas (catálogo y compañía de hoy), (v80) el aviso del mensual AM, (v81 P33) sin el aviso de las 10:30, (v81 P3) el spread con más de 10 % y (v82) sin «Antes de las 10:30 ET»');
      assert(!/antes1030|Antes de las 10:30|no_antes_1030/.test(extraer('avisosOrden')), '(v82) …y el aviso «Antes de las 10:30 ET» ya no está');
      assert(!/avisoExpHoy|ya pasaron las 10:30/.test(extraer('avisosOrden')), '(v81 P33) …y el aviso de las 10:30 ya no está');
      assert(/!simboloEnLista\(sym, TICKERS\)/.test(extraer('avisosOrden')) && /!mismoSimbolo\(sym, ctx\.focoHoy\)/.test(extraer('avisosOrden')), '(v76) …que sí cambiaron');
      // v76 (spec78 7, rev jueces): unirOperaciones, sin comentarios y con el bloque de las dos pasadas deshecho, byte a byte la v73
      {
        const NUEVO_DE = '  const unidas = manualesAgrupadas.map(unirTramos), pareja = ', NUEVO_A = '      fusionadas++;\n';
        const VIEJO = ['  for (const p of manualesAgrupadas.map(unirTramos)) {', '    const dia = p.abierta_fecha_ny || ymdNY(p.abierta_at);',
          '    const i = delBroker.findIndex((g, j) => !usados.has(j) && g.symbol === p.symbol && g.direccion === p.direccion',
          '      && g.abierta_fecha_ny === dia && (!p.broker || !g.broker || g.broker === p.broker)', '      && (p.strike == null || num(p.strike) === g.strike)',
          '      && (!p.expiracion || p.expiracion === g.expiracion));', '    if (i >= 0) {', '      usados.add(i); fusionadas++;', ''].join('\n');
        const u = sinCom(extraer('unirOperaciones')), a = u.indexOf(NUEVO_DE), b = u.indexOf(NUEVO_A, a);
        igual([a > 0, b > a, a > 0 && b > a && (u.slice(0, a) + VIEJO + u.slice(b + NUEVO_A.length)) === sinCom(C73.extraer('unirOperaciones'))], [true, true, true],
          '(v76) unirOperaciones: como en la v73 salvo el emparejamiento en dos pasadas (exacto y luego mismoSimbolo)');
        const blq = a > 0 && b > a ? u.slice(a, b) : '';
        assert(/casar\(p, \(a, b\) => a === b\)/.test(blq) && /if \(pareja\[n\] >= 0\) return; const i = casar\(p, mismoSimbolo\)/.test(blq), '(v76) …1ª pasada con el símbolo exacto y la 2ª, solo para las que quedaron sin pareja, con mismoSimbolo');
        // y con el MISMO resultado que la v73 cuando todo casa (o no casa) por el símbolo exacto
        const NOMB = ['unirOperaciones', 'filasEtradeVigentes', 'instanteVencimiento', 'filasMoomooVencimiento', 'filasMoomooNetas', 'filasSchwabVencimiento', 'vencimientoMoomoo', 'fillsEtradeVigentes'];
        const U73 = C73.construir(NOMB, { ymdNY: C.ymdNY }), U76 = construir(NOMB.concat(['mismoSimbolo', 'normSimboloSenal']), { ymdNY: C.ymdNY });
        const B = { direccion: 'CALL', strike: 250, expiracion: '2026-12-18', contratos: 1, prima_fill: 2, prima_salida: 2.5, resultado_usd: 50, abierta_at: '2026-12-14T14:40:00Z', cerrada_at: '2026-12-14T15:00:00Z' };
        const POS = [{ id: 1, ...B, symbol: 'AAPL', broker: 'tasty', estado: 'cerrada', plan_pct: 10 }, { id: 2, ...B, symbol: 'TSLA', broker: 'etrade', estado: 'cerrada', strike: 400 },
          { id: 3, ...B, symbol: 'SPX', broker: 'moomoo', estado: 'cerrada', strike: 5800 }, { id: 4, ...B, symbol: 'QQQ', broker: null, estado: 'abierta', strike: null, expiracion: null }];
        const BT = [{ ...B, symbol: 'AAPL', broker: 'tasty', clave_ext: 'a' }, { ...B, symbol: 'TSLA', broker: 'moomoo', strike: 400, clave_ext: 't' },
          { ...B, symbol: 'SPX', broker: 'moomoo', strike: 5800, clave_ext: 's' }, { ...B, symbol: 'QQQ', broker: 'schwab', clave_ext: 'q', abierta_at: '2026-12-15T14:40:00Z' }];
        const J = (U, p, t) => JSON.stringify(U.unirOperaciones(JSON.parse(JSON.stringify(p)), JSON.parse(JSON.stringify(t))));
        igual([J(U76, POS, BT) === J(U73, POS, BT), J(U76, [], BT) === J(U73, [], BT), J(U76, POS, []) === J(U73, POS, [])], [true, true, true],
          '(v76) …y el mismo resultado que la v73 cuando las fichas casan (o no) por el símbolo exacto: aquí cambia solo la SPX a mano con la SPXW del bróker');
      }
      // ⚙ (abrirCuenta): la parte 2 (spec76 E1) le añade SOLO la sección «PLATAFORMA DEL DÍA»; sin ella, byte a byte la de la v73
      const SEC_PLAT = '\n    <div class="sec" style="margin-top:14px">PLATAFORMA DEL DÍA</div>\n    <div id="cpPlat">${plataformaCuentaHtml(plataformaDiaActual(), plataformasConectadas(), hoyNY())}</div>';
      // v82 (juez): y el botón «Actualizar a la vNN» bajo la versión (solo con una versión pendiente: botonActualizarCuenta)
      const BTN_V82 = '${botonActualizarCuenta()}';
      igual([extraer('abrirCuenta').includes(SEC_PLAT), extraer('abrirCuenta').includes(BTN_V82), extraer('abrirCuenta').replace(SEC_PLAT, '').replace(BTN_V82, '') === C73.extraer('abrirCuenta')], [true, true, true],
        '⚙: como en la v73 salvo la sección «PLATAFORMA DEL DÍA» (spec76 E1) y el «Actualizar» de la v82');
    }
    const P0 = construir(['avisosSenalHtml', 'avisoSenalHtml', 'panelSenalesHtml', 'avisoPushHtml', 'claveSenal', 'senalesNoVistasHoy'], { esc, ymdNY: C.ymdNY }, { consts: ['AV_SEN_MAX', 'SEN_AV_DIAS', 'RE_CLAVE_SENAL', 'MSG_IOS_INICIO'] });
    igual([P0.avisosSenalHtml([], 0), P0.avisoPushHtml(null), P0.senalesNoVistasHoy([], DIA, {}, null).length], ['', '', 0], 'sin señales ni nada que avisar: ni tarjetas, ni franja, ni número');
  }

  // ════════════════ 14. rev (jueces) ════════════════
  const esperar = async (cond, n) => { for (let i = 0; i < (n || 40) && !cond(); i++) await respirar(); return cond(); };
  {
    // a) iOS: tras el fondo el AudioContext queda 'interrupted'; los oyentes de gesto siguen y el siguiente toque lo reanuda
    const R = cargar({ audio: 'suspended' });
    await respirar();
    R.ev("sesionActiva = { user: { id: 'u1' } }; suscribir();");
    const ins = R.canales.find(c => c.nombre === 'mesa2').regs.find(r => r.event === 'INSERT' && r.table === 'senales');
    R.oyentesDoc.pointerdown[0](); await respirar();
    igual(R.ev('_sonido.ctx.state'), 'running', 'primer toque: suena');
    const ctx = R.ev('_sonido.ctx');
    let gesto = false, resumes = 0;
    ctx.state = 'interrupted';   // pantalla bloqueada / moomoo delante y vuelta
    ctx.resume = () => { resumes++; if (gesto) ctx.state = 'running'; return Promise.resolve(); };   // iOS: sin gesto no reanuda
    igual(R.ev('sonidoDesbloquear()'), false, 'sonidoDesbloquear dice el estado REAL (interrupted → false; antes un «listo» pegajoso decía true)');
    const r0 = resumes;
    R.ev('sonidoReanudar()');
    igual(resumes, r0 + 1, 'al volver a primer plano se intenta reanudar (sonidoReanudar)');
    assert(/sonidoReanudar\(\)/.test(FUENTE.slice(FUENTE.indexOf("document.addEventListener('visibilitychange'"), FUENTE.indexOf("document.addEventListener('visibilitychange'") + 800)), 'visibilitychange «visible» llama a sonidoReanudar');
    const o0 = R.osc.length, r1 = resumes;
    igual(ins.cb({ new: senHoy({ id: 901, symbol: 'AMD' }) }), true, 'llega una CT15 con el audio interrumpido: tarjeta');
    await respirar();
    igual([R.osc.length - o0, resumes > r1, R.ev(`_senAv.avisos.get('${claveHoy('AMD')}').sinSonido`)], [0, true, true], 'sonidoEntrada intenta reanudar; iOS no deja sin gesto: muda y con «toca para activar el sonido»');
    gesto = true; R.oyentesDoc.touchend[0](); await respirar();
    igual([ctx.state, R.ev(`_senAv.avisos.get('${claveHoy('AMD')}').sinSonido`)], ['running', false], 'el siguiente toque cualquiera lo reanuda (antes los oyentes ya no estaban) y la pista se quita');
    const o1 = R.osc.length;
    ins.cb({ new: senHoy({ id: 902, symbol: 'NFLX' }) });
    igual(R.osc.slice(o1).map(o => o.frequency.value), [660, 440], 'y la siguiente señal SUENA');
    // un 'suspended' que sí se reanuda sin gesto (escritorio): suena en cuanto vuelve y se quita la pista
    ctx.state = 'suspended'; gesto = true;
    const o2 = R.osc.length;
    ins.cb({ new: senHoy({ id: 903, symbol: 'AMZN' }) });
    await esperar(() => R.osc.length > o2);
    igual([R.osc.slice(o2).map(o => o.frequency.value), R.ev(`_senAv.avisos.get('${claveHoy('AMZN')}').sinSonido`)], [[660, 440], false], 'suspendido: resume() y el doble tono al volver (una vez), sin pista');
    // un toque con el audio ya sonando no hace nada más que comparar
    const r2 = resumes; R.oyentesDoc.click[0]();
    igual(resumes, r2, 'con el audio sonando, un toque no vuelve a reanudar nada');
  }
  {
    // b) Realtime CAÍDO: la señal llega por el respaldo de ruta() cada 60 s (vistaInforme/vistaCopiloto → senalesAvisosAnotar)
    const R = cargar({ audio: 'suspended' });
    await respirar();
    R.ev("sesionActiva = { user: { id: 'u1' } };");
    R.oyentesDoc.pointerdown[0](); await respirar();
    assert(/senalesAvisosAnotar\(senales\)/.test(extraer('vistaInforme')) && /senalesAvisosAnotar\(sen\)/.test(extraer('vistaCopiloto')) && /setInterval\(ruta, 60000\)/.test(FUENTE), 'el respaldo de 60 s pasa por senalesAvisosAnotar (Informe y Copiloto)');
    const vieja = senHoy({ id: 1001, symbol: 'SPY', creado_at: ahoraIso(50) });
    igual(R.ev(`senalesAvisosAnotar(${JSON.stringify({ data: [vieja], error: null })})`), 0, 'la PRIMERA carga no avisa nada (de lo que ya había se encarga «Te perdiste» al abrir)');
    igual(R.ev('_senAv.avisos.size'), 0, '…ni una tarjeta');
    const o0 = R.osc.length;
    const ct = senHoy({ id: 1002, symbol: 'TSLA', creado_at: new Date(Date.now() - 20000).toISOString() });
    igual(R.ev(`senalesAvisosAnotar(${JSON.stringify({ data: [ct, vieja], error: null })})`), 1, 'la CT15A de hace 20 s que la caché no tenía: AVISA');
    igual([R.ev('_senAv.avisos.size'), R.ev(`_senAv.avisos.get('${claveHoy()}').modo`), R.osc.slice(o0).map(o => o.frequency.value), R.ev('pintarCampana()')], [1, 'nueva', [660, 440], 2],
      'tarjeta «nueva» y DOBLE TONO, como por Realtime (antes: campana=1, tarjetas=0, 0 osciladores)');
    assert(/Señal nueva · TSLA CALL CT15A/.test(R.nodos['#avSen'].innerHTML), 'en #avSen');
    igual([R.ev(`senalesAvisosAnotar(${JSON.stringify({ data: [ct, vieja], error: null })})`), R.osc.length - o0], [0, 2], 'el siguiente respaldo (misma lectura): ni otra tarjeta ni otro tono');
    igual(R.ev(`senNuevaPrueba = ${JSON.stringify(ct)}; senalNuevaRT({ new: senNuevaPrueba })`), false, 'y si el INSERT de Realtime llega después: nada repetido');
    const cad = senHoy({ id: 1003, symbol: 'META', estrategia_id: 'E9', creado_at: ahoraIso(30) });
    R.ev("_ocultas.hoy = new Set(['1004']); _ocultas.ids = new Set(['1004']);");
    const quit = senHoy({ id: 1004, symbol: 'NVDA' });
    R.almacen.mz_senales_vistas = JSON.stringify({ [claveHoy('AAPL')]: HOY });
    const vista = senHoy({ id: 1005, symbol: 'AAPL' });
    const o1 = R.osc.length;
    igual(R.ev(`senalesAvisosAnotar(${JSON.stringify({ data: [cad, quit, vista, ct, vieja], error: null })})`), 1, 'caducada → 1 aviso; la quitada y la ya vista, nada');
    igual([R.ev(`_senAv.avisos.get('${claveHoy('META', 'E9')}').modo`), R.osc.length - o1], ['perdida', 0], 'la que llega ya caducada: «Te perdiste», sin sonido');
    igual(R.ev(`senalesAvisosAnotar({ data: null, error: { message: 'x' } })`), 0, 'una lectura fallida: nada');
    // la orden abierta (contexto aún leyéndose) también se entera por el respaldo
    R.ev("_ord = { pre: {}, ctx: null };");
    const e9 = senHoy({ id: 1006, symbol: 'QQQ', estrategia_id: 'E9', direccion: 'PUT' });
    R.ev(`senalesAvisosAnotar(${JSON.stringify({ data: [e9], error: null })})`);
    igual(R.ev('(_ord.senalesContraPend || []).map(s => s.id)'), [1006], '…y una CT15 nueva entra en la advertencia de la orden (pendiente del contexto)');
    R.ev('_ord = null;');
  }
  {
    // c) «Te perdiste» al volver a la ventana con la red aún dormida: la lectura del focus FALLA
    let falla = true;
    const lista = [senHoy({ id: 1101, creado_at: ahoraIso(4) })];
    const R = cargar({ enrutar: (t) => (t === 'senales' ? (falla ? { data: null, error: { message: 'Failed to fetch' } } : { data: lista, error: null }) : { data: [], error: null }) });
    await respirar();
    R.ev("sesionActiva = { user: { id: 'u1' } };");
    const focos = R.oyentesWin.focus || [];
    assert(focos.length >= 2, 'oyentes de focus registrados (versión nueva y «Te perdiste»)');
    const t0 = R.timers.length;
    focos.forEach(f => f());
    const tf = R.timers.slice(t0).find(t => t.ms === 1200);
    igual([!!tf, R.sb.llamadas.filter(l => l.tabla === 'senales').length], [true, 0], 'focus: «Te perdiste» espera 1,2 s como visibilitychange (al abrir la tapa la red aún no despertó), no lee al instante');
    const t1 = R.timers.length;
    tf.f();
    await esperar(() => R.timers.slice(t1).some(t => t.ms === 5000));
    igual([R.ev('_senAv.revisado'), R.ev('_senAv.err'), R.ev('_senAv.avisos.size')], [0, 'Failed to fetch', 0], 'la lectura falla: NO se gasta el mínimo de 20 s (revisado = 0)');
    const re = R.timers.slice(t1).filter(t => t.ms === 5000);
    igual(re.length, 1, '…y se programa UN reintento a los 5 s');
    // la llamada de visibilitychange 1,2 s después ya no cae en los 20 s
    falla = false;
    igual(await R.ev('revisarSenalesPerdidas(false)'), 1, 'la siguiente mirada (visibilitychange) vuelve a leer: «Te perdiste» sale (antes: n2 = 0 por los 20 s)');
    assert(/Te perdiste: TSLA CALL CT15A hace 4 min/.test(R.nodos['#avSen'].innerHTML), '«Te perdiste: TSLA CALL CT15A hace 4 min…» en #avSen');
    // solo con el reintento (la Mac: solo focus, sin visibilitychange)
    const R2 = cargar({ enrutar: (t) => (t === 'senales' ? (falla ? { data: null, error: { message: 'Failed to fetch' } } : { data: lista, error: null }) : { data: [], error: null }) });
    await respirar();
    R2.ev("sesionActiva = { user: { id: 'u1' } };");
    falla = true;
    const t2 = R2.timers.length;
    await R2.ev('revisarSenalesPerdidas(false)');
    const re2 = R2.timers.slice(t2).find(t => t.ms === 5000);
    assert(re2, 'falla: reintento programado');
    falla = false; re2.f();
    await esperar(() => R2.ev('_senAv.avisos.size') === 1);
    igual([R2.ev('_senAv.avisos.size'), R2.ev(`_senAv.avisos.get('${claveHoy()}').modo`)], [1, 'perdida'], 'sin otra mirada, el reintento de los 5 s saca «Te perdiste»');
    // con la red caída de verdad, como mucho 3 reintentos seguidos (no un bucle)
    falla = true;
    const R3 = cargar({ enrutar: (t) => (t === 'senales' ? { data: null, error: { message: 'Failed to fetch' } } : { data: [], error: null }) });
    await respirar();
    R3.ev("sesionActiva = { user: { id: 'u1' } };");
    const t3 = R3.timers.length;
    await R3.ev('revisarSenalesPerdidas(false)');
    for (let i = 0; i < 6; i++) {
      const pend = R3.timers.slice(t3).filter(t => t.ms === 5000 && !t.hecho);
      if (!pend.length) break;
      pend.forEach(t => { t.hecho = true; t.f(); });
      await esperar(() => false, 15);
    }
    igual(R3.timers.slice(t3).filter(t => t.ms === 5000).length, 3, 'red caída: 3 reintentos y para (la siguiente mirada trae otros 3)');
  }
  {
    // d) B5: la CT15 que entra MIENTRAS cargarCtxOrden lee (broker_trades en páginas + el libro) no se pierde
    const btD = C.diferido();
    const R = cargar({ audio: 'running', enrutar: (t) => (t === 'broker_trades' ? btD.promesa : { data: [], error: null }) });
    await respirar();
    R.ev("sesionActiva = { user: { id: 'u1' } };");
    R.ev("_ord = { pre: {}, broker: 'etrade', ctx: null };");
    const p = R.ev('cargarCtxOrden()');
    await esperar(() => R.sb.llamadas.some(l => l.tabla === 'senales'));
    assert(R.sb.llamadas.some(l => l.tabla === 'senales'), 'cargarCtxOrden ya leyó las E8/E9 de hoy (ninguna aún)');
    const ct = senHoy({ id: 1201, symbol: 'TSLA', estrategia_id: 'E8', direccion: 'CALL' });
    R.ev(`senalNuevaRT({ new: ${JSON.stringify(ct)} })`);   // el INSERT de la CT15A llega con ctx aún null
    igual(R.ev('(_ord.senalesContraPend || []).map(s => s.id)'), [1201], 'con el contexto aún leyéndose, la CT15 queda pendiente en _ord.senalesContraPend');
    btD.resolver({ data: [], error: null });
    await p;
    igual([R.ev('_ord.ctx.senalesContra.map(s => s.id)'), R.ev('_ord.senalesContraPend')], [[1201], null], 'al asignar ctx se fusiona (antes cargarCtxOrden la pisaba con su lista vacía)');
    igual(R.ev("avisosContraOrden({ accion: 'compra', tipo: 'PUT', symbol: 'TSLA' }, _ord.ctx, {}, hoyNY(), Date.now())").length, 1, '…y la compra PUT de TSLA dice «Esta compra va contra la señal de hoy»');
    // senalesContraOrden: lo de la caché de avisos (mismo usuario) también cuenta, y solo E8/E9
    R.ev("_ord = { pre: {}, ctx: null };");
    const sc = R.ev(`senalesContraOrden({ data: [], error: { message: 'x' } }, _ord, hoyNY()).map(s => s.id).sort()`);
    igual(sc, [1201], 'con la lectura de la orden fallida, las CT15 de hoy que ya tiene la caché de avisos (no la E5 ni otro día)');
    igual(R.ev(`senalesContraOrden(${JSON.stringify({ data: [ct], error: null })}, null, hoyNY()).length`), 1, 'sin orden ni pendientes: la lectura tal cual');
    R.ev('_ord = null;');
  }
  {
    // e) las tarjetas flotantes no tapan un cuadro abierto (la hoja de la orden)
    const css = (INDEX.match(/<style>[\s\S]*?<\/style>/) || [''])[0];
    assert(/body:has\(> \.modal\) \.avsen\{display:none\}/.test(css), 'con una .modal abierta (#modalOrden, #modalSenales…) las tarjetas se esconden: queda la campana con su número');
    assert(/m\.className = 'modal'; m\.id = 'modalOrden';/.test(extraer('abrirOrden')) && /document\.body\.appendChild\(m\);/.test(extraer('abrirOrden')), 'la hoja de la orden es una .modal hija directa de body (la regla la alcanza)');
  }

  C.resumen();
})().catch(e => { C.falla('la suite reventó: ' + String((e && e.stack) || e)); C.resumen(); });
