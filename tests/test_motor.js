#!/usr/bin/env node
/* Pruebas de la v81 · spec83 F1 · la APP del motor de la Mac (diseño §9.1, contrato motor/CONTRATO.md versión 1):
   el ticket y lo que va bajo el botón (P36), COMPRAR en gris con su motivo (P7, P26, sesión de E*TRADE, operación abierta,
   horario, sin latido), el panel de la operación (niveles en centavos, % y $ sobre el bid), los ajustes con «Aplicar» y
   «esto vende ya» (segundo toque con confirmo_venta y un comando_id NUEVO), el registro en vivo, la barra del motor con
   «MOTOR SIN LATIDO, VENDE TÚ» a los 10 s, la sesión de E*TRADE al motor (al entrar o renovar) y «borrar sesión del servidor»,
   la app sin consultar E*TRADE con una operación del motor abierta, HUÉRFANA (retoma / ya vendí), el registro del equipo con
   PIN y firma ECDSA P-256 (P32), «ya desbloqueé moomoo» con los días de OpenD (P26), las posiciones del motor sin GTC
   automática ni «Orden lista» ni adopción, y MOTOR_ACTIVO = false = la app de la v80 (salvo P33, la regla de las 10:30).
   El motor NO existe aquí: todo va con dobles (ni red, ni OpenD, ni E*TRADE, ni Supabase). Funciones REALES del fuente.
   Uso: node test_motor.js ../app/main.js */
'use strict';
const path = require('path');
const fs = require('fs');
const nodeCrypto = require('crypto');
const { execFileSync } = require('child_process');
const C = require(path.join(__dirname, 'casa_pruebas.js'))(process.argv[2], 'test_motor.js');
const { FUENTE, assert, igual, construir, extraer, esc, localStorageFalso, nodo, respirar } = C;
const RAIZ = path.resolve(path.dirname(path.resolve(process.argv[2] || '../app/main.js')), '..');
const wc = globalThis.crypto;

const CONSTS = ['MOTOR_BASE', 'MOTOR_ORIGEN', 'MOTOR_CONTRATO', 'MOTOR_PREAMBULO', 'MOTOR_SIN_LATIDO_MS', 'MOTOR_FLUJO_MUDO_MS', 'MOTOR_SALUD_TOPE_MS',
  'MOTOR_TOPE_MS', 'MOTOR_RESERVA_ESPERA_MS', 'MOTOR_EVENTOS_MAX', 'MOTOR_ESTADOS', 'MOTOR_TERMINALES', 'MOTOR_TEXTO_ESTADO', 'MOTOR_CON_SALIR', 'MOTOR_BROKERS',
  'MOTOR_BROKER_TXT', 'MOTOR_MODOS', 'MOTOR_ENTORNO_TXT', 'MOTOR_PAPEL', 'MOTOR_ALARMAS_BROKER', 'MOTOR_AJUSTES_FABRICA', 'MOTOR_LIMITES', 'MOTOR_MOTIVOS', 'MOTOR_CIERRE', 'MOTOR_HUERFANA',
  'MOTOR_ALARMAS', 'MOTOR_ALARMAS_SALIR', 'MOTOR_ALARMAS_BANNER', 'MOTOR_VISTA_VIEJA_MS', 'MOTOR_ERRORES', 'MOTOR_TXT_APP', 'MOTOR_K', 'MOTOR_IDB', 'MOTOR_TXT_DEL_MOTOR', 'TAB_MOTOR', 'TABS', 'MOTOR_HIST_MAX', 'MOTOR_HIST_PASO_MS', 'MOTOR_GRAF_PUNTOS', 'MOTOR_LADO_TXT', 'MOTOR_EN_POSICION', 'MOTOR_DISPARO_TXT', 'MOTOR_TOAST_MS'];
const PURAS = ['motorActivo', 'motorNoTerminal', 'motorFmtC', 'motorFmtPrima', 'motorFmtMc', 'motorFmtPbs', 'motorMontoC', 'motorStrikeTxt', 'motorOcc',
  'motorOccDe', 'motorContratoTxt', 'motorTextoFirma', 'motorB64url', 'motorCodigoNorm', 'motorValidarAjustes', 'motorTextoRespuesta', 'motorParsearNdjson',
  'motorAplicarLinea', 'motorPonSalir', 'motorEnPapel', 'motorEntornoConocido', 'motorModo', 'motorCuentaFin', 'motorEntornoMarcaHtml', 'motorSalirDelModo', 'motorTicketDelModo', 'motorAlarmaDeEtrade', 'motorVistaFresca', 'motorSalirVende', 'motorTuyosMismo', 'motorSalirActual', 'motorSalirNadaSeguro', 'motorTuyosTxt', 'motorSalirTuyasHtml', 'motorBannerMacHtml', 'motorPonAlarma', 'motorAlarmasVigentes', 'motorContratosVivos', 'motorPoseeContrato', 'motorLatidoMs', 'motorSinLatido', 'motorOpVista',
  'motorDesbloqueoTxt', 'motorTickersTabla', 'motorComprarEstado', 'motorSaltadoTxt', 'motorBajoBotonHtml', 'motorBotonComprarHtml', 'motorTicketHtml',
  'motorSobreBid', 'motorNivelesHtml', 'motorPanelHtml', 'motorHistPon', 'motorVamos', 'motorPrecioDe', 'motorPrecioVivo', 'motorPanelPartes', 'motorPanelMarco', 'motorHistDe', 'motorResultadoA', 'motorFmtCs', 'motorDistTxt', 'motorDuracionTxt', 'motorContratoPartes', 'motorResultadoCerradaPbs', 'motorTono', 'motorVigilaItems', 'motorAhoraTxt', 'motorVigilaHtml', 'motorMarcas', 'motorEscala', 'motorPistaHtml', 'motorGraficoHtml', 'motorHeroHtml', 'motorBarraOpHtml', 'motorAvisoCambio', 'motorAvisoPrev', 'motorAjustesHtml', 'motorHoraMs', 'motorRegistroHtml', 'motorDiaNY', 'motorMotivoOpTxt', 'motorOpsHoyHtml', 'motorHuerfanaHtml', 'motorAlarmasHtml',
  'motorBarraHtml', 'motorAccesosHtml', 'motorTarjetaDelMotor', 'motorNotaOrdenLista', 'tabsNav', 'motorEsDelMotor', 'motorFiltrarPosiciones',
  'motorSenalDelMotor', 'motorBloqueaEtradeApp', 'motorRespuestaBloqueoEt', 'motorPruebaEquipo', 'motorFirmar', 'motorJwkPublica', 'motorUuid'];
const estadoVacio = () => ({ alcanzable: null, estado: null, accesos: null, arranqueId: null, seq: 0, op: null, precio: null, preparadoId: null, candidato: null,
  saltados: [], prepMotivo: null, prepTexto: null, eventos: [], alarmas: [], ultimoLatidoMs: null, flujo: null, sb: { latido: null, op: null, dia: null, ts: 0 },
  equipo: null, ticket: null, ajEdit: null, ajErr: '', aplicarPend: null, huErr: '', enVuelo: {}, etArranque: null, sonadas: {}, estadoMs: 0 });
// Las puras con su interruptor (activo = window.MESA2.MOTOR_ACTIVO) y su estado en memoria
function mk(activo, m) {
  const win = { MESA2: activo === undefined ? {} : { MOTOR_ACTIVO: activo, MOTOR_DUENO_UID: 'u1' } };
  const _motor = m || estadoVacio();
  const P = construir(PURAS, { esc, window: win, _motor, planUid: () => 'u1' }, { consts: CONSTS });
  P.win = win; P._motor = _motor;
  return P;
}
const P = mk(true);
const OCC = 'TSLA  261221C00500000';
const opAbierta = (x) => Object.assign({ id: 'op1', broker: 'moomoo', simbolo: 'TSLA', raiz: 'TSLA', lado: 'CALL', vencimiento: '2026-12-21', strike_c: 50000, occ: OCC,
  contratos_llenos: 2, contratos_pedidos: 2, suma_compra_c: 284, precio_compra_mc: 142000, modo: 'TRAILING', sl_pct: 50, act_pct: 40, trail_pct: 30, esc_bajo: 40, esc_alto: 50,
  max_bid_c: 300, armado: true, sl_c: 71, piso_c: 199, nivel_c: 210, tp_c: 213, estado: 'ABIERTA', version: 3 }, x || {});

// ════════════════ 1. los textos y números del contrato: copia fiel de motor/mesa2motor/contrato.py ════════════════
{
  igual([P.MOTOR_BASE, P.MOTOR_ORIGEN, P.MOTOR_CONTRATO, P.MOTOR_PREAMBULO, P.MOTOR_SIN_LATIDO_MS, P.MOTOR_FLUJO_MUDO_MS, P.MOTOR_RESERVA_ESPERA_MS],
    ['http://127.0.0.1:8790', 'https://avaldano2211.github.io', 1, 'MESA2-MOTOR-V1', 10000, 6000, 10000], 'base 127.0.0.1:8790, Origin exacto, contrato 1, preámbulo, 10 s sin latido, 6 s de flujo mudo, 10 s de reserva');
  igual(P.MOTOR_ESTADOS, ['ELIGIENDO', 'COMPRANDO', 'CANCELANDO_COMPRA', 'ABIERTA', 'VENDIENDO', 'CERRADA', 'ERROR', 'HUERFANA'], 'los 8 estados');
  igual(P.MOTOR_AJUSTES_FABRICA, { modo: 'TRAILING', sl_pct: 50, act_pct: 40, trail_pct: 30, esc_bajo: 40, esc_alto: 50 }, 'ajustes de fábrica (spec83 (9), P24, P25)');
  // J-C9: la app se compara SIEMPRE con la copia fija tests/contrato_motor_v1.json (sacada de contrato.py con
  // tests/generar_contrato_motor.py). Si el motor está al lado (../wt-motor), además se comprueba que la copia fija
  // sigue siendo la de contrato.py. Sin el motor al lado, la suite FALLA salvo MESA2_SIN_MOTOR=1 (nada se omite en silencio).
  const K = JSON.parse(fs.readFileSync(path.join(__dirname, 'contrato_motor_v1.json'), 'utf8'));
  // el orden de las claves no es contrato: se comparan con las claves ordenadas
  const canon = (x) => Array.isArray(x) ? x.map(canon) : (x && typeof x === 'object') ? Object.keys(x).sort().reduce((o, k) => { o[k] = canon(x[k]); return o; }, {}) : x;
  igual(canon(P.MOTOR_MOTIVOS), canon(K.MOTIVOS), 'MOTIVOS (no compra + otros) = contrato v1, texto por texto');
  igual(canon(P.MOTOR_CIERRE), canon(K.MOTIVOS_CIERRE), 'MOTIVOS_CIERRE = contrato v1');
  igual(canon(P.MOTOR_HUERFANA), canon(K.MOTIVOS_HUERFANA), 'MOTIVOS_HUERFANA = contrato v1');
  igual(canon(P.MOTOR_ALARMAS), canon(K.ALARMAS), 'ALARMAS = contrato v1');
  igual(canon(P.MOTOR_ERRORES), canon(K.ERRORES_HTTP), 'ERRORES_HTTP (textos) = contrato v1');
  igual(canon(P.MOTOR_TEXTO_ESTADO), canon(K.TEXTO_ESTADO), 'TEXTO_ESTADO = contrato v1');
  igual([P.MOTOR_CONTRATO, P.MOTOR_BASE, P.MOTOR_ORIGEN, P.MOTOR_PREAMBULO], [K.VERSION_CONTRATO, 'http://127.0.0.1:' + K.PUERTO, K.ORIGEN_APP, K.PREAMBULO_FIRMA], 'versión, puerto, origen y preámbulo = contrato v1');
  igual(canon([P.MOTOR_ESTADOS.slice().sort(), P.MOTOR_AJUSTES_FABRICA, P.MOTOR_LIMITES]), canon([K.ESTADOS.slice().sort(), K.AJUSTES_FABRICA, K.LIMITES_AJUSTES]), 'estados, ajustes de fábrica y límites = contrato v1');
  const MOTOR_DIR = path.resolve(RAIZ, '..', 'wt-motor', 'motor');
  if (fs.existsSync(path.join(MOTOR_DIR, 'mesa2motor', 'contrato.py'))) {
    let vivo = null;
    try { vivo = execFileSync('python3', ['-I', path.join(__dirname, 'generar_contrato_motor.py'), MOTOR_DIR, '--comprobar'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e) { C.falla('no pude leer contrato.py con generar_contrato_motor.py: ' + ((e && e.message) || e)); }
    if (vivo != null) igual(canon(JSON.parse(vivo)), canon(K), 'la copia fija contrato_motor_v1.json = contrato.py del motor (si no: python3 -I tests/generar_contrato_motor.py ../wt-motor/motor)');
  } else if (process.env.MESA2_SIN_MOTOR === '1') console.log('nota: MESA2_SIN_MOTOR=1: sin el motor al lado; la app se comparó solo con la copia fija');
  else C.falla('no encuentro ../wt-motor/motor/mesa2motor/contrato.py para comprobar la copia fija (si es a propósito: MESA2_SIN_MOTOR=1)');
}

// ════════════════ 2. formatos ENTEROS (centavos, milésimas de centavo, puntos básicos) y el OCC ════════════════
{
  igual([P.motorFmtC(142), P.motorFmtC(-5), P.motorFmtC(123456), P.motorFmtC(0), P.motorFmtC(1.5), P.motorFmtC(null)], ['$1.42', '-$0.05', '$1,234.56', '$0.00', '—', '—'], 'motorFmtC: centavos enteros → $ (no enteros: —)');
  igual([P.motorFmtPrima(142), P.motorFmtPrima(7), P.motorFmtMc(142000), P.motorFmtMc(142333), P.motorFmtMc(100), P.motorFmtMc(1.2)], ['1.42', '0.07', '1.42', '1.4233', '0.0010', '—'], 'prima y milésimas de centavo (4 decimales, truncado)');
  igual([P.motorFmtPbs(1234), P.motorFmtPbs(-500), P.motorFmtPbs(0), P.motorFmtPbs(1200, true), P.motorFmtPbs(1250, true), P.motorFmtPbs(5)], ['+12.34 %', '-5 %', '0 %', '12 %', '12.5 %', '+0.05 %'], 'puntos básicos → %');
  igual(['500', '500.5', '$1,250.00', '1250,50', ' 75 ', 'abc', '0', '1.234', '-5', '', '12345678'].map(P.motorMontoC),
    [50000, 50050, 125000, 125050, 7500, null, null, null, null, null, null], 'motorMontoC: el monto tecleado → centavos enteros (sin parseFloat)');
  assert(['500', '500.5', '1250,50'].map(P.motorMontoC).every(Number.isInteger), 'motorMontoC siempre entero');
  igual(['0.29', '1.15', '4.35', '1,000.07'].map(P.motorMontoC), [29, 115, 435, 100007], 'centavos exactos donde la coma flotante falla (0.29 × 100 = 28.999…)');
  igual([P.motorStrikeTxt(50000), P.motorStrikeTxt(50250), P.motorStrikeTxt(50025), P.motorStrikeTxt(0)], ['500', '502.5', '500.25', '—'], 'strike en centavos → texto');
  igual(P.motorOcc('TSLA', '2026-12-21', 'CALL', 50000), OCC, 'OCC: raíz a 6 + AAMMDD + C + strike × 1000 a 8 dígitos');
  igual([P.motorOcc('SPX', '2026-12-21', 'PUT', 585000), P.motorOcc('spxw', '2026-12-21', 'P', 585000), P.motorOcc('TSLA', '2026-12-21', 'PUT', 50250)],
    ['SPXW  261221P05850000', 'SPXW  261221P05850000', 'TSLA  261221P00502500'], 'OCC: SPX y SPXW → SPXW; PUT con medio dólar');
  igual(P.motorOcc('TSLA', '2026-12-21', 'CALL', 50000).length, 21, 'OCC de 21 caracteres');
  igual([P.motorOcc('TSLA', 'mañana', 'CALL', 50000), P.motorOcc('TSLA', '2026-12-21', 'X', 50000), P.motorOcc('TSLA', '2026-12-21', 'CALL', 0)], [null, null, null], 'OCC inválido → null');
  igual(P.motorOccDe({ symbol: 'TSLA', expiracion: '2026-12-21', direccion: 'CALL', strike: 500 }), OCC, 'motorOccDe: la posición de la app (strike en dólares) → el mismo OCC');
  igual(P.motorOccDe({ symbol: 'SPXW', exp: '2026-12-21', direccion: 'put', strike: '5850' }), 'SPXW  261221P05850000', 'motorOccDe con exp y strike en texto');
  igual(P.motorContratoTxt({ simbolo: 'TSLA', raiz: 'TSLA', lado: 'CALL', strike_c: 50000, vencimiento: '2026-12-21', es_0dte: true }), 'TSLA 500 C · 21-dic (0DTE)', 'contrato en texto');
}

// ════════════════ 3. firma del equipo (P32): texto firmado, ECDSA P-256 IEEE P1363 en base64url, cabeceras, prueba HMAC ════════════════
(async () => {
  igual(P.motorTextoFirma('POST', '/motor/comprar', 1766300000000, 'c-1', 'ab12'), 'MESA2-MOTOR-V1\nPOST\n/motor/comprar\n1766300000000\nc-1\nab12', 'texto firmado: 6 líneas, sin salto final');
  igual(P.motorTextoFirma('GET', '/motor/registro?operacion_id=x&desde_seq=0', 5, null, 'e3'), 'MESA2-MOTOR-V1\nGET\n/motor/registro?operacion_id=x&desde_seq=0\n5\n\ne3', 'GET: la ruta con la query y comando_id vacío');
  igual([P.motorB64url(new Uint8Array([251, 255, 0])), P.motorB64url(new Uint8Array([1]))], ['-_8A', 'AQ'], 'base64url sin relleno');
  const par = await wc.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
  const txt = P.motorTextoFirma('POST', '/motor/salir_ya', 123, 'c-9', 'ff');
  const f = await P.motorFirmar(par.privateKey, txt);
  assert(/^[A-Za-z0-9_-]{86}$/.test(f), 'firma: 64 bytes (r‖s) en base64url = 86 caracteres sin relleno', f);
  const bytes = Buffer.from(f.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  igual(bytes.length, 64, 'IEEE P1363: 64 bytes');
  assert(await wc.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, par.publicKey, bytes, new TextEncoder().encode(txt)), 'la firma se verifica con la clave pública');
  const jwk = await P.motorJwkPublica(par.publicKey);
  igual(Object.keys(jwk).sort(), ['crv', 'kty', 'x', 'y'], 'la clave pública que se registra: solo kty, crv, x, y (sin d)');
  igual([jwk.kty, jwk.crv], ['EC', 'P-256'], 'EC P-256');
  // cabeceras: motorCabeceras con el equipo en memoria y la sesión de la Mesa
  const m = estadoVacio(); m.equipo = { id: 'eq-1', nombre: 'Mac', par };
  const S = construir(['motorCabeceras', 'motorTextoFirma', 'motorFirmar', 'motorB64url', 'sha256Hex'], { _motor: m, sesionActiva: { access_token: 'JWT' }, window: { crypto: wc } }, { consts: ['MOTOR_PREAMBULO', 'MOTOR_TXT_APP'] });
  const cuerpo = JSON.stringify({ comando_id: 'c-77', operacion_id: 'op1' });
  const h = await S.motorCabeceras('POST', '/motor/salir_ya', cuerpo, 'firma');
  igual([h.Authorization, h['X-Mesa-Equipo'], h['Content-Type'], /^\d{13}$/.test(h['X-Mesa-Ts'])], ['Bearer JWT', 'eq-1', 'application/json', true], 'cabeceras: Bearer, X-Mesa-Equipo, X-Mesa-Ts en ms');
  const sha = nodeCrypto.createHash('sha256').update(cuerpo).digest('hex');
  const esperado = `MESA2-MOTOR-V1\nPOST\n/motor/salir_ya\n${h['X-Mesa-Ts']}\nc-77\n${sha}`;
  assert(await wc.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, par.publicKey, Buffer.from(h['X-Mesa-Firma'].replace(/-/g, '+').replace(/_/g, '/'), 'base64'), new TextEncoder().encode(esperado)),
    'X-Mesa-Firma firma el texto del contrato con el comando_id del cuerpo y el sha256 hex del cuerpo');
  const hj = await S.motorCabeceras('POST', '/motor/equipos/codigo', '{}', 'jwt');
  igual([hj.Authorization, 'X-Mesa-Firma' in hj], ['Bearer JWT', false], 'nivel jwt: sin firma');
  const hp = await S.motorCabeceras('GET', '/motor/salud', '', 'publica');
  igual('Authorization' in hp, false, 'salud: pública, sin datos');
  m.equipo = null;
  let lanzo = false; try { await S.motorCabeceras('POST', '/motor/comprar', '{}', 'firma'); } catch (e) { lanzo = /Registra este equipo/.test(e.message); }
  assert(lanzo, 'sin equipo registrado no se firma (y no sale la petición)');
  // código de emparejamiento y prueba HMAC (CONTRATO §2.4)
  igual([P.motorCodigoNorm('abcd-efgh'), P.motorCodigoNorm(' 2345 6789 '), P.motorCodigoNorm('ABCD-EFGI'), P.motorCodigoNorm('ABCDEFG'), P.motorCodigoNorm('ABCDEFGU')],
    ['ABCDEFGH', '23456789', null, null, null], 'código: 8 de Crockford (sin I L O U), con o sin guion');
  const pr = await P.motorPruebaEquipo('abcd-efgh', 'XX', 'YY');
  const prN = nodeCrypto.createHmac('sha256', 'ABCDEFGH').update('MESA2-EQUIPO-V1\nXX\nYY').digest('base64url');
  igual(pr, prN, 'prueba = base64url(HMAC-SHA256(código en mayúsculas sin guion, "MESA2-EQUIPO-V1\\n"+x+"\\n"+y))');
})().then(seguir).catch(e => { C.falla('excepción en §3: ' + (e && e.stack)); seguir(); });

async function seguir() {
// ════════════════ 4. ajustes: límites del contrato (§3.4, P25) ════════════════
{
  const F = P.MOTOR_AJUSTES_FABRICA;
  igual(P.motorValidarAjustes(F), { ok: true, ajustes: F }, 'de fábrica: válidos');
  const mal = (cambio) => P.motorValidarAjustes(Object.assign({}, F, cambio));
  igual([mal({ sl_pct: 0 }).campo, mal({ sl_pct: 100 }).campo, mal({ act_pct: 39 }).campo, mal({ trail_pct: 96 }).campo, mal({ trail_pct: 0 }).campo,
    mal({ esc_bajo: 39 }).campo, mal({ esc_alto: 40 }).campo, mal({ esc_alto: 45, esc_bajo: 45 }).campo, mal({ modo: 'OTRO' }).campo, mal({ sl_pct: 50.5 }).campo],
    ['sl_pct', 'sl_pct', 'act_pct', 'trail_pct', 'trail_pct', 'esc_bajo', 'esc_alto', 'esc_alto', 'modo', 'sl_pct'], 'fuera de rango: el campo que falla');
  igual(mal({ sl_pct: '45', modo: 'ESCALON' }).ajustes, Object.assign({}, F, { sl_pct: 45, modo: 'ESCALON' }), 'texto «45» → entero 45');
  assert(/Activación y piso: 40 % o más/.test(mal({ act_pct: 30 }).texto), 'el texto del límite (P25: activación ≥ 40)');
}

// ════════════════ 5. el flujo NDJSON y el reductor ════════════════
{
  const r = P.motorParsearNdjson('{"tipo":"latido","seq":1}\n{"tipo":"hola"}\nbasura\n{"tipo":"prec');
  igual([r.lineas.map(l => l.tipo), r.resto], [['latido', 'hola'], '{"tipo":"prec'], 'NDJSON: líneas completas, la basura se ignora, el trozo sin terminar queda en resto');
  const m = estadoVacio();
  P.motorAplicarLinea(m, { tipo: 'hola', seq: 1, arranque_id: 'A1', estado: { motor: { listo: true }, accesos: { opend: 'CONECTADO' }, operacion: opAbierta() } }, 1000);
  igual([m.arranqueId, m.seq, m.op.id, m.accesos.opend, m.ultimoLatidoMs], ['A1', 1, 'op1', 'CONECTADO', 1000], 'hola: arranque, estado, accesos y operación');
  P.motorAplicarLinea(m, { tipo: 'operacion', seq: 2, operacion: opAbierta({ version: 2, nivel_c: 1 }) }, 1100);
  igual(m.op.nivel_c, 210, 'una OPERACION de versión vieja no pisa la nueva');
  P.motorAplicarLinea(m, { tipo: 'operacion', seq: 3, operacion: opAbierta({ version: 4, nivel_c: 220 }) }, 1200);
  igual(m.op.nivel_c, 220, 'la versión nueva sí');
  P.motorAplicarLinea(m, { tipo: 'evento', seq: 4, evento: { seq: 4, ts: '2026-12-21T14:31:02.123Z', tipo: 'NIVEL', texto: 'nivel 2.20' } }, 1300);
  P.motorAplicarLinea(m, { tipo: 'evento', seq: 4, evento: { seq: 4, ts: '2026-12-21T14:31:02.123Z', tipo: 'NIVEL', texto: 'nivel 2.20' } }, 1300);
  igual(m.eventos.length, 1, 'evento repetido (reconexión con desde_seq): una vez');
  P.motorAplicarLinea(m, { tipo: 'precio', operacion_id: 'otra', bid_c: 1 }, 1400);
  igual(m.precio, null, 'precio de otra operación: no se pinta');
  P.motorAplicarLinea(m, { tipo: 'precio', operacion_id: 'op1', occ: OCC, bid_c: 150, ask_c: 155, valido: true, edad_ms: 300, fuente: 'opend', pct_bid_pbs: 563, ganancia_bid_c: 1600 }, 1500);
  igual(m.precio.bid_c, 150, 'precio de la operación: sí');
  m.preparadoId = 'P1';
  P.motorAplicarLinea(m, { tipo: 'candidato', preparado_id: 'P0', candidato: { occ: 'X' }, saltados: [] }, 1600);
  igual(m.candidato, null, 'candidato de otro preparado: no');
  P.motorAplicarLinea(m, { tipo: 'candidato', preparado_id: 'P1', candidato: null, saltados: [{ strike_c: 50000, motivo: 'spread', spread_pbs: 1200 }], motivo: 'spread_alto', texto: 'Todos…' }, 1700);
  igual([m.candidato, m.saltados.length, m.prepMotivo], [null, 1, 'spread_alto'], 'candidato del preparado vigente (con motivo y saltados)');
  P.motorAplicarLinea(m, { tipo: 'alarma', codigo: 'VENTA_EN_ESPERA', texto: 'Venta en espera por el límite de moomoo (3 s).', urgente: false, operacion_id: 'op1' }, 1800);
  P.motorAplicarLinea(m, { tipo: 'mac_a_dormir', operacion_id: 'op1', estado: 'ABIERTA' }, 1900);
  igual(P.motorAlarmasVigentes(m).map(a => [a.codigo, a.urgente]), [['VENTA_EN_ESPERA', false], ['MAC_A_DORMIR', true]], 'alarmas: venta en espera y LA MAC SE VA A DORMIR (urgente)');
  // D-DORMIR («solo avísame en grande»): banner rojo .mtban en la barra (todas las pestañas), no una línea de la lista
  const barraMac = (al) => P.motorBarraHtml({ activo: true, alcanzable: true, conFlujo: true, latidoMs: 1900, ahoraMs: 1950, op: m.op, alarmas: al });
  igual(P.motorAlarmasHtml(P.motorAlarmasVigentes(m)).includes('LA MAC SE VA A DORMIR'), false, 'MAC_A_DORMIR no va en la lista pequeña');
  assert(/<div class="mtban" data-mt="dormir">LA MAC SE VA A DORMIR CON UNA OPERACIÓN ABIERTA<small>TSLA 500 C[^<]*moomoo/.test(barraMac(P.motorAlarmasVigentes(m))), 'MAC_A_DORMIR: banner rojo grande con el contrato y el bróker');
  P.motorAplicarLinea(m, { tipo: 'mac_desperto', operacion_id: 'op1', durmio_ms: 95000, estado: 'ABIERTA' }, 1960);
  igual(P.motorAlarmasVigentes(m).map(a => a.codigo), ['VENTA_EN_ESPERA', 'MAC_DURMIO'], 'al despertar MAC_DURMIO releva a MAC_A_DORMIR');
  assert(/data-mt="durmio">LA MAC SE DURMIÓ CON UNA OPERACIÓN ABIERTA<small>La Mac se durmió con una operación abierta\. \(95 s dormida\)/.test(barraMac(P.motorAlarmasVigentes(m))), 'al despertar: banner grande con lo que durmió');
  igual(barraMac([{ codigo: 'MAC_A_DORMIR', operacion_id: 'otra', texto: 'x' }]).includes('mtban'), false, 'banner de la Mac: solo de la operación viva');
  P.motorAplicarLinea(m, { tipo: 'mac_a_dormir', operacion_id: 'op1', estado: 'ABIERTA' }, 1970);
  igual(P.motorAlarmasVigentes(m).map(a => a.codigo), ['VENTA_EN_ESPERA', 'MAC_A_DORMIR'], 'se vuelve a dormir: otra vez MAC_A_DORMIR');
  // el iPhone (sin flujo) lo ve por motor_eventos de Supabase
  const mi = estadoVacio(); mi.op = m.op;
  P.motorAplicarLinea(mi, { tipo: 'evento', evento: { seq: 1, ts: '2026-12-21T15:00:00Z', tipo: 'ALARMA', operacion_id: 'op1', texto: 'LA MAC SE VA A DORMIR CON UNA OPERACIÓN ABIERTA', datos: { codigo: 'MAC_A_DORMIR' } } }, 2000);
  assert(P.motorBarraHtml({ activo: true, alcanzable: false, latidoMs: 1990, ahoraMs: 2000, op: mi.op, alarmas: P.motorAlarmasVigentes(mi), deSupabase: true }).includes('data-mt="dormir"'), 'iPhone: el banner de la Mac sale del evento ALARMA de Supabase');
  P.motorAplicarLinea(m, { tipo: 'mac_a_dormir', operacion_id: null, estado: null }, 1950);
  igual(P.motorAlarmasVigentes(m).length, 2, 'mac_a_dormir sin operación: sin alarma');
  P.motorAplicarLinea(m, { tipo: 'operacion', operacion: opAbierta({ version: 9, estado: 'CERRADA', motivo_cierre: 'TRAILING' }) }, 2000);
  igual(P.motorAlarmasVigentes(m).length, 0, 'operación cerrada: sus alarmas ya no se enseñan');
  P.motorAplicarLinea(m, { tipo: 'hola', arranque_id: 'A2', estado: { operacion: null } }, 2100);
  igual([m.arranqueId, m.eventos.length], ['A2', 0], 'arranque nuevo del motor: el registro empieza de cero');
  // registro en vivo: lo más nuevo arriba, hora NY con milisegundos
  const html = P.motorRegistroHtml([{ ts: '2026-12-21T14:31:02.123Z', tipo: 'COMPRA', texto: 'primero' }, { ts: '2026-12-21T14:31:05.000Z', tipo: 'ALARMA', texto: 'segundo' }]);
  assert(html.indexOf('segundo') < html.indexOf('primero') && html.includes('09:31:02.123') && html.includes('mtrojo'), 'registro: nuevo arriba, hora NY con ms, ALARMA en rojo');
}

// ════════════════ 5a. v84: «Operaciones de hoy» (motor_operaciones de Supabase; no se borra al reiniciar el motor) ════════════════
{
  igual(P.motorDiaNY('2026-12-22T04:30:00Z'), '2026-12-21', 'día NY: las 23:30 ET del 21 son el 21');
  igual(P.motorDiaNY('2026-12-22T14:46:55Z'), '2026-12-22', 'día NY de una compra de las 9:46 ET');
  const ops = [
    { id: 'a', entorno: 'SIMULACION', broker: 'moomoo', simbolo: 'SPY', raiz: 'SPY', lado: 'PUT', strike_c: 72300, contratos_pedidos: 2, contratos_llenos: 0,
      estado: 'CERRADA', motivo_cierre: 'NO_LLENO', creada_at: '2026-12-22T14:46:55.555Z' },
    { id: 'b', entorno: 'SIMULACION', broker: 'moomoo', simbolo: 'SPY', raiz: 'SPY', lado: 'PUT', estado: 'ERROR', motivo: 'rechazo_broker', creada_at: '2026-12-22T14:44:32.000Z' },
    { id: 'c', entorno: 'REAL', broker: 'etrade', simbolo: 'TSLA', raiz: 'TSLA', lado: 'CALL', strike_c: 45000, contratos_pedidos: 3, contratos_llenos: 3,
      precio_compra_mc: 152000, precio_venta_mc: 198000, ganancia_c: 13800, estado: 'CERRADA', motivo_cierre: 'TRAILING', creada_at: '2026-12-22T15:10:00.000Z' },
    { id: 'z', entorno: 'SIMULACION', broker: 'moomoo', simbolo: 'SPY', raiz: 'SPY', lado: 'CALL', estado: 'ERROR', motivo: 'contrato_cambio', creada_at: '2026-12-21T20:00:00.000Z' },
  ];
  const h = P.motorOpsHoyHtml(ops, '2026-12-22', true);
  assert(h.includes('Operaciones de hoy') && !h.includes('data-op="z"'), 'hoy: solo las del día NY (la de ayer no sale)');
  assert(h.indexOf('data-op="c"') < h.indexOf('data-op="a"') && h.indexOf('data-op="a"') < h.indexOf('data-op="b"'), 'hoy: la más nueva arriba');
  assert(h.includes('09:46:55') && h.includes('SPY 723 P') && h.includes('moomoo PAPEL') && h.includes('La compra no entró.') && h.includes('0 de 2 contratos'), 'NO_LLENO: hora NY, contrato, PAPEL, motivo y 0 de 2', h);
  assert(h.includes('No compró: moomoo rechazó la compra: ….'), 'ERROR: el motivo con el bróker y sin llaves sueltas', h);
  assert(h.includes('3 de 3 contratos a 1.52') && h.includes('venta 1.98') && h.includes('mtverde') && h.includes('$138.00') && h.includes('Vendida por el trailing.'), 'cerrada con ganancia: compra, venta y resultado en verde', h);
  assert(!/\{\w+\}/.test(h), 'sin {llaves} sin reemplazar');
  igual(/Cargando…/.test(P.motorOpsHoyHtml([], '2026-12-22', false)), true, 'antes de la primera lectura: «Cargando…»');
  igual(/Ninguna operación del motor hoy\./.test(P.motorOpsHoyHtml(ops, '2026-12-23', true)), true, 'día sin operaciones');
  assert(P.motorOpsHoyHtml([{ id: '<x>', raiz: '<b>', lado: 'PUT', estado: 'ERROR', motivo: '<i>', creada_at: '2026-12-22T15:00:00Z' }], '2026-12-22', true).includes('&lt;B&gt;'), 'escapa lo que viene de la base (raíz)');
  assert(!P.motorOpsHoyHtml([{ id: 'e', raiz: 'SPY', lado: 'PUT', estado: 'ERROR', motivo: '<i>', creada_at: '2026-12-22T15:00:00Z' }], '2026-12-22', true).includes('<i>'), 'escapa lo que viene de la base (motivo)');
}

// ════════════════ 5b. SALIR YA opción B (spec83, 20-dic 22:08 ET): «Vende: …» y P17 ════════════════
{
  const SPY = 'SPY   261221C00600000';
  const vista = { moomoo: { largas: [{ occ: SPY, raiz: 'SPY', lado: 'CALL', strike_c: 60000, cantidad: 3 }], cortas: [] },
    etrade: { largas: [{ occ: 'QQQ   261221C00520000', raiz: 'QQQ', lado: 'CALL', strike_c: 52000, cantidad: 2 }], cortas: [{ occ: 'X', raiz: 'IWM', lado: 'PUT', strike_c: 20050, cantidad: -1 }] } };
  const op5 = opAbierta({ contratos_llenos: 5, contratos_pedidos: 5 });
  // la vista del motor trae su propia posición (5 TSLA) además de las tuyas
  const v = { moomoo: { largas: vista.moomoo.largas.concat([{ occ: OCC, raiz: 'TSLA', lado: 'CALL', strike_c: 50000, cantidad: 5 }]), cortas: [] }, etrade: vista.etrade };
  const r = P.motorSalirVende(op5, { vista: v, vendiendo: {} });
  igual(r.texto, 'Vende: 5 TSLA 500C (motor) + 3 SPY 600C (tuyas) + 2 QQQ 520C (tuyas) · moomoo / E*TRADE', 'la línea junto a SALIR YA: lo del motor, lo tuyo y los brókeres');
  igual([r.motor, r.tuyas, r.cortas], [5, 5, ['IWM 200.5P en E*TRADE']], 'cuenta lo del motor, lo tuyo y las cortas que no se tocan');
  igual(P.motorSalirVende(op5, { vista: { moomoo: { largas: [{ occ: SPY, raiz: 'SPY', lado: 'CALL', strike_c: 60000, cantidad: 3 }] } } }).texto,
    'Vende: 5 TSLA 500C (motor) + 3 SPY 600C (tuyas) · moomoo', 'el ejemplo de Andrés: 5 TSLA del motor + 3 SPY tuyos');
  igual(P.motorSalirVende(op5, null).texto, 'Vende: 5 TSLA 500C (motor) + tus opciones de las cuentas del motor · moomoo', 'sin vista (iPhone): lo del motor y el aviso de las tuyas');
  igual(P.motorSalirVende(null, { vista: { moomoo: { largas: [{ occ: SPY, raiz: 'SPY', lado: 'CALL', strike_c: 60000, cantidad: 3 }] } } }).texto, 'Vende: 3 SPY 600C (tuyas) · moomoo', 'solo tuyas (sin operación del motor)');
  igual(P.motorSalirVende(null, { vista: {} }).texto, '', 'nada que vender: sin línea');
  igual(P.motorSalirVende(opAbierta({ contratos_llenos: 3, contratos_vendidos: 1 }), null).motor, 2, 'lo del motor = llenos − vendidos');
  // P17: tuyos del MISMO contrato que la operación
  const mismo = { vista: { moomoo: { leido_ms: 0, largas: [{ occ: OCC, raiz: 'TSLA', lado: 'CALL', strike_c: 50000, cantidad: 7 }] } } };
  igual(P.motorTuyosMismo(op5, mismo), 2, 'P17: 7 en la cuenta − 5 del motor = 2 tuyos del mismo contrato');
  igual(P.motorSalirVende(op5, mismo).texto, 'Vende: 5 TSLA 500C (motor) + 2 TSLA 500C (tuyas) · moomoo', 'mismo contrato: los tuyos aparte');
  const hp = P.motorPanelHtml(op5, null, 0, [], mismo);
  assert(hp.includes('data-mt="tuyos">Tienes 2 contratos tuyos de este mismo contrato: el motor no los gestiona con sus disparos, pero SALIR YA también los vende.'), 'P17: el aviso en el panel');
  assert(hp.includes('data-mt="vende">Vende: 5 TSLA 500C (motor) + 2 TSLA 500C (tuyas) · moomoo'), 'el panel lleva la línea junto a SALIR YA');
  igual(P.motorTuyosTxt(1), 'Tienes 1 contrato tuyo de este mismo contrato: el motor no lo gestiona con sus disparos, pero SALIR YA también lo vende.', 'P17 en singular');
  igual(P.motorPanelHtml(op5, null, 0, [], { vista: { moomoo: { leido_ms: 0, largas: [{ occ: OCC, cantidad: 5 }] } } }).includes('data-mt="tuyos"'), false, 'sin tuyos del mismo contrato: sin aviso');
  igual(P.motorPanelHtml(opAbierta({ estado: 'CERRADA' }), null, 0, [], mismo).includes('data-mt="tuyos"'), false, 'operación cerrada: sin aviso P17');
  // sin operación: la tarjeta de SALIR YA con tus opciones
  const ht = P.motorSalirTuyasHtml({ vista, vendiendo: {} });
  assert(ht.includes('MZ.motorSalirYa(false)') && ht.includes('Vende: 3 SPY 600C (tuyas) + 2 QQQ 520C (tuyas) · moomoo / E*TRADE') && ht.includes('No se tocan (cortas): IWM 200.5P en E*TRADE'), 'sin operación: SALIR YA para tus opciones, con las cortas aparte');
  igual(P.motorSalirTuyasHtml({ vista: { moomoo: { leido_ms: 5, largas: [], cortas: [] }, etrade: { leido_ms: 5, largas: [], cortas: [] } }, vendiendo: {} }, 10), '', 'el motor sabe (vistas frescas) que no tienes opciones: nada');
  // el reductor: «hola» con salir_ya y la línea «posiciones»; al terminar de vender se van las alarmas pasajeras
  const m = estadoVacio();
  P.motorAplicarLinea(m, { tipo: 'hola', arranque_id: 'A1', estado: { operacion: null, salir_ya: { vista, vendiendo: {} } } }, 100);
  igual(P.motorSalirVende(null, m.salir).tuyas, 5, '«hola» trae la vista de SALIR YA');
  P.motorAplicarLinea(m, { tipo: 'posiciones', vista, vendiendo: { moomoo: true, etrade: false } }, 200);
  P.motorAplicarLinea(m, { tipo: 'alarma', codigo: 'SALIR_SIN_BID', texto: 'SALIR YA: SPY 600C sin bid válido. La venta mantiene su último precio.', urgente: true, operacion_id: null }, 300);
  P.motorAplicarLinea(m, { tipo: 'alarma', codigo: 'POSICION_CORTA', texto: 'Posición corta IWM 200.5P: el motor no la toca.', urgente: true, operacion_id: null }, 310);
  igual(P.motorAlarmasVigentes(m).map(a => a.codigo), ['SALIR_SIN_BID', 'POSICION_CORTA'], 'alarmas de SALIR YA sin operación (operacion_id null): se ven');
  assert(P.motorAlarmasHtml(P.motorAlarmasVigentes(m)).includes('Posición corta IWM 200.5P: el motor no la toca.'), 'la corta se enseña con su texto');
  P.motorAplicarLinea(m, { tipo: 'posiciones', vista: { moomoo: { largas: [], cortas: [] } }, vendiendo: { moomoo: false, etrade: false } }, 400);
  igual(P.motorAlarmasVigentes(m).map(a => a.codigo), ['POSICION_CORTA'], 'terminó de vender: se quitan las pasajeras, la corta sigue');
  igual(['POSICION_CORTA', 'SALIR_SIN_LECTURA', 'SALIR_NO_VENDE', 'SALIR_SIN_BID', 'SALIR_ORDEN_TUYA', 'SALIR_COMPRA_TUYA'].every(k => typeof P.MOTOR_ALARMAS[k] === 'string'), true, 'los 6 códigos de SALIR YA en la app');
}

// ════════════════ 5c. SALIR YA: los hallazgos del juez de F1b (vista vieja o sin acceso, iPhone sin operación, P17 fantasma) ════════════════
{
  const T = 1766300000000, H = 3600000;
  const QQQ = { occ: 'QQQ   261221C00520000', raiz: 'QQQ', lado: 'CALL', strike_c: 52000, cantidad: 2 };
  const SPY3 = { occ: 'SPY   261221C00600000', raiz: 'SPY', lado: 'CALL', strike_c: 60000, cantidad: 3 };
  // 4. una vista de hace una hora no promete nada; un bróker sin acceso dice «VENDE TÚ allí»
  const vieja = { vista: { etrade: { leido_ms: T - H, largas: [QQQ], cortas: [] } }, vendiendo: {} };
  igual(P.motorSalirVende(null, vieja, T).texto, '', 'vista de E*TRADE de hace una hora: no promete «2 QQQ 520C (tuyas) · E*TRADE»');
  igual(P.motorSalirVende(null, { vista: { etrade: { leido_ms: T - 60000, largas: [QQQ], cortas: [] } } }, T).tuyas, 2, 'vista de hace 60 s: vale (el motor la renueva cada 30 s)');
  const sinSesion = { vista: { etrade: { leido_ms: null, largas: [], cortas: [], sin_acceso: 'el motor no tiene la sesión de E*TRADE' } }, vendiendo: {} };
  const r1 = P.motorSalirVende(null, sinSesion, T);
  igual([r1.texto, r1.vendeTu], ['', ['E*TRADE (el motor no tiene la sesión de E*TRADE)']], 'E*TRADE sin sesión del motor: no se promete, se avisa');
  const sinDesb = { vista: { moomoo: { leido_ms: T - 1000, largas: [SPY3], cortas: [], sin_acceso: 'sin el desbloqueo de trading confirmado' } }, vendiendo: {} };
  const r2 = P.motorSalirVende(null, sinDesb, T);
  igual([r2.texto, r2.tuyas, r2.vendeTu], ['', 0, ['moomoo (sin el desbloqueo de trading confirmado): 3 SPY 600C']], 'moomoo sin desbloqueo: «VENDE TÚ» con lo que tienes, no «Vende: 3 SPY 600C (tuyas) · moomoo»');
  const h2 = P.motorSalirTuyasHtml(sinDesb, T);
  assert(h2.includes('data-mt="vendetu">SALIR YA no puede vender en moomoo (sin el desbloqueo de trading confirmado): 3 SPY 600C: VENDE TÚ allí.') && !h2.includes('data-mt="vende"'), 'la tarjeta dice VENDE TÚ allí, sin la línea «Vende: …»');
  const hp = P.motorPanelHtml(opAbierta(), null, T, [], { vista: { moomoo: { leido_ms: T, largas: [], cortas: [] }, etrade: sinSesion.vista.etrade }, vendiendo: {} });
  assert(hp.includes('data-mt="vendetu">SALIR YA no puede vender en E*TRADE (el motor no tiene la sesión de E*TRADE): VENDE TÚ allí.'), 'el panel de la operación también lo dice junto a SALIR YA');
  // 5. sin operación del motor y sin vista (iPhone sin latido con vista, motor mudo): el botón sale igual
  const h0 = P.motorSalirTuyasHtml(null, T);
  assert(h0.includes('MZ.motorSalirYa(false)') && h0.includes('data-mt="sinsaber"'), 'sin vista: SALIR YA disponible («el motor las lee al pulsar»)');
  assert(P.motorSalirTuyasHtml(vieja, T).includes('MZ.motorSalirYa(false)'), 'con la vista vieja: el botón también');
  igual([P.motorSalirNadaSeguro(null, T), P.motorSalirNadaSeguro(vieja, T),
    P.motorSalirNadaSeguro({ vista: { moomoo: { leido_ms: T, largas: [] }, etrade: { leido_ms: T, largas: [] } } }, T)], [false, false, true], '«No hay nada que vender» solo si el motor lo sabe con vistas frescas de los dos brókeres');
  const m = estadoVacio(); m.sb.latido = { ts: new Date(T).toISOString(), salir_ya: { vista: { moomoo: { leido_ms: T, largas: [SPY3], cortas: [] } }, vendiendo: {} } };
  igual(P.motorSalirVende(null, P.motorSalirActual(m), T).texto, 'Vende: 3 SPY 600C (tuyas) · moomoo', 'iPhone: la vista llega en motor_latido.salir_ya');
  P.motorAplicarLinea(m, { tipo: 'posiciones', vista: { moomoo: { leido_ms: T, largas: [], cortas: [] } }, vendiendo: {} }, 100);
  igual(P.motorSalirActual(m).vista.moomoo.largas, [], 'con flujo local, manda la vista del flujo');
  // 6. P17 sin fantasmas: el motor vendió 2 de 5 y la fila trae lo que llevaba durante la lectura
  const opV = opAbierta({ estado: 'VENDIENDO', contratos_llenos: 5, contratos_vendidos: 2 });
  const fila = (n, motor) => ({ vista: { moomoo: { leido_ms: T, largas: [Object.assign({ occ: OCC, raiz: 'TSLA', lado: 'CALL', strike_c: 50000, cantidad: n }, motor === undefined ? {} : { motor })], cortas: [] } }, vendiendo: {} });
  igual(P.motorTuyosMismo(opV, fila(5, 5), T), 0, 'vista de antes de vender (5, motor 5): 0 tuyos, no 2 fantasma');
  igual(P.motorSalirVende(opV, fila(5, 5), T).texto, 'Vende: 3 TSLA 500C (motor) · moomoo', 'la línea sin «2 TSLA 500C (tuyas)» fantasma');
  igual(P.motorTuyosMismo(opV, fila(5, null), T), 0, 'lectura en medio de una venta (motor null): 0');
  igual(P.motorTuyosMismo(opV, fila(7, 5), T), 2, 'con 2 tuyos de verdad: 2');
  igual(P.motorTuyosMismo(opV, Object.assign(fila(7, 5), {}), T + H), 0, 'vista vieja: sin aviso');
  igual(P.MOTOR_ALARMAS_SALIR.includes('SALIR_COMPRA_TUYA'), true, 'SALIR_COMPRA_TUYA se quita al terminar de vender');
}

// ════════════════ 6. «MOTOR SIN LATIDO, VENDE TÚ» a los 10 s con una operación abierta ════════════════
{
  const t = 1766300000000, op = opAbierta();
  igual([P.motorSinLatido(op, t - 10000, t), P.motorSinLatido(op, t - 10001, t), P.motorSinLatido(op, null, t), P.motorSinLatido(opAbierta({ estado: 'CERRADA' }), t - 60000, t),
    P.motorSinLatido(null, null, t), P.motorSinLatido(opAbierta({ estado: 'HUERFANA' }), t - 20000, t)], [false, true, true, false, false, true], 'banner: > 10 s y operación no terminal');
  const b = (x) => P.motorBarraHtml(Object.assign({ activo: true, alcanzable: true, conFlujo: true, latidoMs: t - 11000, ahoraMs: t, op }, x));
  assert(b({}).includes('MOTOR SIN LATIDO, VENDE TÚ') && b({}).includes('11 s') && b({}).includes('moomoo'), 'barra: el banner con los segundos y el bróker');
  assert(!b({ latidoMs: t - 2000 }).includes('MOTOR SIN LATIDO'), 'con latido: sin banner');
  assert(!b({ op: null }).includes('MOTOR SIN LATIDO'), 'sin operación: sin banner (aunque no haya latido)');
  igual(b({ activo: false }), '', 'interruptor apagado: ni barra');
  const m = estadoVacio(); m.ultimoLatidoMs = t - 9000; m.sb.latido = { ts: new Date(t - 3000).toISOString() };
  igual(P.motorLatidoMs(m), t - 3000, 'el latido más reciente: el del flujo o el de motor_latido (iPhone)');
  assert(b({ alcanzable: false, conFlujo: false, deSupabase: true, latidoMs: t - 3000 }).includes('visto por Supabase'), 'iPhone: vivo visto por Supabase');
}

// ════════════════ 7. COMPRAR en gris, cada caso con su motivo (diseño §9.1) ════════════════
{
  const pcOk = { moomoo: { ok: true }, etrade: { ok: true } };
  const base = { activo: true, alcanzable: true, equipoId: 'eq', latidoOk: true, estado: { motor: { listo: true, modo_ordenes: 'SIMULACION' }, puede_comprar: pcOk }, op: null, broker: 'moomoo',
    simbolo: 'TSLA', montoC: 50000, candidato: { occ: OCC }, enVuelo: false };
  const g = (x) => P.motorComprarEstado(Object.assign({}, base, x));
  const conPc = (br, pc) => ({ estado: { motor: { listo: true, modo_ordenes: 'SIMULACION' }, puede_comprar: Object.assign({}, pcOk, { [br]: pc }) } });
  const casos = [
    [{ activo: false }, 'apagado'], [{ alcanzable: false }, 'no_responde'], [{ equipoId: null }, 'sin_equipo'], [{ latidoOk: false }, 'sin_latido'],
    [{ estado: null }, 'sin_estado'], [{ estado: { motor: { listo: true }, puede_comprar: pcOk } }, 'entorno_desconocido'],
    [{ estado: { motor: { listo: false, modo_ordenes: 'SIMULACION' }, puede_comprar: pcOk } }, 'motor_reconciliando'],
    [{ op: opAbierta() }, 'operacion_abierta'], [{ op: opAbierta({ estado: 'HUERFANA' }) }, 'huerfana_pendiente'],
    [conPc('moomoo', { ok: false, motivo: 'moomoo_sin_desbloqueo', texto: P.MOTOR_MOTIVOS.moomoo_sin_desbloqueo }), 'moomoo_sin_desbloqueo'],
    [conPc('moomoo', { ok: false, motivo: 'sin_fuente_disparo' }), 'sin_fuente_disparo'],
    [Object.assign({ broker: 'etrade' }, conPc('etrade', { ok: false, motivo: 'etrade_sin_sesion' })), 'etrade_sin_sesion'],
    [conPc('moomoo', { ok: false, motivo: 'fuera_de_horario' }), 'fuera_de_horario'],
    [{ simbolo: '' }, 'sin_simbolo'], [{ montoC: null }, 'sin_monto'], [{ enVuelo: true }, 'comprando'], [{ candidato: null }, 'preparando'],
    [{ candidato: null, prepMotivo: 'spread_alto', prepTexto: 'Todos los strikes…' }, 'spread_alto'],
  ];
  igual(casos.map(([x]) => g(x).motivo), casos.map(c => c[1]), 'cada caso gris con su motivo, en orden');
  igual(casos.every(([x]) => g(x).ok === false && g(x).texto), true, '…todos con texto para enseñar');
  igual(g({}).ok, true, 'todo listo: COMPRAR activo');
  igual(g(conPc('moomoo', { ok: false, motivo: 'moomoo_sin_desbloqueo' })).texto, P.MOTOR_MOTIVOS.moomoo_sin_desbloqueo, 'P26: el texto del desbloqueo');
  igual(g(conPc('moomoo', { ok: false, motivo: 'sin_fuente_disparo' })).texto, P.MOTOR_MOTIVOS.sin_fuente_disparo, 'P7: sin fuente de disparo');
  igual(g(Object.assign({ broker: 'etrade' }, conPc('moomoo', { ok: false, motivo: 'moomoo_sin_desbloqueo' }))).ok, true, 'el gris es del bróker del ticket (moomoo sin desbloqueo no frena E*TRADE)');
  const btn = P.motorBotonComprarHtml(g({ alcanzable: false }), { lado: 'CALL', simbolo: 'TSLA' }, 'REAL');
  assert(/disabled/.test(btn) && /mtgris/.test(btn) && btn.includes('COMPRAR solo funciona en la Mac'), 'botón gris (disabled) con el motivo debajo');
  const ok = P.motorBotonComprarHtml(g({}), { lado: 'PUT', simbolo: 'SPX' }, 'SOMBRA');
  assert(!/disabled/.test(ok) && ok.includes('COMPRAR PUT SPX · SOMBRA') && ok.includes('MZ.motorComprar()'), 'botón activo con el entorno a la vista');
}

// ════════════════ 8. bajo el botón: el contrato vivo o el motivo, y los saltados (P36) ════════════════
{
  const cand = { broker: 'moomoo', simbolo: 'TSLA', raiz: 'TSLA', lado: 'CALL', vencimiento: '2026-12-21', es_0dte: true, strike_c: 50500, occ: 'TSLA  261221C00505000',
    bid_c: 140, ask_c: 145, spread_pbs: 344, rango: { lo_c: 100, hi_c: 200 }, subyacente_c: 50312, tope_c: 160, costo_contrato_c: 16100, contratos: 3, costo_max_c: 48300,
    limitado_por_tope: false, fuente: 'opend', edad_ms: 400 };
  const sal = [{ occ: OCC, strike_c: 50000, motivo: 'spread', spread_pbs: 1200 }, { occ: 'x', strike_c: 49500, motivo: 'no_alcanza', costo_contrato_c: 25300 }];
  igual([P.motorSaltadoTxt(sal[0], 'CALL'), P.motorSaltadoTxt(sal[1], 'CALL'), P.motorSaltadoTxt(sal[0], 'PUT')],
    ['500C saltado: spread 12 %', '495C saltado: no alcanza ($253.00 por contrato)', '500P saltado: spread 12 %'], 'P36: «500C saltado: spread 12 %»');
  const h = P.motorBajoBotonHtml({ candidato: cand, saltados: sal, lado: 'CALL' });
  assert(h.includes('TSLA 505 C · 21-dic (0DTE)') && h.includes('bid 1.40 / ask 1.45') && h.includes('<b>3</b> contratos') && h.includes('$483.00') && h.includes('500C saltado: spread 12 %'),
    'contrato vivo: strike, 0DTE, bid/ask, contratos, costo máximo y los saltados');
  const n = P.motorBajoBotonHtml({ candidato: null, saltados: sal, lado: 'CALL', texto: 'Todos los strikes en rango tienen spread de más del 10 %' });
  assert(n.includes('data-mt="no"') && n.includes('spread de más del 10 %') && n.includes('500C saltado'), 'sin contrato: el motivo de «no compra» y los saltados');
}

// ════════════════ 9. el panel de la operación: niveles en centavos, % y $ sobre el bid, fuente, venta en espera, SALIR YA ════════════════
{
  const op = opAbierta();
  igual(P.motorSobreBid(op, { bid_c: 150 }), { pbs: 563, c: 1600 }, '% y $ sobre el bid con la fórmula ENTERA (2 × 1.50 − 2.84 = 0.16 → +5.63 % · $16.00)');
  igual(P.motorSobreBid(op, { bid_c: 150, pct_bid_pbs: 600, ganancia_bid_c: 1700 }), { pbs: 600, c: 1700 }, 'si el flujo los trae, manda el motor');
  const pr = { operacion_id: 'op1', bid_c: 150, ask_c: 155, valido: true, edad_ms: 300, fuente: 'opend' };
  const h = P.motorPanelHtml(op, pr, 0, []);
  assert(['SL <b>$0.71</b> (−50 %)', 'Activación y piso <b>$1.99</b> (+40 %)', 'activado', 'Máximo <b>$3.00</b>', 'Nivel <b>$2.10</b> (−30 % del máximo)', '+5.63 %', '$16.00',
    'Precio: opend', 'válido', 'SALIR YA', '1.42'].every(x => h.includes(x)), 'TRAILING (ejemplo 1.42): SL 0.71, activación/piso 1.99, máximo, nivel 2.10, % y $, fuente y SALIR YA');
  const he = P.motorPanelHtml(opAbierta({ modo: 'ESCALON' }), pr, 0, []);
  assert(he.includes('ESCALÓN') && he.includes('Piso <b>$1.99</b> (+40 %)') && he.includes('TP <b>$2.13</b> (+50 %)') && !he.includes('Máximo'), 'ESCALÓN: piso 1.99 y TP 2.13');
  const hi = P.motorPanelHtml(op, Object.assign({}, pr, { valido: false }), 0, [{ codigo: 'VENTA_EN_ESPERA', operacion_id: 'op1', texto: 'Venta en espera por el límite de moomoo (3 s).' }]);
  assert(hi.includes('NO válido') && hi.includes('Venta en espera por el límite de moomoo') && hi.includes('MZ.motorSalirYa(true)'), 'precio no válido, «venta en espera por límite» y el botón de vender sin bid');
  assert(!h.includes('MZ.motorSalirYa(true)'), 'con bid válido: sin el botón de $0.01');
  const hc = P.motorPanelHtml(opAbierta({ estado: 'CERRADA', motivo_cierre: 'TRAILING', ganancia_c: 3000, precio_venta_mc: 215000 }), null, 0, []);
  assert(hc.includes('Vendida por el trailing.') && hc.includes('$30.00') && !hc.includes('SALIR YA'), 'cerrada: motivo y resultado, sin SALIR YA');
  igual(['COMPRANDO', 'CANCELANDO_COMPRA', 'ABIERTA', 'VENDIENDO', 'HUERFANA', 'ERROR'].map(e => P.motorPanelHtml(opAbierta({ estado: e }), null, 0, []).includes('>SALIR YA<')),
    [true, true, true, true, false, false], 'SALIR YA en compra, abierta y vendiendo (no en HUÉRFANA: ahí vende Andrés)');
}

// ════════════════ 9b. v85 · el panel «wow»: qué compró, cómo vamos, qué vigila (Andrés, 24-dic) ════════════════
{
  const op = opAbierta();   // 2 TSLA 500C a 1.42 (suma 284): SL 0.71, piso 1.99, máximo 3.00, nivel 2.10 (ejemplo del diseño)
  igual(P.motorResultadoA(op, 150), { pbs: 563, c: 1600 }, 'resultado a un bid: la fórmula ENTERA del contrato (+5.63 % · $16.00)');
  igual(P.motorResultadoA(op, 71), { pbs: -5000, c: -14200 }, 'en el stop 0.71: −50 % · −$142.00');
  igual(P.motorResultadoA(Object.assign({}, op, { contratos_llenos: 0 }), 150), { pbs: null, c: null }, 'sin contratos: sin resultado');
  igual([P.motorFmtCs(575), P.motorFmtCs(-200), P.motorFmtCs(0), P.motorFmtCs(null)], ['+$5.75', '-$2.00', '$0.00', '—'], '$ con signo siempre');
  assert(P.motorDistTxt(65, 46).includes('+$0.19') && P.motorDistTxt(65, 46).includes('(+41.3 %)'), 'distancia hacia arriba: +$0.19 (+41.3 %)');
  assert(P.motorDistTxt(23, 46).includes('−$0.23') && P.motorDistTxt(23, 46).includes('(-50 %)'), 'distancia hacia abajo: −$0.23 (−50 %)');
  igual([P.motorDistTxt(46, 46), P.motorDistTxt(null, 46), P.motorDistTxt(46, 0)], ['el bid está justo ahí', '', ''], 'distancia: justo, sin nivel o sin bid');
  igual([P.motorDuracionTxt(45000), P.motorDuracionTxt(192000), P.motorDuracionTxt(3900000), P.motorDuracionTxt(-1)], ['45 s', '3 min 12 s', '1 h 05 min', ''], 'duraciones en palabras');
  const T = Date.parse('2026-12-21T16:00:00Z');
  igual(P.motorContratoPartes(op, T), { nombre: 'TSLA 500 CALL', vence: 'vence HOY 21-dic' }, 'contrato en grande y «vence HOY»');
  igual(P.motorContratoPartes(op, T + 86400000).vence, 'vence 21-dic', 'otro día: sin HOY');
  // lo que vigila, en el orden de disparo del núcleo
  const k = (o) => P.motorVigilaItems(o, 150).map(x => x.k);
  igual(k(opAbierta({ armado: false, visto_sobre_piso: false, nivel_c: null })), ['sl', 'act', 'luego'], 'TRAILING sin activar: stop, activación, después');
  igual(k(opAbierta({ armado: true, visto_sobre_piso: true })), ['armado', 'nivel', 'sube'], 'TRAILING activado (ya vio un bid por encima del piso): sin stop');
  igual(k(opAbierta({ armado: true, visto_sobre_piso: false })), ['armado', 'nivel', 'sube', 'sl'], 'TRAILING activado justo en el piso: el stop sigue');
  igual(k(opAbierta({ modo: 'ESCALON', visto_sobre_piso: false })), ['tp', 'piso', 'sl'], 'ESCALÓN: take profit, piso, stop');
  assert(P.motorVigilaItems(opAbierta({ modo: 'ESCALON', visto_sobre_piso: true }), 150).find(x => x.k === 'piso').ok, 'ESCALÓN que pasó del piso: piso asegurado');
  igual(P.motorVigilaItems(opAbierta({ contratos_llenos: 0 }), 150), [], 'sin contratos llenos: nada que vigilar');
  const vs = P.motorVigilaItems(opAbierta({ armado: false, visto_sobre_piso: false, nivel_c: null }), 150);
  assert(vs[0].txt.includes('$0.71') && vs[0].txt.includes('-50 %') && vs[0].txt.includes('-$142.00') && vs[1].txt.includes('$1.99') && vs[2].txt.includes('30 %'), 'frases con el nivel, el % y el $ (stop 0.71 · activación 1.99 · trailing 30 %)');
  const va = P.motorVigilaItems(opAbierta({ visto_sobre_piso: true }), 250).find(x => x.k === 'nivel');
  assert(va.nivel_c === 210 && va.txt.includes('Si el bid baja a $2.10, vendo con orden al bid') && va.txt.includes('serían') && va.txt.includes('sale más abajo') && !va.txt.includes('asegur') && va.dist.includes('−$0.40'), 'trailing en marcha: «si el bid baja a $2.10, vendo con orden al bid» (sin prometer «aseguras») y lo que le falta');
  const vn = P.motorVigilaItems(opAbierta({ armado: true, visto_sobre_piso: false, nivel_c: 199, max_bid_c: null }), 195);
  assert(vn.find(x => x.k === 'nivel').txt.startsWith('Todavía no vendo aquí') && vn.some(x => x.k === 'sl') && vn.find(x => x.k === 'armado').nivel_c === null, 'tocó el piso sin pasarlo: «todavía no vendo aquí», el stop sigue (disparos.py: el trailing exige visto_sobre_piso)');
  assert(P.motorAhoraTxt(opAbierta({ armado: true, visto_sobre_piso: false, nivel_c: 199 }), 195).includes('sin pasarla') && !P.motorAhoraTxt(opAbierta({ armado: true, visto_sobre_piso: false, nivel_c: 199 }), 195).includes('vendo si el bid baja'), 'la frase de ahora tampoco promete la venta del trailing sin haber pasado el piso');
  igual(P.motorMarcas(opAbierta({ armado: true, visto_sobre_piso: false, nivel_c: 199 })).map(x => x.k), ['sl', 'pagado', 'act', 'max'], 'marcas sin pasar el piso: sin «vendo aquí»');
  igual(P.motorMarcas(opAbierta({ armado: true, visto_sobre_piso: true })).map(x => x.k), ['sl', 'pagado', 'nivel', 'max'], 'marcas del trailing en marcha: «vendo aquí» y el máximo');
  // VENDIENDO y HUÉRFANA: nada que prometa una venta del motor
  igual([P.motorVigilaItems(opAbierta({ estado: 'VENDIENDO' }), 150), P.motorVigilaItems(opAbierta({ estado: 'HUERFANA' }), 150)], [[], []], 'VENDIENDO / HUÉRFANA: sin lista de disparos');
  const vh = P.motorVigilaHtml(opAbierta({ estado: 'HUERFANA' }), 150);
  assert(vh.includes('El motor NO vende esta operación: VENDE TÚ') && !vh.includes('Stop de pérdida'), 'HUÉRFANA: «el motor NO vende: VENDE TÚ», sin niveles');
  igual(P.motorMarcas(opAbierta({ estado: 'VENDIENDO' })).map(x => x.k), ['pagado'], 'VENDIENDO: solo la marca de lo pagado');
  // la historia del bid
  const m = {};
  P.motorHistPon(m, { operacion_id: 'op1', valido: true, bid_c: 150 }, 1000);
  P.motorHistPon(m, { operacion_id: 'op1', valido: true, bid_c: 151 }, 1500);
  P.motorHistPon(m, { operacion_id: 'op1', valido: false, bid_c: 10 }, 2600);
  P.motorHistPon(m, { operacion_id: 'op1', valido: true, bid_c: 0 }, 2700);
  P.motorHistPon(m, { operacion_id: 'op1', valido: true, bid_c: 149 }, 2800);
  igual(m.hist, { id: 'op1', pts: [[1000, 151], [2800, 149]], bajo: 149, alto: 151 }, 'historia: un punto por segundo, sin precios NO válidos ni bid 0; lo mejor y lo peor');
  P.motorHistPon(m, { operacion_id: 'op2', valido: true, bid_c: 90 }, 3000);
  igual(m.hist, { id: 'op2', pts: [[3000, 90]], bajo: 90, alto: 90 }, 'otra operación: la historia empieza de cero');
  igual(P.motorHistDe(m, { id: 'op1' }), null, 'la historia de otra operación no se usa');
  const ma = P.motorAplicarLinea({ op: op, eventos: [], alarmas: [] }, { tipo: 'precio', operacion_id: 'op1', bid_c: 150, ask_c: 155, valido: true }, 5000);
  igual(ma.hist && ma.hist.pts, [[5000, 150]], 'el reductor guarda el precio del flujo en la historia');
  // la cabecera grande
  const pr = { operacion_id: 'op1', bid_c: 150, ask_c: 155, valido: true, edad_ms: 300, fuente: 'moomoo_push' };
  const h = P.motorHeroHtml(op, pr, T, { bajo: 140, alto: 160 });
  assert(['COMPRADO · 2 contratos · VIGILANDO', 'TSLA 500 CALL', 'vence HOY', '+5.63 %', '+$16.00', 'recibes', '$300.00', '$284.00', 'mtsube', 'lo mejor', '+111.26 %', 'lo peor', '-1.41 %'].every(x => h.includes(x)),
    'cabecera: compró 2, % y $ sobre el bid, lo que recibe vendiendo ya, lo mejor (máximo 3.00) y lo peor (1.40)');
  assert(P.motorHeroHtml(op, Object.assign({}, pr, { bid_c: 100 }), T, null).includes('mtbaja'), 'perdiendo: en rojo');
  const hnv = P.motorHeroHtml(op, Object.assign({}, pr, { valido: false }), T, null);
  assert(hnv.includes('Precio NO válido') && hnv.includes('mtplano') && !hnv.includes('+5.63 %'), 'precio NO válido: lo dice, sin color y sin un % que parezca en vivo');
  const h0 = P.motorHeroHtml(op, Object.assign({}, pr, { bid_c: 0 }), T, null);
  assert(!h0.includes('-100 %') && h0.includes('—'), 'bid 0: nada de −100 %');
  const hv = P.motorHeroHtml(op, Object.assign({}, pr, { viejo: true, mudo_ms: 25000 }), T, null);
  assert(hv.includes('Precio PARADO') && hv.includes('25 s') && !hv.includes('+5.63 %') && hv.includes('mtplano'), 'flujo mudo: «precio PARADO desde hace 25 s», sin el % congelado');
  const hpar = P.motorHeroHtml(opAbierta({ estado: 'VENDIENDO', contratos_llenos: 10, contratos_vendidos: 6, suma_compra_c: 1420, suma_venta_c: 900 }), pr, T, null);
  assert(hpar.includes('lo cobrado + lo que queda') && hpar.includes('+5.63 %') && hpar.includes('+$80.00'), 'venta parcial: el VAMOS grande = $900 cobrado + 4 × 1.50 − $1,420 = +$80.00 (+5.63 %)');
  assert(hpar.includes('Ya vendiste 6 por $900.00') && hpar.includes('los 4 que quedan') && hpar.includes('$600.00') && !hpar.includes('$1,500.00'), 'venta parcial: lo ya cobrado y lo que recibe por los que quedan (no por todos)');
  const hh0 = P.motorHeroHtml(opAbierta({ estado: 'HUERFANA', contratos_llenos: 0, huerfana_motivo: 'opend_caido' }), pr, T, null);
  assert(hh0.includes('No entró ningún contrato') && hh0.includes('cancela la orden de compra') && hh0.includes('OpenD no responde.') && !hh0.includes('invertidos'), 'HUÉRFANA sin contratos: revisa y cancela la orden en el bróker');
  // el precio que se pinta: solo el de ESTA operación, y marcado si el flujo está mudo
  const mf = { op: op, precio: pr, flujo: {}, ultimoLatidoMs: T - 1000, precioMs: T - 2000 };
  igual(P.motorPrecioDe(mf, op, T), pr, 'precio de esta operación con el flujo vivo: tal cual');
  igual(P.motorPrecioDe(mf, opAbierta({ id: 'otra' }), T), null, 'precio de OTRA operación: no se usa');
  assert(P.motorPrecioDe(Object.assign({}, mf, { flujo: null }), op, T).viejo === true && P.motorPrecioDe(Object.assign({}, mf, { ultimoLatidoMs: T - 11000 }), op, T).viejo === true, 'sin flujo o 11 s sin nada del motor: precio viejo');
  const pv = P.motorPrecioDe(Object.assign({}, mf, { precioMs: T - 60000 }), op, T);
  assert(pv.viejo === true && pv.mudo_ms === 60000, 'el latido sigue pero hace 60 s que no llega un PRECIO: viejo (60 s)');
  const mr = P.motorAplicarLinea({ op: op, eventos: [], alarmas: [] }, { tipo: 'precio', operacion_id: 'op1', bid_c: 0, ask_c: 0, valido: false }, 7000);
  igual(mr.precioMs, 7000, 'toda línea de precio de la operación (también la NO válida) cuenta para la frescura');
  // venta a medias: lo cobrado + lo que queda al bid (el % del flujo valora todos al bid)
  const opp = opAbierta({ estado: 'VENDIENDO', contratos_llenos: 4, contratos_vendidos: 2, suma_compra_c: 400, suma_venta_c: 300 });
  igual(P.motorVamos(opp, { bid_c: 120, pct_bid_pbs: 2000, ganancia_bid_c: 8000 }), { pbs: 3500, c: 14000 }, 'venta a medias: 3.00 cobrado + 2 × 1.20 − 4.00 = +1.40 → +35 % · $140 (no el +20 % del flujo)');
  igual(P.motorVamos(Object.assign({}, opp, { contratos_vendidos: 4, suma_venta_c: 560 }), null), { pbs: 4000, c: 16000 }, 'todo vendido: el resultado hecho, sin bid');
  igual(P.motorVamos(op, { bid_c: 150, pct_bid_pbs: 600, ganancia_bid_c: 1700 }), { pbs: 600, c: 1700 }, 'sin venta: manda lo del motor');
  igual(P.motorMarcas(opAbierta({ contratos_llenos: 5, suma_compra_c: 712, precio_compra_mc: 142400 })).find(x => x.k === 'pagado').lab, '1.4240', 'la marca «pagado» lleva el precio EXACTO (1.4240, como «Pagado»), no 1.42');
  assert(P.motorHeroHtml(op, null, T, null).includes('Esperando el precio en vivo'), 'sin precio (iPhone): lo dice');
  assert(P.motorHeroHtml(opAbierta({ estado: 'COMPRANDO', contratos_llenos: 0, entorno: 'SIMULACION', creada_at: new Date(T - 8000).toISOString() }), null, T, null).includes('8–25 s') && P.motorHeroHtml(opAbierta({ estado: 'COMPRANDO', contratos_llenos: 0, creada_at: new Date(T - 8000).toISOString() }), null, T, null).includes('hace 8 s'),
    'comprando: cuántos entraron, hace cuánto y (en papel) que moomoo tarda 8–25 s');
  const hc = P.motorHeroHtml(opAbierta({ estado: 'CERRADA', motivo_cierre: 'TRAILING', ganancia_c: 3000, contratos_vendidos: 2, precio_venta_mc: 157000 }), null, T, null);
  igual(P.motorResultadoCerradaPbs(opAbierta({ estado: 'CERRADA', ganancia_c: -1, contratos_vendidos: 2 })), -1, 'cerrada: floor como el motor (−$0.01 → −0.01 %)');
  assert(hc.includes('+10.56 %') && hc.includes('+$30.00') && hc.includes('Vendida por el trailing.') && hc.includes('mtsube'), 'cerrada: +$30.00 sobre $284 = +10.56 % y el motivo');
  assert(!P.motorHeroHtml(opAbierta({ cuenta: '<img src=x onerror=1>' }), pr, T, null).includes('<img'), 'la cabecera escapa lo que viene del motor');
  // el panel entero
  const hist = { id: 'op1', pts: [[T - 4000, 145], [T - 2000, 148], [T, 150]], bajo: 145, alto: 150 };
  const hp = P.motorPanelHtml(opAbierta({ visto_sobre_piso: true }), pr, T, [], null, null, hist);
  assert(['data-mt="hero"', 'data-mt="pista"', 'data-mt="vigila"', 'data-mt="grafico"', '<svg', 'QUÉ ESTOY VIGILANDO', 'vendo aquí', '>SALIR YA<'].every(x => hp.includes(x)), 'panel abierto: cabecera, pista, qué vigila, gráfica y SALIR YA');
  assert(P.motorPanelHtml(op, pr, T, [], null, null, null).includes('La gráfica del bid empieza'), 'sin historia: la gráfica lo dice');
  const pp = P.motorPanelPartes(op, pr, T, [], null, null, hist);
  assert(pp.s.includes('>SALIR YA<') && !pp.a.includes('SALIR YA') && !pp.b.includes('>SALIR YA<') && P.motorPanelMarco(op, pp).includes('id="mtSalir"'), 'SALIR YA en su propio contenedor (#mtSalir): el % no vuelve a crear el botón');
  // la historia diezma al pasar del tope y conserva el primer punto (la gráfica sigue empezando en la compra)
  const mh = {};
  for (let i = 0; i <= P.MOTOR_HIST_MAX; i++) P.motorHistPon(mh, { operacion_id: 'op1', valido: true, bid_c: 100 + (i % 7) }, 1000 + i * 1000);
  assert(mh.hist.pts.length < P.MOTOR_HIST_MAX && mh.hist.pts[0][0] === 1000 && mh.hist.pts[mh.hist.pts.length - 1][0] === 1000 + P.MOTOR_HIST_MAX * 1000, 'historia llena: se diezma, el primero y el último se quedan');
  const hcp = P.motorPanelHtml(opAbierta({ estado: 'CERRADA', motivo_cierre: 'SL', ganancia_c: -14200 }), null, T, [], null, null, hist);
  assert(!hcp.includes('data-mt="pista"') && !hcp.includes('data-mt="vigila"') && !hcp.includes('data-mt="grafico"') && hcp.includes('data-mt="hero"'), 'cerrada: solo la cabecera con el resultado (sin pista ni vigilancia)');
  // la barra de todas las pestañas
  const bo = P.motorBarraOpHtml(opAbierta({ visto_sobre_piso: true }), pr);
  assert(bo.includes('TSLA 500 CALL') && bo.includes('+5.63 %') && bo.includes('trailing en marcha · vendo a $2.10') && bo.includes('href="#/motor"'), 'barra: contrato, %, lo que vigila y el enlace al Motor');
  assert(P.motorBarraOpHtml(opAbierta({ visto_sobre_piso: false }), pr).includes('tocó la activación $1.99 · stop $0.71'), 'barra: tocó el piso sin pasarlo, el stop sigue');
  const b0 = P.motorBarraOpHtml(op, Object.assign({}, pr, { bid_c: 0, valido: false }));
  assert(!b0.includes('-100 %') && b0.includes('precio no válido') && b0.includes('mtplano'), 'barra con bid 0 / no válido: sin −100 % y lo dice');
  assert(P.motorBarraOpHtml(op, Object.assign({}, pr, { viejo: true })).includes('precio parado'), 'barra con el flujo mudo: «precio parado»');
  assert(P.motorBarraOpHtml(opAbierta({ armado: false, nivel_c: null }), pr).includes('stop $0.71 · activación $1.99'), 'barra sin activar: stop y activación');
  igual([P.motorBarraOpHtml(null, pr), P.motorBarraOpHtml(opAbierta({ estado: 'CERRADA' }), pr)], ['', ''], 'sin operación viva: sin línea');
  assert(P.motorBarraHtml({ activo: true, alcanzable: true, conFlujo: true, latidoMs: 1000, ahoraMs: 1500, op, precio: pr }).includes('data-mt="barraop"'), 'la barra del motor lleva la línea de la operación');
  // los avisos
  const prev = (o) => P.motorAvisoPrev(o);
  igual(P.motorAvisoCambio(null, op), null, 'la primera vez que se ve una operación: sin aviso');
  igual(P.motorAvisoCambio(prev(opAbierta({ id: 'otra' })), op), null, 'otra operación: sin aviso');
  igual(P.motorAvisoCambio(prev(op), op), null, 'sin cambio: sin aviso');
  assert((P.motorAvisoCambio(prev(opAbierta({ estado: 'COMPRANDO', contratos_llenos: 0 })), opAbierta({ armado: false })) || '').includes('COMPRADO: 2 TSLA 500 CALL a 1.42 ($284.00). Vigilo: stop $0.71 · activación $1.99'), 'compró: qué, a cuánto y qué vigila');
  assert((P.motorAvisoCambio(prev(opAbierta({ armado: false })), opAbierta({ visto_sobre_piso: true })) || '').includes('Trailing ACTIVADO en TSLA 500 CALL: vendo si el bid baja a $2.10'), 'se activó el trailing (pasó del piso)');
  const at = P.motorAvisoCambio(prev(opAbierta({ armado: false })), opAbierta({ armado: true, visto_sobre_piso: false, nivel_c: 199 })) || '';
  assert(at.includes('tocó la activación $1.99') && at.includes('El stop sigue en $0.71') && !at.includes('vendo si el bid baja'), 'tocó el piso sin pasarlo: aviso sin prometer la venta');
  assert((P.motorAvisoCambio(prev(opAbierta({ armado: true, visto_sobre_piso: false, nivel_c: 199 })), opAbierta({ armado: true, visto_sobre_piso: true, nivel_c: 199 })) || '').includes('Trailing ACTIVADO'), 'y cuando por fin lo pasa: ahora sí, «Trailing ACTIVADO»');
  assert((P.motorAvisoCambio(prev(op), opAbierta({ estado: 'CERRADA', motivo_cierre: 'TRAILING', ganancia_c: 3000 })) || '').includes('Vendida por el trailing. Resultado +$30.00'), 'cerró: motivo y resultado');
  assert((P.motorAvisoCambio(prev(opAbierta({ estado: 'ELIGIENDO' })), opAbierta({ estado: 'ERROR', motivo: 'spread_alto', contratos_llenos: 0 })) || '').startsWith('✖ No compró'), 'no compró: lo dice');
  assert((P.motorAvisoCambio(prev(opAbierta({ estado: 'COMPRANDO', contratos_llenos: 0 })), opAbierta({ estado: 'VENDIENDO' })) || '').includes('COMPRADO: 2 TSLA 500 CALL a 1.42 y ya está vendiendo'), 'compró y ya vende en el mismo paso: un aviso con las dos cosas');
  assert((P.motorAvisoCambio(prev(opAbierta({ modo: 'ESCALON', visto_sobre_piso: false })), opAbierta({ modo: 'ESCALON', visto_sobre_piso: true })) || '').includes('pasó del piso $1.99'), 'ESCALÓN: pasó del piso');
}

// ════════════════ 10. ajustes en la pantalla: «Aplicar» y «esto vende ya» ════════════════
{
  const a = P.motorAjustesHtml(P.MOTOR_AJUSTES_FABRICA, opAbierta(), null, '');
  assert(a.includes('>Aplicar<') && a.includes('de la operación abierta') && !a.includes('ESTO VENDE YA'), 'con operación ABIERTA: «Aplicar»');
  const s = P.motorAjustesHtml(P.MOTOR_AJUSTES_FABRICA, null, null, '');
  assert(s.includes('Guardar para la próxima compra'), 'sin operación: se guardan para la próxima');
  const v = P.motorAjustesHtml(P.MOTOR_AJUSTES_FABRICA, opAbierta(), { disparo: { tipo: 'SL', nivel_c: 100, bid_c: 90 } }, '');
  assert(v.includes('ESTO VENDE YA: SL con nivel $1.00 y el bid en $0.90') && v.includes('MZ.motorAplicar(true)'), '409 aplicar_dispararia: «esto vende ya» y el segundo toque');
}

// ════════════════ 11. comandos: comando_id único, reintento con el MISMO id, aplicar en dos toques, reserva ════════════════
{
  const IMP = ['motorComando', 'motorAplicar', 'motorSalirYa', 'motorRetoma', 'motorYaVendi', 'motorHuerfana', 'motorReserva', 'motorAjustesActuales', 'motorComprar',
    'motorEstadoComprar', 'motorTicketActual', 'motorTicketAlModo', 'motorEnviarSesionEtrade', 'motorBorrarSesionEtrade', 'motorDesbloqueo', 'motorEtradeAuto'];
  const montar = (op) => {
    op = op || {};
    const m = op.m || estadoVacio();
    const llamadas = [], toasts = [], ins = [];
    const fetchM = op.fetch || (async () => ({ status: 200, data: { ok: true } }));
    const deps = { esc, window: { MESA2: { MOTOR_ACTIVO: op.activo !== false, MOTOR_DUENO_UID: 'u1' } }, _motor: m, toast: (t) => toasts.push(t), motorPintarVista() {}, motorRepintar() {},
      motorGuardarAjustesSb() {}, localStorage: op.ls || localStorageFalso(), confirm: op.confirm || (() => true), prompt: op.prompt || (() => null),
      sesionActiva: { access_token: 'JWT' }, planUid: () => 'u1', sha256Hex: async (t) => nodeCrypto.createHash('sha256').update(t).digest('hex'),
      etCreds: op.etCreds || (() => ({ token: 'TOK', token_secret: 'SEC' })), etDiaVencido: () => false, plataformaDiaActual: op.dia || (() => ({ plataforma: 'moomoo' })),
      TICKERS: ['TSLA'], RANGOS_TABLA: { TSLA: [1, 2], SPX: [4, 6] }, motorSalud: async () => { m.alcanzable = true; return true; },
      sb: op.sb || { auth: { refreshSession: async () => ({ data: { session: { access_token: 'JWT2' } } }) }, from: () => ({ insert: async (f) => { ins.push(f); return { error: null }; } }) },
      motorFetch: async (metodo, ruta, cuerpo, nivel, tope) => { llamadas.push({ metodo, ruta, cuerpo: cuerpo && JSON.parse(JSON.stringify(cuerpo)), nivel, tope }); return fetchM(metodo, ruta, cuerpo, llamadas.length); } };
    if (op.setTimeout) deps.setTimeout = op.setTimeout;
    if (op.Date) deps.Date = op.Date;
    const X = construir(IMP.concat(PURAS.filter(n => !IMP.includes(n))), deps, { consts: CONSTS });
    return { X, m, llamadas, toasts, ins };
  };
  (async () => {
    // aplicar: 1er toque → 409 aplicar_dispararia → «esto vende ya»; 2º toque → confirmo_venta y comando_id NUEVO
    {
      const m = estadoVacio(); m.op = opAbierta(); m.alcanzable = true; m.equipo = { id: 'eq', par: {} };
      const A = montar({ m, fetch: async (_me, _ru, c) => c.confirmo_venta ? { status: 200, data: { ok: true, operacion: opAbierta({ version: 5, estado: 'VENDIENDO' }) } }
        : { status: 409, data: { ok: false, error: 'aplicar_dispararia', disparo: { tipo: 'SL', nivel_c: 100, bid_c: 90 } } } });
      m.ajEdit = Object.assign({}, P.MOTOR_AJUSTES_FABRICA, { sl_pct: 30 });
      await A.X.motorAplicar(false);
      igual([A.llamadas.length, A.llamadas[0].ruta, A.llamadas[0].cuerpo.version, A.llamadas[0].cuerpo.confirmo_venta, A.llamadas[0].cuerpo.ajustes.sl_pct, !!m.aplicarPend],
        [1, '/motor/aplicar', 3, false, 30, true], 'Aplicar: la versión de la operación, los ajustes y confirmo_venta=false; 409 → «esto vende ya»');
      await A.X.motorAplicar(true);
      igual([A.llamadas.length, A.llamadas[1].cuerpo.confirmo_venta, A.llamadas[1].cuerpo.comando_id !== A.llamadas[0].cuerpo.comando_id, m.aplicarPend, m.op.estado],
        [2, true, true, null, 'VENDIENDO'], '2º toque: confirmo_venta=true con un comando_id NUEVO; aplicado');
      assert(/^[0-9a-f-]{36}$/.test(A.llamadas[0].cuerpo.comando_id), 'comando_id = UUID');
    }
    // aplicar sin operación: se guardan, sin llamar al motor
    {
      const ls = localStorageFalso(); const A = montar({ ls }); A.m.ajEdit = Object.assign({}, P.MOTOR_AJUSTES_FABRICA, { trail_pct: 25 });
      await A.X.motorAplicar(false);
      igual([A.llamadas.length, JSON.parse(ls.almacen.mz_motor_ajustes).trail_pct], [0, 25], 'sin operación: ajustes guardados para la próxima compra (sin llamar al motor)');
      A.m.ajEdit = Object.assign({}, P.MOTOR_AJUSTES_FABRICA, { act_pct: 20 });
      await A.X.motorAplicar(false);
      assert(/Activación y piso/.test(A.m.ajErr) && A.llamadas.length === 0, 'ajuste fuera de rango: error y nada sale');
    }
    // comprar: 5xx → GET estado; si no consta, reintenta con el MISMO comando_id; contrato_mostrado
    {
      const m = estadoVacio(); m.alcanzable = true; m.equipo = { id: 'eq', par: {} }; m.flujo = {}; m.ultimoLatidoMs = Date.now();
      m.estado = { motor: { listo: true, modo_ordenes: 'SOMBRA' }, puede_comprar: { moomoo: { ok: true }, etrade: { ok: true } } };
      m.ticket = { simbolo: 'TSLA', lado: 'CALL', montoTxt: '500', broker: 'moomoo' };
      m.candidato = { occ: OCC, ask_c: 145, bid_c: 140, contratos: 3, tope_c: 160, simbolo: 'TSLA', raiz: 'TSLA', lado: 'CALL', strike_c: 50000 }; m.preparadoId = 'P9';
      const ls = localStorageFalso();
      const A = montar({ m, ls, fetch: async (me, ru, c, n) => {
        if (ru === '/motor/comprar' && n === 1) return { status: 500, data: { error: 'error_interno' } };
        if (ru === '/motor/estado') return { status: 200, data: { ok: true, ultimo_comando: { comando_id: 'otro', ok: true } } };
        return { status: 200, data: { ok: true, operacion: opAbierta({ estado: 'COMPRANDO', version: 1 }) } };
      } });
      await A.X.motorComprar();
      const c = A.llamadas.filter(l => l.ruta === '/motor/comprar');
      igual([c.length, c[0].cuerpo.comando_id === c[1].cuerpo.comando_id, A.llamadas[1].ruta, c[0].tope], [2, true, '/motor/estado', null],
        'compra con resultado desconocido (500): GET estado y reintento con el MISMO comando_id; la compra va sin tope de tiempo');
      igual(c[0].cuerpo.contrato_mostrado, { preparado_id: 'P9', occ: OCC, ask_c: 145, bid_c: 140, contratos: 3, tope_c: 160 }, 'contrato_mostrado = lo que vio Andrés (P8)');
      igual([c[0].cuerpo.entorno, c[0].cuerpo.monto_c, c[0].cuerpo.broker, c[0].cuerpo.ajustes.modo], ['SOMBRA', 50000, 'moomoo', 'TRAILING'], 'entorno del motor, monto en centavos, bróker y ajustes');
      igual([m.op.estado, ls.almacen.mz_motor_monto], ['COMPRANDO', '500'], 'operación en COMPRANDO y el monto recordado');
      // segunda: el estado dice que SÍ lo atendió → no se repite
      const m2 = Object.assign(estadoVacio(), { alcanzable: true, equipo: { id: 'eq', par: {} }, flujo: {}, ultimoLatidoMs: Date.now(), estado: m.estado, ticket: m.ticket, candidato: m.candidato, preparadoId: 'P9' });
      let cid = null;
      const B = montar({ m: m2, fetch: async (me, ru, cu, n) => {
        if (ru === '/motor/comprar') { cid = cu.comando_id; return { status: 502, data: {} }; }
        return { status: 200, data: { ok: true, ultimo_comando: { comando_id: cid, ok: true }, operacion: opAbierta({ estado: 'COMPRANDO' }) } };
      } });
      await B.X.motorComprar();
      igual(B.llamadas.filter(l => l.ruta === '/motor/comprar').length, 1, '…si GET estado dice que ya lo atendió, NO se vuelve a mandar');
      // J-C4: 500 en COMPRAR y el estado dice que lo atendió con 500 y SU operación sigue en COMPRANDO → «pendiente», nunca «No compró»
      for (const [nombre, ult, opE] of [
        ['status 500', { ok: false, status: 500, operacion_id: 'op1' }, opAbierta({ estado: 'COMPRANDO' })],
        ['sin status (en curso)', { ok: false, status: null, operacion_id: null }, null],
        ['status 200 sin ok pero su operación viva', { ok: false, status: 200, operacion_id: 'op1' }, opAbierta({ estado: 'CANCELANDO_COMPRA' })]]) {
        const m4 = Object.assign(estadoVacio(), { alcanzable: true, equipo: { id: 'eq', par: {} }, flujo: {}, ultimoLatidoMs: Date.now(), estado: m.estado, ticket: m.ticket, candidato: m.candidato, preparadoId: 'P9' });
        let cid4 = null;
        const D = montar({ m: m4, fetch: async (me, ru, cu) => {
          if (ru === '/motor/comprar') { cid4 = cu.comando_id; return { status: 500, data: { ok: false, error: 'error_interno', operacion_id: 'op1' } }; }
          return { status: 200, data: { ok: true, motor: {}, ultimo_comando: Object.assign({ comando_id: cid4, ruta: '/motor/comprar' }, ult), operacion: opE } };
        } });
        await D.X.motorComprar();
        igual([D.llamadas.filter(l => l.ruta === '/motor/comprar').length, /Resultado pendiente/.test(D.toasts[0] || ''), /No compró/.test(D.toasts.join(' ')), !!m4.candidato],
          [1, true, false, true], 'J-C4 ' + nombre + ': «Resultado pendiente: mira el panel», no «No compró», ni se reintenta ni se borra el candidato');
      }
      // …y si el reintento con el mismo comando_id vuelve a dar 5xx: también pendiente
      {
        const m5 = Object.assign(estadoVacio(), { alcanzable: true, equipo: { id: 'eq', par: {} }, flujo: {}, ultimoLatidoMs: Date.now(), estado: m.estado, ticket: m.ticket, candidato: m.candidato, preparadoId: 'P9' });
        const E = montar({ m: m5, fetch: async (me, ru) => ru === '/motor/comprar' ? { status: 503, data: { ok: false, error: 'error_interno' } }
          : { status: 200, data: { ok: true, ultimo_comando: { comando_id: 'otro', ok: true, status: 200 } } } });
        await E.X.motorComprar();
        igual([E.llamadas.filter(l => l.ruta === '/motor/comprar').length, /Resultado pendiente/.test(E.toasts[0] || '')], [2, true], 'J-C4: dos 5xx seguidos → pendiente');
      }
      // un NO de verdad (el motor contestó 200 sin ok y no hay operación viva) sigue diciendo que no compró
      {
        const m6 = Object.assign(estadoVacio(), { alcanzable: true, equipo: { id: 'eq', par: {} }, flujo: {}, ultimoLatidoMs: Date.now(), estado: m.estado, ticket: m.ticket, candidato: m.candidato, preparadoId: 'P9' });
        let cid6 = null;
        const F = montar({ m: m6, fetch: async (me, ru, cu) => {
          if (ru === '/motor/comprar') { cid6 = cu.comando_id; return { status: 0, data: { ok: false }, red: true }; }
          return { status: 200, data: { ok: true, ultimo_comando: { comando_id: cid6, ok: false, status: 200, operacion_id: null }, operacion: null } };
        } });
        await F.X.motorComprar();
        igual([/Resultado pendiente/.test(F.toasts[0] || ''), /No compró/.test(F.toasts[0] || '')], [false, true], 'J-C4: 200 sin ok y sin operación viva → «No compró.»');
      }
      // gris: no sale nada
      const m3 = Object.assign(estadoVacio(), { alcanzable: false });
      const G = montar({ m: m3 });
      await G.X.motorComprar();
      igual([G.llamadas.length, /COMPRAR solo funciona en la Mac/.test(G.toasts[0])], [0, true], 'COMPRAR en gris: no sale ninguna petición');
    }
    // 401 token_caducado → refresca la sesión y repite con el MISMO comando_id
    {
      const A = montar({ fetch: async (me, ru, c, n) => n === 1 ? { status: 401, data: { error: 'token_caducado' } } : { status: 200, data: { ok: true } } });
      await A.X.motorComando('/motor/etrade/borrar', {});
      igual([A.llamadas.length, A.llamadas[0].cuerpo.comando_id === A.llamadas[1].cuerpo.comando_id], [2, true], 'token caducado: refresca y repite con el mismo comando_id');
    }
    // SALIR YA sin motor local → canal de reserva (fila firmada en motor_comandos) y su resultado
    {
      const par = await wc.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
      const m = estadoVacio(); m.sb.op = opAbierta(); m.equipo = { id: 'eq-9', par };
      const ins = []; let sondeos = 0;
      const sb = { from: (t) => ({ insert: async (f) => { ins.push([t, f]); return { error: null }; },
        select: () => ({ eq: () => ({ maybeSingle: async () => { sondeos++; return { data: sondeos >= 2 ? { atendido_at: 'x', resultado: { status: 200, ok: true, operacion: opAbierta({ estado: 'VENDIENDO' }) } } : null }; } }) }) }) };
      const A = montar({ m, sb, setTimeout: (f) => f(), fetch: async () => ({ status: 0, data: { ok: false }, red: true }) });
      const r = await A.X.motorSalirYa(false);
      igual([ins.length, ins[0][0], ins[0][1].tipo, ins[0][1].operacion_id, ins[0][1].version, ins[0][1].equipo_id, typeof ins[0][1].firmado_ms], [1, 'motor_comandos', 'SALIR_YA', 'op1', null, 'eq-9', 'number'],
        'reserva: una fila en motor_comandos con tipo, operación, sin versión (SALIR YA), equipo y hora firmada');
      const f = ins[0][1], sha = nodeCrypto.createHash('sha256').update(f.cuerpo).digest('hex');
      const texto = `MESA2-MOTOR-V1\nRESERVA\n/motor/salir_ya\n${f.firmado_ms}\n${JSON.parse(f.cuerpo).comando_id}\n${sha}`;
      assert(await wc.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, par.publicKey, Buffer.from(f.firma.replace(/-/g, '+').replace(/_/g, '/'), 'base64'), new TextEncoder().encode(texto)),
        'reserva firmada con el método RESERVA y la ruta equivalente');
      igual([r.reserva, m.op && m.op.estado], [true, 'VENDIENDO'], 'el resultado del motor llega por la reserva');
      // sin respuesta en 10 s → «el motor no atendió: VENDE TÚ»
      let reloj = 0; const FakeDate = { now: () => (reloj += 3000) };
      const sb2 = { from: () => ({ insert: async () => ({ error: null }), select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }) };
      const B = montar({ m: Object.assign(estadoVacio(), { sb: { op: opAbierta() }, equipo: { id: 'eq-9', par } }), sb: sb2, setTimeout: (f) => f(), Date: FakeDate, fetch: async () => ({ status: 0, data: {}, red: true }) });
      await B.X.motorSalirYa(false);
      assert(/VENDE TÚ/.test(B.toasts.join(' ')), 'reserva sin respuesta: «VENDE TÚ en la app del bróker»');
    }
    // SALIR YA opción B: sin operación del motor pero con opciones largas tuyas → operacion_id null; sin nada → no llama
    {
      const m = estadoVacio(); m.alcanzable = true; m.equipo = { id: 'eq', par: {} };
      m.salir = { vista: { moomoo: { largas: [{ occ: 'SPY   261221C00600000', raiz: 'SPY', lado: 'CALL', strike_c: 60000, cantidad: 3 }], cortas: [] } }, vendiendo: {} };
      const A = montar({ m, fetch: async () => ({ status: 200, data: { ok: true, operacion: null, manuales: { moomoo: 'VENDIENDO' } } }) });
      await A.X.motorSalirYa(false);
      igual([A.llamadas.length, A.llamadas[0].ruta, A.llamadas[0].cuerpo.operacion_id, A.toasts[0]], [1, '/motor/salir_ya', null, 'SALIR YA: vendiendo.'], 'SALIR YA solo con tus opciones: operacion_id null');
      const vacia = () => ({ leido_ms: Date.now(), largas: [], cortas: [] });
      const B = montar({ m: Object.assign(estadoVacio(), { alcanzable: true, equipo: { id: 'eq', par: {} }, salir: { vista: { moomoo: vacia(), etrade: vacia() }, vendiendo: {} } }) });
      await B.X.motorSalirYa(false);
      igual([B.llamadas.length, B.toasts[0]], [0, 'No hay nada que vender.'], 'sin operación y el motor SABE que no tienes opciones: no llama al motor');
      // juez F1b (5): sin vista (iPhone, motor mudo) no se sabe: SALIR YA sale igual con operacion_id null
      const D = montar({ m: Object.assign(estadoVacio(), { alcanzable: true, equipo: { id: 'eq', par: {} } }), fetch: async () => ({ status: 200, data: { ok: true, operacion: null, manuales: { moomoo: 'VENDIENDO' } } }) });
      await D.X.motorSalirYa(false);
      igual([D.llamadas.length, D.llamadas[0] && D.llamadas[0].cuerpo.operacion_id], [1, null], 'sin vista: SALIR YA va al motor (operacion_id null), no «No hay nada que vender»');
      const mo = estadoVacio(); mo.op = opAbierta(); mo.alcanzable = true; mo.equipo = { id: 'eq', par: {} };
      const C = montar({ m: mo, fetch: async () => ({ status: 200, data: { ok: true, operacion: opAbierta({ estado: 'VENDIENDO' }) } }) });
      await C.X.motorSalirYa(false);
      igual(C.llamadas[0].cuerpo.operacion_id, 'op1', 'con operación del motor: su id');
    }
    // HUÉRFANA: retoma y ya vendí con la versión
    {
      const m = estadoVacio(); m.op = opAbierta({ estado: 'HUERFANA', huerfana_motivo: 'opend_reiniciado', version: 7 });
      const A = montar({ m, fetch: async (me, ru) => ru === '/motor/ya_vendi' ? { status: 409, data: { ok: false, error: 'posicion_sigue', cantidad: 2 } } : { status: 200, data: { ok: true, operacion: opAbierta({ version: 8 }) } } });
      await A.X.motorYaVendi();
      igual([A.llamadas[0].ruta, A.llamadas[0].cuerpo.operacion_id, A.llamadas[0].cuerpo.version, /Todavía veo contratos.*\(2 contratos\)/.test(m.huErr)], ['/motor/ya_vendi', 'op1', 7, true], 'ya vendí: con la versión; si sigue la posición, lo dice');
      await A.X.motorRetoma();
      igual([A.llamadas[1].ruta, A.llamadas[1].cuerpo.version, m.op.estado], ['/motor/retoma', 7, 'ABIERTA'], 'retoma: con la versión; el motor vuelve a vigilar');
      const h = P.motorHuerfanaHtml(opAbierta({ estado: 'HUERFANA', huerfana_motivo: 'opend_reiniciado' }));
      assert(h.includes('HUÉRFANA: VENDE TÚ EN LA APP DE MOOMOO') && h.includes('OpenD se reinició o reconectó.') && h.includes('MZ.motorRetoma()') && h.includes('MZ.motorYaVendi()'), 'el bloque HUÉRFANA con su motivo y los dos botones');
      assert(P.motorHuerfanaHtml(opAbierta({ estado: 'HUERFANA', broker: 'etrade' })).includes('EN E*TRADE'), 'HUÉRFANA de E*TRADE: «EN E*TRADE»');
    }
    // E*TRADE: la sesión al motor (cuerpo exacto), una vez por arranque; borrar sesión del servidor
    {
      const m = estadoVacio(); m.alcanzable = true; m.equipo = { id: 'eq', par: {} };
      const A = montar({ m });
      await A.X.motorEnviarSesionEtrade('login');
      igual([A.llamadas[0].ruta, A.llamadas[0].cuerpo.token, A.llamadas[0].cuerpo.token_secret, Object.keys(A.llamadas[0].cuerpo).sort()], ['/motor/etrade/sesion', 'TOK', 'SEC', ['comando_id', 'token', 'token_secret']],
        'POST /motor/etrade/sesion {comando_id, token, token_secret}');
      m.accesos = { etrade: { sesion: false } }; m.arranqueId = 'A1';
      A.X.motorEtradeAuto(); A.X.motorEtradeAuto(); await respirar(); await respirar();
      igual(A.llamadas.filter(l => l.ruta === '/motor/etrade/sesion').length, 2, 'el motor arrancó sin sesión: se la manda sola UNA vez por arranque');
      m.arranqueId = 'A2'; A.X.motorEtradeAuto(); await respirar(); await respirar();
      igual(A.llamadas.filter(l => l.ruta === '/motor/etrade/sesion').length, 3, '…y otra vez tras otro arranque');
      const sinSesion = montar({ m: Object.assign(estadoVacio(), { alcanzable: true, equipo: { id: 'eq' } }), etCreds: () => null });
      await sinSesion.X.motorEnviarSesionEtrade('login');
      igual(sinSesion.llamadas.length, 0, 'sin sesión de E*TRADE en este equipo: nada');
      const apagado = montar({ activo: false, m: Object.assign(estadoVacio(), { alcanzable: true, equipo: { id: 'eq' } }) });
      await apagado.X.motorEnviarSesionEtrade('login');
      igual(apagado.llamadas.length, 0, 'motor apagado: la sesión no sale de este equipo');
      const mb = Object.assign(estadoVacio(), { alcanzable: true, equipo: { id: 'eq' }, op: opAbierta({ broker: 'etrade' }) });
      let preg = 0; const B = montar({ m: mb, confirm: () => { preg++; return false; } });
      await B.X.motorBorrarSesionEtrade(false);
      igual([preg, B.llamadas.length], [1, 0], 'borrar con una operación de E*TRADE abierta: pregunta (sin sesión no vende) y respeta el «no»');
      const B2 = montar({ m: Object.assign(estadoVacio(), { alcanzable: true, equipo: { id: 'eq' } }) });
      await B2.X.motorBorrarSesionEtrade(false);
      igual(B2.llamadas.map(l => l.ruta), ['/motor/etrade/borrar'], '«borrar sesión del servidor»: POST /motor/etrade/borrar');
    }
    // v82 (D-ETPAPEL): con el motor en PAPEL la sesión de E*TRADE no sale (ni al entrar, ni al renovar, ni al arrancar); el botón lo explica
    {
      for (const modo of ['SIMULACION', 'SOMBRA']) {
        const m = Object.assign(estadoVacio(), { alcanzable: true, equipo: { id: 'eq', par: {} }, estado: { motor: { modo_ordenes: modo } }, accesos: { etrade: { sesion: false } }, arranqueId: 'A1' });
        const A = montar({ m });
        await A.X.motorEnviarSesionEtrade('login'); await A.X.motorEnviarSesionEtrade('renovar'); await A.X.motorEnviarSesionEtrade('arranque');
        A.X.motorEtradeAuto(); await respirar(); await respirar();
        igual([A.llamadas.length, A.toasts.length], [0, 0], `(v82) ${modo}: la sesión de E*TRADE no sale y no hay aviso`);
        await A.X.motorEnviarSesionEtrade('boton');
        igual([A.llamadas.length, A.toasts], [0, ['E*TRADE no tiene cuenta de papel: con el motor en PAPEL no compro ni vendo en E*TRADE.']], `(v82) ${modo}: el botón explica por qué no`);
      }
      // el modo aún no se sabe y el motor contesta etrade_fuera_de_real: sin toast al entrar (solo con el botón)
      const m = Object.assign(estadoVacio(), { alcanzable: true, equipo: { id: 'eq', par: {} } });
      const A = montar({ m, fetch: async () => ({ status: 200, data: { ok: false, motivo: 'etrade_fuera_de_real', texto: 'E*TRADE no tiene cuenta de papel: con el motor en SIMULACION no compro ni vendo en E*TRADE.' } }) });
      await A.X.motorEnviarSesionEtrade('login');
      igual([A.llamadas.length, A.toasts.length], [1, 0], '(v82) modo sin saber + etrade_fuera_de_real al entrar: sin aviso');
      await A.X.motorEnviarSesionEtrade('boton');
      igual(A.toasts, ['El motor no tomó la sesión de E*TRADE: E*TRADE no tiene cuenta de papel: con el motor en SIMULACION no compro ni vendo en E*TRADE.'], '(v82) …con el botón, el texto del motor');
      // en REAL se manda como siempre
      const mr = Object.assign(estadoVacio(), { alcanzable: true, equipo: { id: 'eq', par: {} }, estado: { motor: { modo_ordenes: 'REAL' } } });
      const R = montar({ m: mr });
      await R.X.motorEnviarSesionEtrade('login');
      igual(R.llamadas.map(l => l.ruta), ['/motor/etrade/sesion'], '(v82) REAL: la sesión de E*TRADE sale como siempre');
    }
    // «Ya desbloqueé moomoo» (P26 con los días de OpenD): 1 a 30, por defecto 30
    {
      let def = null;
      const A = montar({ prompt: (_t, d) => { def = d; return '30'; }, fetch: async () => ({ status: 200, data: { ok: true, dias_restantes: 30 } }) });
      await A.X.motorDesbloqueo();
      igual([def, A.llamadas[0].ruta, A.llamadas[0].cuerpo.dias_restantes, /caduca en 30 días/.test(A.toasts[0])], ['30', '/motor/moomoo/desbloqueo', 30, true], 'desbloqueo: por defecto 30, manda dias_restantes');
      for (const v of ['0', '31', 'treinta', '']) { const B = montar({ prompt: () => v }); await B.X.motorDesbloqueo(); igual(B.llamadas.length, 0, `desbloqueo «${v}»: rechazado`); }
      const t = 1766300000000;
      igual([P.motorDesbloqueoTxt({ desbloqueo: 'CONFIRMADO', caduca_ms: t + 30 * 86400000 }, t), P.motorDesbloqueoTxt({ desbloqueo: 'CONFIRMADO', caduca_ms: t + 86400000 + 5 }, t)],
        ['moomoo desbloqueado (confirmado por Andrés, caduca en 30 días)', 'moomoo desbloqueado (confirmado por Andrés, caduca en 1 día)'], 'P26: «moomoo desbloqueado (confirmado por Andrés, caduca en N días)»');
      assert(/caducó/.test(P.motorDesbloqueoTxt({ desbloqueo: 'CADUCADO' }, t)) && /perdió el desbloqueo \(kicked_out\)/.test(P.motorDesbloqueoTxt({ desbloqueo: 'INVALIDADO', motivo_invalidado: 'kicked_out' }, t))
        && /sin desbloqueo confirmado/.test(P.motorDesbloqueoTxt({ desbloqueo: 'SIN_CONFIRMAR' }, t)), 'caducado, invalidado y sin confirmar');
    }
    // el ticket: plataforma del día (solo moomoo o E*TRADE) y el monto recordado
    {
      const A = montar({ dia: () => ({ plataforma: 'etrade' }), ls: localStorageFalso({ mz_motor_monto: '750' }) });
      igual(A.X.motorTicketActual(), { simbolo: 'TSLA', lado: 'CALL', montoTxt: '750', broker: 'etrade', delDia: true }, 'ticket: la plataforma del día (E*TRADE) y el último monto');
      const B = montar({ dia: () => ({ plataforma: 'schwab' }) });
      igual([B.X.motorTicketActual().broker, B.X.motorTicketActual().delDia], ['moomoo', false], 'plataforma del día Schwab: el motor solo opera moomoo o E*TRADE');
    }
    tramo2();
  })().catch(e => { C.falla('excepción en §11: ' + (e && e.stack)); tramo2(); });
}
}

function tramo2() {
// ════════════════ 12. ticket en pantalla y tickers de la tabla ════════════════
{
  igual(P.motorTickersTabla(['NVDA', 'spxw', 'XYZ', 'TSLA'], { TSLA: 1, SPX: 1, NVDA: 1, AAPL: 1, META: 1 }), ['NVDA', 'SPX', 'TSLA', 'AAPL', 'META'], 'tickers de la tabla: los tuyos primero (SPXW = SPX, fuera los que no están en la tabla), luego el resto');
  const h = P.motorTicketHtml({ tickers: ['TSLA', 'SPX'], simbolo: 'SPX', lado: 'PUT', montoTxt: '500', broker: 'moomoo', delDia: true, est: { ok: false, texto: 'x' }, bajo: { texto: 'Buscando el contrato…' } });
  assert(h.includes('<option value="SPX" selected>SPX (SPXW diario)</option>') && h.includes('class="mtlado on" onclick="MZ.motorTicket(\'lado\',\'PUT\')"') && h.includes('value="500"')
    && h.includes('<b>moomoo</b> <small>(la del día)</small>') && h.includes("MZ.motorTicket('broker','etrade')") && h.includes('cambiar a E*TRADE'), 'ticket: ticker, CALL/PUT, monto, plataforma del día y cambiarla con un toque');
}

// ════════════════ 13. E*TRADE: con una operación del motor abierta, la app no consulta ni sincroniza por su cuenta (§8.4) ════════════════
{
  const conOp = (activo, op) => { const m = estadoVacio(); m.op = op; return mk(activo, m); };
  igual([conOp(true, opAbierta({ broker: 'etrade' })).motorBloqueaEtradeApp(), conOp(true, opAbierta({ broker: 'moomoo' })).motorBloqueaEtradeApp(),
    conOp(true, opAbierta({ broker: 'etrade', estado: 'CERRADA' })).motorBloqueaEtradeApp(), conOp(false, opAbierta({ broker: 'etrade' })).motorBloqueaEtradeApp(),
    conOp(undefined, opAbierta({ broker: 'etrade' })).motorBloqueaEtradeApp()], [true, false, false, false, false], 'bloquea solo con el motor encendido y una operación de E*TRADE no terminal');
  const m2 = estadoVacio(); m2.sb.op = opAbierta({ broker: 'etrade', estado: 'VENDIENDO' });
  igual(mk(true, m2).motorBloqueaEtradeApp(), true, '…también si la operación solo se conoce por Supabase');
  // J-C3: Supabase guardó la operación de E*TRADE ABIERTA (v5); vuelve el flujo y la cierra (v9) → ya no está viva
  {
    const m3 = estadoVacio(); m3.sb.op = opAbierta({ broker: 'etrade', estado: 'ABIERTA', version: 5 });
    const B3 = mk(true, m3);
    B3.motorAplicarLinea(m3, { tipo: 'operacion', operacion: opAbierta({ broker: 'etrade', estado: 'CERRADA', version: 9 }) }, Date.now());
    igual([B3.motorContratosVivos(m3), B3.motorBloqueaEtradeApp(), m3.sb.op.estado], [[], false, 'CERRADA'], 'J-C3: el flujo cierra la operación → la foto vieja de Supabase no la deja viva ni bloquea E*TRADE');
    // aunque la copia de Supabase no se tocara: entre las dos, manda la versión más alta
    const m4 = estadoVacio(); m4.sb.op = opAbierta({ broker: 'etrade', estado: 'ABIERTA', version: 5 }); m4.op = opAbierta({ broker: 'etrade', estado: 'CERRADA', version: 9 });
    igual(mk(true, m4).motorContratosVivos(m4), [], 'J-C3: misma operación por las dos vías → la de versión más alta');
    const m5 = estadoVacio(); m5.sb.op = opAbierta({ broker: 'etrade', estado: 'VENDIENDO', version: 7 });
    const B5 = mk(true, m5);
    B5.motorAplicarLinea(m5, { tipo: 'hola', estado: { motor: {}, operacion: null } }, Date.now());
    igual([m5.sb.op, B5.motorBloqueaEtradeApp()], [null, false], 'J-C3: «hola» sin operación → la foto de Supabase deja de contar');
  }
  (async () => {
    const leer = async (B) => {
      const llam = [];
      const R = construir(['etRead'], { etProxy: async (...a) => { llam.push(a); return { status: 200, data: { ok: 1 } }; }, etRenovar: async () => true, etMarcarMuerto() {}, ET_TOPE_MS: 1,
        motorBloqueaEtradeApp: B.motorBloqueaEtradeApp, motorRespuestaBloqueoEt: B.motorRespuestaBloqueoEt });
      return [await R.etRead({ token: 't' }, '/v1/accounts/list.json'), llam.length];
    };
    const [r1, n1] = await leer(conOp(true, opAbierta({ broker: 'etrade' })));
    igual([r1.status, n1, /no consulta E\*TRADE por su cuenta/.test(r1.data.error)], [423, 0, true], 'etRead bloqueado: 423, sin llamar al proxy (no es un 401: el token no se da por muerto)');
    const [r2, n2] = await leer(conOp(false, opAbierta({ broker: 'etrade' })));
    igual([r2.status, n2], [200, 1], 'motor apagado: etRead como en la v80');
    let impl = 0;
    const S = construir(['etradeSincronizar'], { etradeSincronizarImpl: async () => { impl++; return { estado: 'ok' }; }, _etSyncEnVuelo: null, motorBloqueaEtradeApp: conOp(true, opAbierta({ broker: 'etrade' })).motorBloqueaEtradeApp });
    igual([(await S.etradeSincronizar(true)).estado, impl], ['motor', 0], 'etradeSincronizar bloqueado: no sincroniza');
    // renovar E*TRADE → la sesión al motor
    const env = [];
    const mkRen = (activo) => construir(['etRenovar'], { _etRenovando: null, ET_TOPE_MS: 1, etProxy: async () => ({ status: 200, data: { ok: true } }),
      motorActivo: () => activo, motorEnviarSesionEtrade: async (mo) => { env.push(mo); } });
    igual(await mkRen(true).etRenovar({ token: 't', token_secret: 's' }), true, 'renovada');
    await mkRen(false).etRenovar({ token: 't', token_secret: 's' });
    igual(env, ['renovar'], 'al renovar E*TRADE se manda la sesión al motor (apagado: no)');
    tramo3().catch(e => { C.falla('excepción en tramo3: ' + (e && e.stack)); C.resumen(); });
  })().catch(e => { C.falla('excepción en §13: ' + (e && e.stack)); tramo3(); });
}
}

async function tramo3() {
// ════════════════ 14. posiciones del motor: sin GTC automática, sin «Orden lista», sin adopción ════════════════
{
  const m = estadoVacio(); m.op = opAbierta();
  const ON = mk(true, m), OFF = mk(false, m);
  const pos = [{ id: 1, symbol: 'TSLA', expiracion: '2026-12-21', direccion: 'CALL', strike: 500, broker: 'moomoo' }, { id: 2, symbol: 'TSLA', expiracion: '2026-12-21', direccion: 'CALL', strike: 505, broker: 'moomoo' },
    { id: 3, symbol: 'TSLA', expiracion: '2026-12-21', direccion: 'CALL', strike: 500, broker: 'etrade' }];
  igual(ON.motorFiltrarPosiciones(pos).map(p => p.id), [2, 3], 'GTC automática: fuera la del motor (mismo OCC y bróker)');
  igual(OFF.motorFiltrarPosiciones(pos) === pos, true, 'apagado: la MISMA lista');
  igual([ON.motorEsDelMotor({ symbol: 'TSLA', expiracion: '2026-12-21', direccion: 'CALL', strike: 500, broker: 'moomoo' }), ON.motorEsDelMotor({ symbol: 'TSLA', expiracion: '2026-12-21', direccion: 'CALL', strike: 500, broker: 'schwab' }),
    OFF.motorEsDelMotor({ symbol: 'TSLA', expiracion: '2026-12-21', direccion: 'CALL', strike: 500, broker: 'moomoo' })], [true, false, false], 'motorEsDelMotor: mismo bróker y OCC; apagado nunca');
  const sen = { symbol: 'TSLA', direccion: 'CALL', payload: { ticket: { strike: 500, exp: '2026-12-21', ask: 1.45 } } };
  igual([ON.motorSenalDelMotor(sen), ON.motorSenalDelMotor({ symbol: 'TSLA', direccion: 'PUT', payload: { ticket: { strike: 500, exp: '2026-12-21' } } }), OFF.motorSenalDelMotor(sen)], [true, false, false], 'señal con el contrato del motor');
  // las funciones reales con su gancho
  const deps = (B, extra) => Object.assign({ motorFiltrarPosiciones: B.motorFiltrarPosiciones, motorEsDelMotor: B.motorEsDelMotor, motorSenalDelMotor: B.motorSenalDelMotor,
    motorTarjetaDelMotor: B.motorTarjetaDelMotor, motorNotaOrdenLista: B.motorNotaOrdenLista, MOTOR_TXT_DEL_MOTOR: B.MOTOR_TXT_DEL_MOTOR }, extra);
  let qs = 0;
  const gtc = (B) => { qs = 0; construir(['abrirGtcAutomatico'], deps(B, { _corte: { enCurso: false }, document: { querySelector: () => { qs++; return {}; } }, brokersOperables: () => ['moomoo'], gtcAutoYaAbierto: () => false })).abrirGtcAutomatico([pos[0]]); return qs; };
  igual([gtc(ON), gtc(OFF)], [0, 1], 'abrirGtcAutomatico: con solo la posición del motor ni mira (apagado: sigue como en la v80)');
  const ol = (B) => construir(['ordenListaHtml'], deps(B, { claveSenal: () => null, contratoOrdenTxt: () => '' })).ordenListaHtml(sen, 'informe');
  igual([/sin «Orden lista»/.test(ol(ON)), ol(OFF)], [true, ''], 'ordenListaHtml: nota del motor en vez de la Orden lista (apagado: la v80)');
  let pd = 0;
  const olc = (B) => { pd = 0; const r = construir(['olCortaDeSenal'], deps(B, { claveSenal: () => 'k', contratoOrdenTxt: () => 'x', plataformaDiaActual: () => { pd++; return { plataforma: null }; },
    plataformaDiaOPorDefecto: () => { pd++; return { plataforma: null }; } })).olCortaDeSenal(sen); return [r, pd]; };   // v83: la de respaldo moomoo
  igual([olc(ON), olc(OFF)], [['', 0], ['', 1]], 'olCortaDeSenal: nada para el contrato del motor, sin armar la orden (apagado: la v80)');
  const br = { symbol: 'TSLA', direccion: 'CALL', strike: 500, expiracion: '2026-12-21', broker: 'moomoo', contratos: 2, clave: 'k1', prima_fill: 1.42 };
  const tsr = (B) => construir(['tarjetaSinRegistrar'], deps(B, { esc, BROKER_NOMBRE: C.BROKER_NOMBRE, claveSlug: (k) => k, lineaValorBroker: () => '', textoVencimiento: () => '', durTxt: () => '', haceCuanto: () => ({ txt: '' }), insigniaGfvDe: undefined })).tarjetaSinRegistrar(br, null, '2026-12-21', null);
  igual([/DEL MOTOR/.test(tsr(ON)), /MZ\.adoptar/.test(tsr(ON)), /MZ\.adoptar/.test(tsr(OFF)), /DEL MOTOR/.test(tsr(OFF))], [true, false, true, false], 'tarjeta sin registrar: «DEL MOTOR» sin «Crear la ficha» (apagado: la v80)');
  const toasts = []; let leyoCart = false;
  construir(['adoptar'], deps(ON, { buscarItemCartera: () => br, toast: (t) => toasts.push(t), ruta() {}, _cart: new Proxy({}, { get() { leyoCart = true; return undefined; } }) })).adoptar('k1');
  igual([toasts[0] === ON.MOTOR_TXT_DEL_MOTOR, leyoCart], [true, false], 'adoptar: rechaza la posición del motor antes de nada');
}

// ════════════════ 15. MOTOR_ACTIVO = false: la app es la v80 ════════════════
{
  const cfg = fs.readFileSync(path.join(RAIZ, 'config.js'), 'utf8');
  assert(/MOTOR_ACTIVO:\s*(false|true)\s*,/.test(cfg), 'config.js: MOTOR_ACTIVO es un booleano (v82: true, por orden de Andrés)');
  assert(/MOTOR_DUENO_UID:\s*""/.test(cfg) || /MOTOR_DUENO_UID:\s*"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"/.test(cfg), 'config.js: MOTOR_DUENO_UID vacío o UN solo uid (J-C8: solo el dueño)');
  assert(!/MOTOR_ACTIVO:\s*true/.test(cfg) || /MOTOR_DUENO_UID:\s*"[0-9a-f-]{36}"/.test(cfg), 'config.js: encendido SOLO con dueño (nunca para todos)');
  {
    // J-C8: encendido, el motor es solo del dueño
    const Q = (uidCfg, uidSes) => { const X = mk(true); X.win.MESA2.MOTOR_DUENO_UID = uidCfg; return construir(['motorActivo', 'tabsNav'], { esc, window: X.win, _motor: estadoVacio(), planUid: () => uidSes }, { consts: CONSTS }); };
    igual([Q('u1', 'u1').motorActivo(), Q('u1', 'amigo').motorActivo(), Q('', 'u1').motorActivo(), Q(undefined, 'u1').motorActivo(), Q('u1', null).motorActivo(), Q('u1', 'amigo').tabsNav().length],
      [true, false, false, false, false, 5], 'J-C8: motorActivo solo para el dueño (MOTOR_DUENO_UID = uid de la sesión); un amigo, sin uid o sin sesión → apagado');
  }
  const OFF = mk(false), SIN = mk(undefined);
  igual([OFF.motorActivo(), SIN.motorActivo(), mk(true).motorActivo(), mk('true').motorActivo()], [false, false, true, false], 'motorActivo: solo con === true');
  igual([OFF.tabsNav() === OFF.TABS, mk(true).tabsNav().map(t => t.id)], [true, ['informe', 'tickers', 'copiloto', 'cuentas', 'disciplina', 'motor']], 'pestañas: las de la v80; encendido, + «Motor»');
  let F80 = null;
  try { F80 = execFileSync('git', ['-C', RAIZ, 'show', '35ee0d5:app/main.js'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); }
  catch (_) {
    // J-C9: sin la v80 no se puede comprobar «apagado = v80»: eso es un FALLO, salvo que se pida a propósito
    if (process.env.MESA2_SIN_V80 === '1') console.log('nota: MESA2_SIN_V80=1: sin el main.js de la v80 (35ee0d5), no se compara con la v80');
    else C.falla('no encuentro el main.js de la v80 (git show 35ee0d5): la comparación «apagado = v80» no puede omitirse (si es a propósito: MESA2_SIN_V80=1)');
  }
  if (F80) {
    const casa = require(path.join(__dirname, 'casa_pruebas.js'))(process.argv[2], 'v80', { auxiliar: true, fuente: F80 });
    // cada función con gancho: quitadas las líneas del gancho (todas empiezan por «if (typeof motor…» o llevan «typeof motor…» en un ||),
    // byte a byte la de la v80. Así el interruptor apagado no cambia nada más.
    const GANCHOS = ['arrancar', 'ruta', 'etRead', 'etradeSincronizar', 'abrirGtcAutomatico', 'ordenListaHtml', 'olCortaDeSenal', 'tarjetaSinRegistrar', 'adoptar', 'adoptarConfirmar'];
    const sinGancho = (t) => t.split('\n').filter(l => !/^\s*if \((tab === 'motor' && )?typeof motor\w+ === 'function'/.test(l) && !/^\s*\/\/ (v81|\d+\.\d+.*Apagado el motor)|^\s*\/\/ .*Apagado el motor: nada cambia\.$/.test(l)).join('\n');
    // v83 (Schwab fuera): olCortaDeSenal toma la plataforma del día con moomoo de respaldo (plataformaDiaOPorDefecto); el resto, igual
    const v83 = (n, t) => n === 'olCortaDeSenal' ? t.replace("const dia = plataformaDiaOPorDefecto(); if (!dia.plataforma) return '';   // v83: sin elegir, moomoo", "const dia = plataformaDiaActual(); if (!dia.plataforma) return '';") : t;
    igual(GANCHOS.filter(n => v83(n, sinGancho(extraer(n))) !== casa.extraer(n)), [], 'sin las líneas del gancho, byte a byte como en la v80: ' + GANCHOS.join(', '));
    igual(extraer('dibujarNav').replace("(typeof tabsNav === 'function' ? tabsNav() : TABS).map(t =>   // v81: «Motor» solo con MOTOR_ACTIVO (apagado: las de la v80)", 'TABS.map(t =>'), casa.extraer('dibujarNav'), 'dibujarNav: la v80 salvo tabsNav()');
    const sinRen = (t) => t.replace("if (d.ok) { if (typeof motorActivo === 'function' && motorActivo()) motorEnviarSesionEtrade('renovar').catch(() => {}); return true; }   // v81: renovada → al motor", 'if (d.ok) return true;');
    igual(sinRen(extraer('etRenovar')), casa.extraer('etRenovar'), 'etRenovar: la v80 salvo mandar la sesión al motor');
    const sinPin = (t) => t.split('\n').filter(l => !/typeof motorActivo === 'function' && motorActivo\(\)\) motorEnviarSesionEtrade\('login'\)/.test(l)).join('\n');
    igual(sinPin(extraer('etradePinEnviar')), casa.extraer('etradePinEnviar'), 'etradePinEnviar: la v80 salvo mandar la sesión al motor');
    const sinPlat = (t) => t.replace("(typeof motorActivo === 'function' && motorActivo() ? 'compra y vende el motor de la Mac' : 'la orden la pones tú en moomoo')", "'la orden la pones tú en moomoo'");
    igual(sinPlat(extraer('plataformaBotonesHtml')), casa.extraer('plataformaBotonesHtml'), 'plataformaBotonesHtml: la v80 salvo el texto de moomoo con el motor');
    // y lo que pintan apagadas, igual que la v80
    const deps = { esc, plataformaDeHoy: () => true, OPCIONES_PLATAFORMA: [{ plataforma: 'moomoo', cuenta: null }, { plataforma: 'etrade', cuenta: null }], nombrePlataforma: (p) => p };
    igual(construir(['plataformaBotonesHtml'], deps).plataformaBotonesHtml({ plataforma: 'moomoo' }, {}, 'x'), casa.construir(['plataformaBotonesHtml'], deps).plataformaBotonesHtml({ plataforma: 'moomoo' }, {}, 'x'), 'plataformaBotonesHtml apagado = v80');
    assert(/compra y vende el motor/.test(construir(['plataformaBotonesHtml'], Object.assign({ motorActivo: () => true }, deps)).plataformaBotonesHtml({ plataforma: 'moomoo' }, {}, 'x')), '…encendido: «compra y vende el motor de la Mac»');
    // P33 es lo único que cambia con el interruptor apagado fuera de los ganchos: PLANES sin avisoExpHoy
    const P80 = casa.construir([], {}, { consts: ['PLANES'] }).PLANES, P81 = construir([], {}, { consts: ['PLANES'] }).PLANES;
    // v82 (Andrés, 21-dic): y el Plan 35% sin la ventana 'no_antes_1030' (la regla «antes de las 10:30» se quitó de toda la app)
    const sinExp = (pl) => JSON.parse(JSON.stringify(pl, (k, v) => k === 'avisoExpHoy' ? undefined : (k === 'ventana' && v === 'no_antes_1030') ? null : v));
    igual([sinExp(P80), P80.PLAN_10.avisoExpHoy, 'avisoExpHoy' in P81.PLAN_10, P80.PLAN_35.ventana, P81.PLAN_35.ventana], [P81, true, false, 'no_antes_1030', null], 'PLANES = los de la v80 sin avisoExpHoy (P33) y (v82) sin la ventana de las 10:30 del Plan 35');
  }
  // el módulo entero carga; apagado no hay pestaña ni barra ni reloj del motor
  const M = C.cargarModuloEntero({ src: './app/main.js?v=85' });
  assert(M.cargo, 'el módulo entero carga', M.error);
  if (M.cargo) {
    igual(['motorComprar', 'motorSalirYa', 'motorAplicar', 'motorRetoma', 'motorYaVendi', 'motorRegistrar', 'motorDesbloqueo', 'motorSesionEtrade', 'motorBorrarSesionEtrade', 'motorTicket'].map(k => typeof M.win.MZ[k]), Array(10).fill('function'), 'window.MZ: las acciones del motor');
    igual(['abrirCuenta', 'adoptar', 'etOlvidar', 'olvidar'].map(k => typeof M.win.MZ[k]), Array(4).fill('function'), '…sin pisar lo de antes');
    igual([M.ev('motorActivo()'), M.ev('tabsNav().length'), M.ev('pintarBarraMotor()'), M.ev('_motor.timer')], [false, 5, '', null], 'apagado: sin pestaña, sin barra, sin reloj');
    // J-C8: encendido pero sin ser el dueño (otro usuario o sin MOTOR_DUENO_UID) = apagado
    M.ev("window.MESA2.MOTOR_ACTIVO = true; sesionActiva = { user: { id: 'amigo' }, access_token: 'J' }; _motor.op = { id: 'o', broker: 'etrade', estado: 'ABIERTA', occ: 'TSLA  261221C00500000' };");
    igual([M.ev('motorActivo()'), M.ev('tabsNav().length'), M.ev('motorBloqueaEtradeApp()')], [false, 5, false], 'J-C8: MOTOR_ACTIVO sin MOTOR_DUENO_UID → apagado (ni pestaña ni bloqueo de E*TRADE)');
    M.ev("window.MESA2.MOTOR_DUENO_UID = 'u1';");
    igual([M.ev('motorActivo()'), M.ev('tabsNav().length'), M.ev('motorBloqueaEtradeApp()')], [false, 5, false], 'J-C8: un amigo con usuario (otro uid) → apagado');
    M.ev("sesionActiva = { user: { id: 'u1' }, access_token: 'J' };");
    igual([M.ev('motorActivo()'), M.ev('tabsNav().length'), M.ev('motorBloqueaEtradeApp()')], [true, 6, true], 'encendido (en el mismo módulo): pestaña Motor y E*TRADE bloqueado con la operación');
    // la navegación y la pestaña de verdad: dibujarNav y ruta() con #/motor pintan la pestaña y la vista del motor
    const nodos = {};
    M.win.document.querySelector = (q) => (nodos[q] || (nodos[q] = nodo({ parentNode: { insertBefore() {} } })));
    M.win.document.getElementById = (id) => nodos['#' + id] || null;
    M.win.document.head = nodo();
    M.ev('dibujarNav()');
    assert(/href="#\/motor"/.test(nodos['#nav'].innerHTML) && /<span>Motor<\/span>/.test(nodos['#nav'].innerHTML), 'dibujarNav encendido: la pestaña «Motor»');
    // el arranque del módulo pide la sesión (getSession del supabase de juguete: null) y llama a arrancar(null) en una
    // microtarea: se deja pasar ANTES de poner la sesión del dueño, o ruta() la vería borrada a mitad (J-C8: el motor es del dueño)
    await C.respirar(); await C.respirar();
    M.ev("_motor.op = null; sesionActiva = { user: { id: 'u1' }, access_token: 'J' }; location.hash = '#/motor';");
    try { await M.ev('ruta()'); } catch (e) { C.falla('ruta() con #/motor: ' + (e && e.message)); }
    assert(/Ticket del motor/.test(nodos['#vista'].innerHTML) && /Este equipo y los accesos/.test(nodos['#vista'].innerHTML) && /Ajustes/.test(nodos['#vista'].innerHTML), 'ruta() con #/motor: la vista del motor (ticket, ajustes, equipo y accesos)');
    igual(nodos['#titulo'].textContent, 'Motor: comprar y cerrar solo', 'título de la pestaña');
    M.ev("window.MESA2.MOTOR_ACTIVO = false;"); nodos['#vista'].innerHTML = '';
    M.ev('dibujarNav()');
    try { await M.ev('ruta()'); } catch (_) {}
    assert(!/href="#\/motor"/.test(nodos['#nav'].innerHTML) && !/Ticket del motor/.test(nodos['#vista'].innerHTML), 'apagado: ni pestaña ni vista aunque la dirección sea #/motor');
  }
  assert(/motorArrancar\(\)/.test(extraer('arrancar')), 'arrancar: con el motor encendido arranca su reloj (motorArrancar)');
  // entrar a E*TRADE (etradePinEnviar) manda la sesión al motor
  {
    const env = []; const mkPin = (activo) => {
      const n = { '#etPin': nodo({ value: '12345' }), '#etErr': nodo(), '#modalPin': null };
      return construir(['etradePinEnviar'], { $: (q) => n[q] === undefined ? nodo() : n[q], etProxy: async () => ({ data: { token: 'T', token_secret: 'S' } }), etGuardar() {}, etLoginOlvidar() {},
        localStorage: localStorageFalso(), ET_K: { dia: 'd', sync: 's', lig: 'l', cache: 'c' }, hoyNY: () => '2026-12-21', toast() {}, _ord: null, ruta() {}, pintarAvisoBrokers() {}, cargarCadena() {},
        motorActivo: () => activo, motorEnviarSesionEtrade: async (mo) => { env.push(mo); } });
    };
    await mkPin(true).etradePinEnviar('rt'); await mkPin(false).etradePinEnviar('rt');
    igual(env, ['login'], 'al entrar a E*TRADE se manda la sesión al motor (apagado: no)');
  }
}

// ════════════════ 17. v82: PAPEL bien visible y E*TRADE fuera del papel (D-ETPAPEL) ════════════════
{
  // el motivo nuevo, con el texto del contrato
  igual(P.MOTOR_MOTIVOS.etrade_fuera_de_real, 'E*TRADE no tiene cuenta de papel: con el motor en {modo} no compro ni vendo en E*TRADE.', 'etrade_fuera_de_real en MOTOR_MOTIVOS (= contrato.py)');
  igual(P.motorTextoRespuesta({ ok: false, motivo: 'etrade_fuera_de_real', texto: 'E*TRADE no tiene cuenta de papel: con el motor en SIMULACION no compro ni vendo en E*TRADE.' }),
    'E*TRADE no tiene cuenta de papel: con el motor en SIMULACION no compro ni vendo en E*TRADE.', 'la app enseña el texto del motor (con el modo)');
  // modos
  igual(['SIMULACION', 'SOMBRA', 'SIMULATE', 'simulacion', 'REAL', null, undefined, '', 'OTRO'].map(P.motorEnPapel), [true, true, true, true, false, false, false, false, false], 'PAPEL = SIMULACION / SOMBRA / SIMULATE');
  igual(['SIMULACION', 'SOMBRA', 'REAL', null, '', 'OTRO'].map(P.motorEntornoConocido), [true, true, true, false, false, false], 'entorno conocido: PAPEL o REAL');
  const mm = (x) => Object.assign(estadoVacio(), x);
  igual([P.motorModo(mm({ estado: { motor: { modo_ordenes: 'REAL' } }, sb: { latido: { modo_ordenes: 'SIMULACION' } } })), P.motorModo(mm({ sb: { latido: { modo_ordenes: 'SIMULACION' } } })), P.motorModo(mm({}))],
    ['REAL', 'SIMULACION', null], 'el modo: el del estado local y, si no, el del latido');
  igual([P.motorCuentaFin(mm({ estado: { motor: { cuentas_fin: { moomoo: '6188' } } } })), P.motorCuentaFin(mm({ estado: { motor: { cuentas_fin: { moomoo: '123456786188' } } } })), P.motorCuentaFin(mm({ estado: { motor: { cuentas_fin: { moomoo: null } } } })), P.motorCuentaFin(mm({}))],
    ['6188', null, null, null], 'los 4 últimos dígitos (y solo 4) de motor.cuentas_fin.moomoo');
  // la marca
  const pa = P.motorEntornoMarcaHtml('SIMULACION', '6188'), re = P.motorEntornoMarcaHtml('REAL', '5704'), de = P.motorEntornoMarcaHtml(null, null);
  assert(pa.includes('PAPEL · cuenta de práctica moomoo …6188 (sin dinero real)') && /data-mt="papel"/.test(pa) && /mtpapel/.test(pa), 'PAPEL: «PAPEL · cuenta de práctica moomoo …6188 (sin dinero real)»', pa);
  assert(P.motorEntornoMarcaHtml('SOMBRA', null).includes('PAPEL · cuenta de práctica moomoo (sin dinero real)'), 'PAPEL sin los dígitos: sin «…»');
  assert(re.includes('REAL · dinero real') && /data-mt="real"/.test(re) && !/PAPEL|práctica|5704/.test(re), 'REAL: «REAL · dinero real»', re);
  assert(/data-mt="entorno_desconocido"/.test(de) && /no compro/.test(de) && !/PAPEL ·|REAL ·/.test(de), 'sin saber el entorno: lo dice', de);
  assert(/\.mtent\.mtpapel\{/.test(FUENTE) && /\.mtent\.mtreal\{/.test(FUENTE), 'CSS de la marca (papel rayado azul, real en rojo)');
  // arriba de la pestaña Motor (lo primero de la vista) y repintada en sitio; la barra y los accesos con el modo que se sabe
  const vm0 = extraer('vistaMotor'), rp0 = extraer('motorRepintar');
  assert(/<div class="mtvista">\s*<div id="mtEntorno">\$\{motorEntornoMarcaHtml\(ent\.modo, ent\.fin\)\}<\/div>/.test(vm0) && /ent = \{ modo: motorModo\(_motor\), fin: motorCuentaFin\(_motor\) \}/.test(vm0), 'vistaMotor: la marca ARRIBA del todo, con el modo y la cuenta del motor');
  assert(/set\('mtEntorno', motorEntornoMarcaHtml\(ent\.modo, ent\.fin\)\)/.test(rp0) && rp0.includes("set('mtPanA', pp.a); set('mtSalir', pp.s); set('mtPanB', pp.b);") && rp0.includes('motorPanelPartes(op, motorPrecioDe(_motor, op, Date.now()), Date.now(), _motor.alarmas, motorSalirActual(_motor), ent, motorHistDe(_motor, op))') && rp0.includes('motorSalirTuyasHtml(motorSalirActual(_motor), Date.now(), ent)'), 'motorRepintar: la marca de arriba, la del panel y la de tus opciones se repintan');
  assert(/modo: ent\.modo \}\)/.test(vm0) && /cuentaFin: ent\.fin/.test(vm0) && /modo: motorModo\(_motor\)/.test(extraer('pintarBarraMotor')), 'accesos, ticket y barra con el modo del motor');
  assert(/if \(motorEnPapel\(motorModo\(_motor\)\)\) return;/.test(extraer('motorEtradeAuto')), 'motorEtradeAuto: en PAPEL no manda la sesión');
  // COMPRAR: sin entorno, gris; con PAPEL o REAL, la marca junto al botón
  const pcOk = { moomoo: { ok: true }, etrade: { ok: true } };
  const base = { activo: true, alcanzable: true, equipoId: 'eq', latidoOk: true, op: null, broker: 'moomoo', simbolo: 'TSLA', montoC: 50000, candidato: { occ: OCC }, enVuelo: false };
  const g = (modo) => P.motorComprarEstado(Object.assign({}, base, { estado: { motor: { listo: true, modo_ordenes: modo }, puede_comprar: pcOk } }));
  igual([g('SIMULACION').ok, g('REAL').ok, g(undefined).motivo, g(null).motivo, g('OTRO').motivo], [true, true, 'entorno_desconocido', 'entorno_desconocido', 'entorno_desconocido'], 'sin saber si es PAPEL o REAL: COMPRAR en gris (entorno_desconocido)');
  igual(g(undefined).texto, P.MOTOR_TXT_APP.entorno_desconocido, '…con su texto');
  const bp = P.motorBotonComprarHtml(g('SIMULACION'), { lado: 'CALL', simbolo: 'TSLA' }, 'SIMULACION', '6188');
  assert(bp.indexOf('PAPEL · cuenta de práctica moomoo …6188 (sin dinero real)') >= 0 && bp.indexOf('PAPEL ·') < bp.indexOf('id="mtComprar"') && !/disabled/.test(bp), 'junto a COMPRAR (encima): la marca PAPEL con la cuenta', bp);
  assert(P.motorBotonComprarHtml(g('REAL'), { lado: 'CALL', simbolo: 'TSLA' }, 'REAL').includes('REAL · dinero real'), 'junto a COMPRAR: REAL · dinero real');
  const bd = P.motorBotonComprarHtml(g(undefined), { lado: 'CALL', simbolo: 'TSLA' }, undefined);
  assert(/disabled/.test(bd) && /data-mt="entorno_desconocido"/.test(bd) && bd.includes(P.MOTOR_TXT_APP.entorno_desconocido), 'sin entorno: botón gris y la marca lo dice');
  const tk = P.motorTicketHtml({ simbolo: 'TSLA', lado: 'CALL', broker: 'moomoo', tickers: ['TSLA'], entorno: 'SIMULACION', cuentaFin: '6188', est: g('SIMULACION'), bajo: {} });
  assert(tk.includes('PAPEL · cuenta de práctica moomoo …6188'), 'el ticket lleva la marca junto al botón');
  // SALIR YA: la marca junto al botón (la de la operación manda)
  const hp = P.motorPanelHtml(opAbierta({ entorno: 'SIMULACION' }), null, 0, [], null, { modo: 'SIMULACION', fin: '6188' });
  assert(hp.indexOf('PAPEL · cuenta de práctica moomoo …6188') >= 0 && hp.indexOf('data-mt="papel"') < hp.indexOf('>SALIR YA<'), 'junto a SALIR YA (encima): PAPEL con la cuenta', hp);
  assert(P.motorPanelHtml(opAbierta({ entorno: 'REAL' }), null, 0, [], null, { modo: 'SIMULACION', fin: '6188' }).includes('REAL · dinero real'), 'el entorno de la operación manda sobre el del motor');
  assert(P.motorPanelHtml(opAbierta(), null, 0, [], null, { modo: 'REAL' }).includes('REAL · dinero real'), 'operación sin entorno: el del motor');
  igual(P.motorPanelHtml(opAbierta({ estado: 'CERRADA' }), null, 0, [], null, { modo: 'SIMULACION' }).includes('data-mt="papel"'), false, 'sin SALIR YA (cerrada), sin marca en el panel (la de arriba basta)');
  const T = 100000, vm = { leido_ms: T, largas: [{ occ: OCC, raiz: 'TSLA', lado: 'CALL', strike_c: 50000, cantidad: 2 }], cortas: [] };
  const ht = P.motorSalirTuyasHtml({ vista: { moomoo: vm }, vendiendo: {}, brokers: ['moomoo'] }, T, { modo: 'SIMULACION', fin: '6188' });
  assert(ht.indexOf('PAPEL · cuenta de práctica moomoo …6188') >= 0 && ht.indexOf('data-mt="papel"') < ht.indexOf('>SALIR YA<'), 'SALIR YA de tus opciones: también con la marca', ht);
  // D-ETPAPEL: en PAPEL, E*TRADE fuera de SALIR YA (ni «VENDE TÚ allí» por E*TRADE, ni esperar su vista)
  const salirEt = { vista: { moomoo: vm, etrade: { leido_ms: null, largas: [], cortas: [], sin_acceso: 'sin sesión de E*TRADE en el motor' } }, vendiendo: {} };
  const enPapel = P.motorSalirDelModo(salirEt, 'SIMULACION');
  igual([Object.keys(enPapel.vista), enPapel.brokers, Object.keys(salirEt.vista).length], [['moomoo'], ['moomoo'], 2], 'PAPEL: la vista sin E*TRADE (sin tocar la original)');
  igual(P.motorSalirDelModo(salirEt, 'REAL'), salirEt, 'REAL: tal cual');
  igual(P.motorSalirDelModo(salirEt, null), salirEt, 'modo sin saber: tal cual (se promete lo menos)');
  igual(P.motorSalirVende(null, enPapel, T).vendeTu, [], 'PAPEL: ningún «VENDE TÚ allí» por E*TRADE');
  assert(P.motorSalirVende(null, salirEt, T).vendeTu.some(x => /E\*TRADE/.test(x)), '(en REAL sí: ahí SALIR YA no puede vender)');
  const htP = P.motorSalirTuyasHtml(enPapel, T, { modo: 'SIMULACION' });
  assert(!/VENDE TÚ|E\*TRADE/.test(htP) && htP.includes('Vende: 2 TSLA 500C (tuyas) · moomoo'), 'PAPEL: SALIR YA de tus opciones solo con moomoo, sin «VENDE TÚ allí»', htP);
  const nadaP = P.motorSalirDelModo({ vista: { moomoo: { leido_ms: T, largas: [], cortas: [] } }, vendiendo: {} }, 'SIMULACION');
  igual([P.motorSalirNadaSeguro(nadaP, T), P.motorSalirTuyasHtml(nadaP, T, { modo: 'SIMULACION' })], [true, ''], 'PAPEL: con moomoo fresca y vacía el motor SABE que no hay nada (no espera una vista de E*TRADE que no llega)');
  igual(P.motorSalirNadaSeguro({ vista: { moomoo: { leido_ms: T, largas: [], cortas: [] } }, vendiendo: {} }, T), false, '(sin el filtro de papel, falta E*TRADE: no lo sabe)');
  const mS = mm({ salir: salirEt, estado: { motor: { modo_ordenes: 'SIMULACION' } } });
  igual(Object.keys(P.motorSalirActual(mS).vista), ['moomoo'], 'motorSalirActual en PAPEL: sin E*TRADE (flujo local)');
  const mL = mm({ sb: { latido: { modo_ordenes: 'SOMBRA', salir_ya: salirEt } } });
  igual(Object.keys(P.motorSalirActual(mL).vista), ['moomoo'], '…y desde el latido (iPhone)');
  igual(Object.keys(P.motorSalirActual(mm({ salir: salirEt, estado: { motor: { modo_ordenes: 'REAL' } } })).vista), ['moomoo', 'etrade'], 'en REAL, con E*TRADE');
  // alarmas de E*TRADE: fuera en PAPEL (sin operación del motor en E*TRADE)
  const al = [{ codigo: 'VENDE_TU_ETRADE', texto: 'VENDE TÚ EN E*TRADE' }, { codigo: 'SALIR_NO_VENDE', texto: 'SALIR YA no puede vender en E*TRADE (sin sesión): VENDE TÚ allí tus opciones.' },
    { codigo: 'SALIR_NO_VENDE', texto: 'SALIR YA no puede vender en moomoo (OpenD): VENDE TÚ allí tus opciones.', operacion_id: null, x: 1 }, { codigo: 'OPEND_PIDE_LOGIN', texto: 'OpenD pide entrar en tu cuenta.' }];
  igual([P.motorAlarmaDeEtrade(al[0]), P.motorAlarmaDeEtrade(al[1]), P.motorAlarmaDeEtrade(al[2]), P.motorAlarmaDeEtrade(al[3])], [true, true, false, false], 'qué alarma es de E*TRADE');
  const cods = (m) => P.motorAlarmasVigentes(m).map(a => a.codigo + (/E\*TRADE/.test(a.texto) ? '·ET' : ''));
  igual(cods(mm({ alarmas: al, estado: { motor: { modo_ordenes: 'SIMULACION' } } })), ['SALIR_NO_VENDE', 'OPEND_PIDE_LOGIN'], 'PAPEL: sin alarmas de E*TRADE (las de moomoo siguen)');
  igual(cods(mm({ alarmas: al, sb: { latido: { modo_ordenes: 'SOMBRA' } } })), ['SALIR_NO_VENDE', 'OPEND_PIDE_LOGIN'], '…también con el modo del latido (iPhone)');
  igual(cods(mm({ alarmas: al, estado: { motor: { modo_ordenes: 'REAL' } } })), ['VENDE_TU_ETRADE·ET', 'SALIR_NO_VENDE·ET', 'SALIR_NO_VENDE', 'OPEND_PIDE_LOGIN'], 'REAL: todas');
  igual(cods(mm({ alarmas: al })), ['VENDE_TU_ETRADE·ET', 'SALIR_NO_VENDE·ET', 'SALIR_NO_VENDE', 'OPEND_PIDE_LOGIN'], 'modo sin saber: todas (nunca se calla una alarma a ciegas)');
  igual(cods(mm({ alarmas: [Object.assign({ operacion_id: 'op1' }, al[0])], op: opAbierta({ broker: 'etrade' }), estado: { motor: { modo_ordenes: 'SIMULACION' } } })), ['VENDE_TU_ETRADE·ET'], 'con una operación del motor en E*TRADE viva, su alarma sale aunque diga papel');
  // la barra y los accesos: en PAPEL E*TRADE no dice «sin sesión» ni ofrece mandarla
  const barra = (modo) => P.motorBarraHtml({ activo: true, alcanzable: true, conFlujo: true, latidoMs: 1000, ahoraMs: 1500, op: null, modo, accesos: { etrade: { sesion: false } } });
  assert(barra('SIMULACION').includes('E*TRADE fuera del papel') && !/sin sesión/.test(barra('SIMULACION')), 'barra PAPEL: «E*TRADE fuera del papel», no «sin sesión»');
  assert(barra('REAL').includes('E*TRADE sin sesión en el motor'), 'barra REAL: como siempre');
  const acc = (modo) => P.motorAccesosHtml({ equipo: { id: 'eq', nombre: 'Mac' }, alcanzable: true, accesos: { etrade: { sesion: false } }, ahoraMs: 0, etLocal: true, modo });
  assert(acc('SIMULACION').includes('no tiene cuenta de papel') && !/motorSesionEtrade|motorBorrarSesionEtrade|el motor no tiene sesión/.test(acc('SIMULACION')), 'accesos PAPEL: E*TRADE sin cuenta de papel y sin botones de sesión');
  assert(/MZ\.motorSesionEtrade\(\)/.test(acc('REAL')) && acc('REAL').includes('el motor no tiene sesión'), 'accesos REAL: como siempre');
  // ── juez v82 (1): la marca de ARRIBA y la de junto a COMPRAR nunca se contradicen (iPhone, o la Mac antes de /motor/estado:
  //    el modo solo se sabe por el latido). Las dos salen del mismo modo (motorModo) y COMPRAR sigue en gris por sin_estado.
  {
    const vmJ = extraer('vistaMotor'), rpJ = extraer('motorRepintar');
    assert(/entorno: ent\.modo, cuentaFin: ent\.fin/.test(vmJ) && !/modo_ordenes/.test(vmJ), '(juez 1) vistaMotor: el ticket con el MISMO modo que la marca de arriba');
    assert(/set\('mtBoton', motorBotonComprarHtml\(motorEstadoComprar\(\), t, ent\.modo, ent\.fin\)\)/.test(rpJ) && !/modo_ordenes/.test(rpJ), '(juez 1) motorRepintar: el botón con el MISMO modo que la marca de arriba');
    const mLat = mm({ sb: { latido: { modo_ordenes: 'SIMULACION' } } });
    const estL = P.motorComprarEstado(Object.assign({}, base, { estado: mLat.estado }));
    const arriba = P.motorEntornoMarcaHtml(P.motorModo(mLat), P.motorCuentaFin(mLat));
    const junto = P.motorBotonComprarHtml(estL, { lado: 'CALL', simbolo: 'TSLA' }, P.motorModo(mLat), P.motorCuentaFin(mLat));
    const tkL = P.motorTicketHtml({ simbolo: 'TSLA', lado: 'CALL', broker: 'moomoo', tickers: ['TSLA'], entorno: P.motorModo(mLat), cuentaFin: null, est: estL, bajo: {} });
    igual([estL.motivo, /data-mt="papel"/.test(arriba), /data-mt="papel"/.test(junto), /entorno_desconocido/.test(junto), /disabled/.test(junto), /data-mt="papel"/.test(tkL), /entorno_desconocido/.test(tkL)],
      ['sin_estado', true, true, false, true, true, false], '(juez 1) solo con el latido en PAPEL: arriba y junto a COMPRAR dicen PAPEL, y COMPRAR en gris (sin_estado)');
  }
  // ── juez v82 (2): una operación de PAPEL no hace «del motor» a la posición REAL del mismo contrato
  {
    const posReal = { symbol: 'TSLA', expiracion: '2026-12-21', direccion: 'CALL', strike: 500, broker: 'moomoo' };
    const sen = { symbol: 'TSLA', direccion: 'CALL', payload: { ticket: { strike: 500, exp: '2026-12-21', ask: 1.45 } } };
    const caso = (opx, est, lat) => { const m = estadoVacio(); m.op = opAbierta(opx); if (est) m.estado = { motor: { modo_ordenes: est } }; if (lat) m.sb.latido = { modo_ordenes: lat }; return mk(true, m); };
    const ver = (B) => [B.motorContratosVivos(B._motor).length, B.motorEsDelMotor(posReal), B.motorFiltrarPosiciones([posReal]).length, B.motorSenalDelMotor(sen)];
    igual(ver(caso({ entorno: 'SIMULACION' }, 'SIMULACION')), [0, false, 1, false], '(juez 2) operación de PAPEL (SIMULACION): la posición REAL de moomoo no es del motor (GTC, adopción y «Orden lista» intactas)');
    igual(ver(caso({ entorno: 'SOMBRA' }, null, 'SOMBRA')), [0, false, 1, false], '(juez 2) …SOMBRA, sabido por el latido (iPhone)');
    igual(ver(caso({}, 'SIMULACION')), [0, false, 1, false], '(juez 2) operación sin entorno con el motor en PAPEL: tampoco');
    igual(ver(caso({ entorno: 'REAL' }, 'REAL')), [1, true, 0, true], '(juez 2) operación REAL: sí es del motor (como en la v81)');
    igual(ver(caso({}, null)), [1, true, 0, true], '(juez 2) sin entorno y modo sin saber: como en la v81 (no se suelta un contrato que puede ser del motor)');
    const mPap = estadoVacio(); mPap.op = opAbierta({ entorno: 'SIMULACION', broker: 'etrade' });
    igual(mk(true, mPap).motorBloqueaEtradeApp(), false, '(juez 2) una operación de papel nunca bloquea E*TRADE de la app');
  }
  // ── juez v82 (3): «Aplicar y VENDER» (vende ya) lleva la marca PAPEL / REAL
  {
    const pend = { disparo: { tipo: 'SL', nivel_c: 71, bid_c: 60 } };
    const ajP = P.motorAjustesHtml(null, opAbierta({ entorno: 'SIMULACION' }), pend, '', { modo: 'SIMULACION', fin: '6188' });
    assert(ajP.includes('PAPEL · cuenta de práctica moomoo …6188') && ajP.indexOf('data-mt="papel"') < ajP.indexOf('Aplicar y VENDER'), '(juez 3) «Aplicar y VENDER» con la marca PAPEL encima', ajP);
    assert(P.motorAjustesHtml(null, opAbierta({ entorno: 'REAL' }), pend, '', { modo: 'SIMULACION' }).includes('REAL · dinero real'), '(juez 3) …el entorno de la operación manda');
    igual(/data-mt="(papel|real|entorno_desconocido)"/.test(P.motorAjustesHtml(null, opAbierta({ entorno: 'SIMULACION' }), null, '', { modo: 'SIMULACION' })), false, '(juez 3) sin «esto vende ya», sin marca en los ajustes');
    assert(extraer('vistaMotor').includes('motorAjustesHtml(motorAjustesActuales(), op, _motor.aplicarPend, _motor.ajErr, ent)'), '(juez 3) vistaMotor pasa el modo a los ajustes');
  }
  // ── juez v82 (4): en PAPEL el ticket no se queda en E*TRADE (COMPRAR gris para siempre) ni ofrece «cambiar a E*TRADE»
  {
    const t1 = { broker: 'etrade', delDia: true };
    igual([P.motorTicketDelModo(t1, 'SIMULACION'), t1], [{ broker: 'moomoo', delDia: false }, { broker: 'moomoo', delDia: false }], '(juez 4) PAPEL: el ticket de E*TRADE pasa a moomoo (en sitio)');
    igual([P.motorTicketDelModo({ broker: 'etrade', delDia: true }, 'REAL'), P.motorTicketDelModo({ broker: 'etrade', delDia: true }, null), P.motorTicketDelModo({ broker: 'moomoo', delDia: true }, 'SOMBRA')],
      [{ broker: 'etrade', delDia: true }, { broker: 'etrade', delDia: true }, { broker: 'moomoo', delDia: true }], '(juez 4) REAL o sin saber: tal cual; moomoo en papel: tal cual');
    const tkP = P.motorTicketHtml({ simbolo: 'TSLA', lado: 'CALL', broker: 'moomoo', tickers: ['TSLA'], entorno: 'SIMULACION', est: {}, bajo: {} });
    const tkR = P.motorTicketHtml({ simbolo: 'TSLA', lado: 'CALL', broker: 'moomoo', tickers: ['TSLA'], entorno: 'REAL', est: {}, bajo: {} });
    assert(!/cambiar a E\*TRADE/.test(tkP) && /data-mt="etpapel"/.test(tkP), '(juez 4) PAPEL: sin «cambiar a E*TRADE», y dice por qué', tkP);
    assert(/cambiar a E\*TRADE/.test(tkR) && !/data-mt="etpapel"/.test(tkR), '(juez 4) REAL: «cambiar a E*TRADE» como siempre');
    assert((extraer('motorTicketActual').match(/return motorTicketAlModo\(\)/g) || []).length === 2 && /motorTicketDelModo\(_motor\.ticket, motorModo\(_motor\)\)/.test(extraer('motorTicketAlModo'))
      && /_motor\.candidato = null;.*_motor\.preparadoId = null;/.test(extraer('motorTicketAlModo')), '(juez 4) motorTicketActual aplica el modo (y si cambia de bróker, lo preparado no vale)');
    assert(/!\(v === 'etrade' && motorEnPapel\(motorModo\(_motor\)\)\)/.test(extraer('motorTicket')), '(juez 4) motorTicket no deja cambiar a E*TRADE en PAPEL');
  }
}

// ════════════════ 16. P33: la regla de las 10:30 («pasar al vencimiento siguiente») fuera de TODA la app ════════════════
{
  const sinComentarios = FUENTE.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
  igual([/avisoExpHoy/.test(sinComentarios), /expHoyTras1030/.test(sinComentarios), /ya pasaron las 10:30/.test(sinComentarios), /compra la siguiente fecha/.test(sinComentarios)],
    [false, false, false, false], 'P33: ni avisoExpHoy, ni expHoyTras1030, ni el aviso, ni el texto del Plan 10');
  igual(/NO coloca órdenes de moomoo ni lo hará/.test(FUENTE), false, 'fuera el aviso «la Mesa NO coloca órdenes de moomoo ni lo hará»');
  const A = construir(['textoReglasPlan'], {}, { consts: ['PLANES'] });
  assert(!/10:30/.test(A.textoReglasPlan(A.PLANES.PLAN_10)), 'el resumen del Plan 10 ya no habla de las 10:30');
  // v82 (Andrés, 21-dic, 02:39 ET, «quítala de todas partes en la v82»): tampoco «antes de las 10:30 la doctrina espera» (Plan 35%)
  igual([/antesDe1030NY/.test(sinComentarios), /antes1030/.test(sinComentarios), /regla_1030/.test(sinComentarios), /no_antes_1030/.test(sinComentarios),
    /la doctrina espera/.test(sinComentarios), /regla de las 10:30/.test(sinComentarios), /Antes de las 10:30/i.test(sinComentarios), /espera a las 10:30/.test(sinComentarios)],
    [false, false, false, false, false, false, false, false], '(v82) ni antesDe1030NY, ni ctx.antes1030, ni payload.regla_1030, ni «no_antes_1030», ni sus textos');
  assert(!/10:30/.test(A.textoReglasPlan(A.PLANES.PLAN_35)) && !/10:30/.test(A.textoReglasPlan(null)), '(v82) el resumen del Plan 35 ya no dice «espera a las 10:30 ET»');
  // la única «10:30» que queda en código (fuera de comentarios) son las franjas de estadística de Patrones (no es una regla)
  const conHora = sinComentarios.split('\n').filter(l => /10:30/.test(l));
  assert(conHora.length > 0 && conHora.every(l => /PATRONES_FRANJAS|\['10:30–11:30', 630, 690\]/.test(l)), '(v82) «10:30» solo en PATRONES_FRANJAS', conHora.join('\n'));
}
C.resumen();
}
