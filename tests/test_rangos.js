#!/usr/bin/env node
/* v66 · A2 «rango invertido en el Copiloto» (spec68, 2026-10-31). La señal CT15A META del 12-oct traía rango_vivo
   invertido (lo 208 > hi 104): el Informe decía «rango inválido» pero el Copiloto (textoTicket) pintaba «$208–$104».
   Ahora TODA pintura de un rango (lo–hi) pasa por rangoValido: números finitos, > 0 y lo ≤ hi; si no, «rango inválido»,
   sin inventar orden (jamás se intercambian lo y hi).
     1. rangoValido: la tabla de casos (invertido, 0, negativo, texto, hueco, booleano, infinito, iguales, cadenas numéricas)
     2. textoTicket (el Copiloto): el caso de META 12-oct con la forma real del ticket del vigilante
     3. detalleSenalInforme (Informe), textoRangoTarjeta (tarjeta del ticker): también ≤ 0 y no numérico
     4. el registro del fill, semaforoRango, avisosOrden, enRangoCadena y la leyenda de la cadena: nada se juzga ni se pinta
        contra un rango que no vale
     5. textoRangoOrden (formulario de orden): academia, tabla y delta
     6. hlinesLista: el mínimo–máximo de ayer y el bajo–alto del target
     7. barrido del fuente: toda función que pinta un lo–hi llama a rangoValido (o a semaforoRango, que lo llama)
   Funciones REALES del fuente con dependencias falsas (casa_pruebas.js). Contra un main.js SIN el arreglo (la v65), las
   pruebas se construyen sin rangoValido y FALLAN por comportamiento (se pinta «$208–$104», «$0–$50», «$-5–$100»…).
   Uso: node test_rangos.js mesa-2-app/app/main.js */
'use strict';
const path = require('path');
const C = require(path.join(__dirname, 'casa_pruebas.js'))(process.argv[2], 'test_rangos.js');
const { FUENTE, assert, igual, construir, extraer, esc, haceCuanto } = C;

const tiene = (n) => { try { extraer(n); return true; } catch (_) { return false; } };
const RV = tiene('rangoValido') ? ['rangoValido'] : [];   // sin el arreglo la suite corre igual y falla por lo que pinta
// v76 (spec78): las búsquedas de rango/tabla por símbolo van por filaTablaRango / rangoDeCtx (SPXW = SPX, con normSimboloSenal)
const V76 = (tiene('filaTablaRango') ? ['filaTablaRango', 'rangoDeCtx'] : []).concat(['normSimboloSenal']);
// v76 (spec78 7): avisosOrden compara el catálogo y la compañía de hoy con simboloEnLista / mismoSimbolo (SPXW = SPX)
const V76S = ['simboloEnLista', 'mismoSimbolo'].filter(tiene);
const fmtFechaNY = (iso) => new Intl.DateTimeFormat('es-ES', { timeZone: 'America/New_York', day: 'numeric', month: 'short' }).format(new Date(iso));

// ════════════════ 1. rangoValido ════════════════
if (RV.length) {
  const { rangoValido } = construir(['rangoValido']);
  const casos = [
    [[104, 208], true, 'un rango normal (lo < hi)'],
    [[50, 50], true, 'lo = hi también vale (un solo precio)'],
    [['40', '80'], true, 'cadenas numéricas (la base puede devolver numeric como texto)'],
    [[0.5, 0.9], true, 'decimales positivos'],
    [[208, 104], false, 'INVERTIDO (lo 208 > hi 104, la CT15A META del 12-oct)'],
    [[0, 50], false, 'lo = 0 no es un rango de prima'],
    [[-5, 100], false, 'un negativo'],
    [[50, -1], false, 'hi negativo'],
    [[NaN, 50], false, 'NaN'],
    [['x', 50], false, 'texto que no es número'],
    [[null, 50], false, 'hueco (null) no es 0'],
    [['', 50], false, 'cadena vacía no es 0'],
    [['  ', 50], false, 'espacios no son 0'],
    [[undefined, undefined], false, 'sin datos'],
    [[true, 5], false, 'un booleano no es un número (Number(true) sería 1)'],
    [[Infinity, Infinity], false, 'infinito'],
    [[10, Infinity], false, 'hi infinito'],
    [[[10], [20]], false, 'un arreglo no es un número'],
  ];
  casos.forEach(([[lo, hi], esperado, msg]) => igual(rangoValido(lo, hi), esperado, 'rangoValido(' + JSON.stringify(lo) + ', ' + JSON.stringify(hi) + ') → ' + esperado + ': ' + msg));
} else {
  C.falla('no existe function rangoValido en el fuente (la regla común de qué rango se puede pintar)');
}

// ════════════════ 2. textoTicket: el Copiloto ════════════════
{
  const T = construir(['textoTicket'].concat(RV), { esc });
  // forma real del ticket del vigilante (worker/mesa2/vigilante.py: "rango": [rv.get("lo"), rv.get("hi")])
  const meta = { id: 29, symbol: 'META', direccion: 'CALL', titulo: '🐟 CT15A · COMPRAR CALL · META',
    payload: { ticket: { ask: 5.45, exp: '2026-10-12', strike: 737.5, direccion: 'CALL', rango: [208, 104], spot: 736.8 } } };
  const h = T.textoTicket(meta);
  assert(/Ticket armado: META CALL 737\.5 · vence 2026-10-12 · ask \$5\.45/.test(h), 'el ticket se sigue armando (contrato, vencimiento y ask)', h);
  assert(!/\$208/.test(h) && !/\$104/.test(h), 'el rango invertido de META 12-oct NO se pinta: ni «$208–$104» ni «$104–$208» (sin inventar orden)', h);
  assert(/rango inválido/.test(h), 'dice «rango inválido», como el Informe', h);
  const ok = T.textoTicket({ ...meta, payload: { ticket: { ...meta.payload.ticket, rango: [104.4, 207.6] } } });
  assert(/ · referencia por delta \$104–\$208<\/div>$/.test(ok) && !/inválido/.test(ok) && !/rango óptimo/.test(ok), 'un rango válido se pinta como siempre (redondeado); (v75 rev jueces) rotulado «referencia por delta»: el rango óptimo es la tabla (spec77 A1)', ok);
  const cero = T.textoTicket({ ...meta, payload: { ticket: { ...meta.payload.ticket, rango: [0, 50] } } });
  assert(/rango inválido/.test(cero) && !/\$0–\$50/.test(cero), 'lo = 0: «rango inválido», nunca «$0–$50»', cero);
  const neg = T.textoTicket({ ...meta, payload: { ticket: { ...meta.payload.ticket, rango: [-5, 100] } } });
  assert(/rango inválido/.test(neg) && !/\$-5/.test(neg), 'un negativo: «rango inválido», nunca «$-5–$100»', neg);
  const medio = T.textoTicket({ ...meta, payload: { ticket: { ...meta.payload.ticket, rango: [100, null] } } });
  assert(/rango inválido/.test(medio) && !/NaN|\$0/.test(medio), 'con solo un extremo: «rango inválido», nunca «$100–$0» ni NaN', medio);
  const txt = T.textoTicket({ ...meta, payload: { ticket: { ...meta.payload.ticket, rango: ['abc', 50] } } });
  assert(/rango inválido/.test(txt) && !/NaN/.test(txt), 'un extremo que no es número: «rango inválido», nunca «$NaN»', txt);
  const sin = T.textoTicket({ ...meta, payload: { ticket: { ...meta.payload.ticket, rango: undefined } } });
  assert(!/rango/.test(sin) && /Ticket armado/.test(sin), 'sin rango en el ticket: no se habla de rango', sin);
  const nulos = T.textoTicket({ ...meta, payload: { ticket: { ...meta.payload.ticket, rango: [null, null] } } });
  assert(!/rango/.test(nulos), 'con [null, null] (el vigilante sin rango_vivo): tampoco', nulos);
  igual(T.textoTicket({ symbol: 'META', payload: {} }), '', 'sin ticket no hay línea');
}

// ════════════════ 3. Informe: detalleSenalInforme · tarjeta del ticker: textoRangoTarjeta ════════════════
{
  const D = construir(['detalleSenalInforme', 'estrategiaSenal', 'horaNY'].concat(RV), { esc }, { consts: ['decDe', 'ESTRATEGIA_NOMBRE'] });
  const s = { id: 29, symbol: 'META', estrategia_id: 'E8', titulo: 'CT15A · META', creado_at: '2026-10-12T13:31:27+00:00' };
  const inv = D.detalleSenalInforme({ ...s, rango_vivo: { lo: 208, hi: 104 } });
  assert(/referencia por delta <b>—<\/b> rango inválido \(mín &gt; máx\)/.test(inv) && !/\$208|\$104/.test(inv), 'invertido: «—», «rango inválido (mín > máx)» y ningún número', inv);
  const neg = D.detalleSenalInforme({ ...s, rango_vivo: { lo: -5, hi: 100 } });
  assert(/referencia por delta <b>—<\/b> rango inválido/.test(neg) && !/\$-5|\$100|mín &gt; máx/.test(neg), 'un negativo: «rango inválido» (sin decir «mín > máx», que no es el motivo) y nunca «$-5–$100»', neg);
  const cero = D.detalleSenalInforme({ ...s, rango_vivo: { lo: 0, hi: 0 } });
  assert(/rango inválido/.test(cero) && !/\$0–\$0/.test(cero), 'lo = hi = 0: «rango inválido», nunca «$0–$0»', cero);
  const txt = D.detalleSenalInforme({ ...s, rango_vivo: { lo: 'abc', hi: 100 } });
  assert(/rango inválido/.test(txt), 'un extremo que no es número también se dice (antes desaparecía la línea sin explicación)', txt);
  const ok = D.detalleSenalInforme({ ...s, rango_vivo: { lo: '104', hi: '208.4', exp: '2026-10-14' } });
  assert(/referencia por delta <b>\$104–\$208<\/b> por contrato · exp 10-14/.test(ok) && !/rango óptimo/.test(ok), 'uno válido (aunque llegue como texto) se pinta como siempre; (v75 rev jueces) como «referencia por delta», no «rango óptimo» (spec77 A1: la tabla)', ok);
  const hueco = D.detalleSenalInforme({ ...s, rango_vivo: { lo: null, hi: 100 } });
  assert(!/rango óptimo|referencia por delta/.test(hueco), 'con un extremo que FALTA (null) no sale la línea, como antes: faltar no es un dato malo', hueco);

  const R = construir(['textoRangoTarjeta', 'componerRango'].concat(RV, V76), { esc }, { consts: ['RANGOS_TABLA'] });
  const c0 = R.textoRangoTarjeta({ rango_vivo: { lo: 0, hi: 50 } }, 'ZZZZ');
  assert(/<b class="mono">—<\/b>/.test(c0) && /rango inválido/.test(c0) && !/\$0–\$50/.test(c0), 'tarjeta del ticker: lo = 0 por delta es «—» y «rango inválido»', c0);
  const cn = R.textoRangoTarjeta({ rango_academia: { lo: -40, hi: 80 } }, 'ZZZZ');
  assert(/rango inválido/.test(cn) && !/\$-40/.test(cn), 'tarjeta del ticker: un negativo del método de la academia también', cn);
  const ci = R.textoRangoTarjeta({ rango_academia: { lo: 208, hi: 104 } }, 'ZZZZ');
  assert(/rango inválido/.test(ci) && !/\$208|\$104/.test(ci), 'tarjeta del ticker: academia invertida (sin tabla) — ni la academia ni un orden inventado', ci);
  const cm = R.textoRangoTarjeta({ rango_academia: { lo: 208, hi: 104 } }, 'META');
  assert(/\$150–\$210/.test(cm) && /tabla academia/.test(cm) && !/\$208|\$104/.test(cm), '(v75) con la tabla de META, manda la tabla: el método invertido ni se pinta ni se usa', cm);
  assert(/\$150–\$210/.test(R.textoRangoTarjeta({}, 'META')), 'sin ejercicio del worker manda la tabla (válida) como siempre');
}

// ════════════════ 4. registro del fill, semáforo, avisos, cadena ════════════════
{
  assert(/rangoValido\(rango\.lo, rango\.hi\)/.test(extraer('abrirFill')), 'registro del fill (abrirFill → evaluar): el rango se valida con rangoValido antes de pintar «Rango óptimo $lo–$hi» y juzgar la prima (ese veredicto se guarda en posiciones)');
  const S = construir(['semaforoRango'].concat(RV));
  igual([S.semaforoRango(0.5, { lo: 35, hi: 90 }), S.semaforoRango(0.5, { lo: 90, hi: 35 })], ['ok', null], 'semaforoRango: un rango válido juzga; uno invertido no (como antes)');
  igual(S.semaforoRango(0.5, { lo: -10, hi: 90 }), null, 'semaforoRango: con lo negativo NO juzga (antes «ok»: el veredicto se guardaba en la orden y en Disciplina)');
  igual(S.semaforoRango(0.5, { lo: 0, hi: 0 }), null, 'semaforoRango: con 0–0 no juzga (antes «alto»: FUERA del rango con un rango que no existe)');
  igual(S.semaforoRango(0.5, { lo: 'x', hi: 90 }), null, 'semaforoRango: con un extremo no numérico no juzga');

  const A = construir(['spreadAlto', 'avisosOrden', 'semaforoRango', 'requiereOverride'].concat(RV, V76, V76S), { usd: C.usd }, { consts: ['PLANES', 'TICKERS', 'OPS_SEMANA', 'TAMANO_PCT', 'SPREAD_MAX_PCT'] });
  const f = { symbol: 'META', tipo: 'CALL', accion: 'compra', strike: 737.5, expiracion: '2026-10-12', cantidad: 1, priceType: 'LIMIT', limitPrice: 2.5, orderTerm: 'DAY' };
  const avOk = A.avisosOrden(f, { plan: A.PLANES.PLAN_35, rango: { lo: 104, hi: 208 } });
  assert(avOk.some(a => /FUERA del rango óptimo \$104–\$208/.test(a)), 'avisosOrden: con un rango válido la prima de $250 avisa FUERA del rango $104–$208');
  const avInv = A.avisosOrden(f, { plan: A.PLANES.PLAN_35, rango: { lo: 208, hi: 104 } });
  assert(!avInv.some(a => /rango/.test(a)), 'avisosOrden: con el rango invertido no hay aviso de rango (ni «$208–$104»)', JSON.stringify(avInv));
  const avNeg = A.avisosOrden({ ...f, limitPrice: 9 }, { plan: A.PLANES.PLAN_35, rango: { lo: -100, hi: 50 } });
  assert(!avNeg.some(a => /\$-100/.test(a)), 'avisosOrden: con un negativo tampoco se pinta «$-100–$50»', JSON.stringify(avNeg));

  const E = construir(['enRangoCadena'].concat(RV));
  const o = { bid: 0.5, ask: 0.6 };   // mid 0.55 → $55 por contrato
  igual(E.enRangoCadena(o, { lo: 40, hi: 80 }), 'ok', 'enRangoCadena: $55 en un rango 40–80 → en rango (como siempre)');
  igual(E.enRangoCadena(o, { lo: -50, hi: 100 }), null, 'enRangoCadena: con lo negativo no se marca nada (antes media cadena salía «en rango»)');
  igual(E.enRangoCadena(o, { lo: 0, hi: 60 }), null, 'enRangoCadena: con lo = 0 tampoco');
  igual(E.enRangoCadena(o, { lo: 208, hi: 104 }), null, 'enRangoCadena: invertido → nada que marcar');
  assert(/rangoValido\(rango\.lo, rango\.hi\)/.test(extraer('pintarCadena')) && /rango óptimo: rango inválido/.test(extraer('pintarCadena')), 'la leyenda de la cadena (pintarCadena) valida el rango y, si no vale, dice «rango óptimo: rango inválido»');
}

// ════════════════ 5. formulario de orden: textoRangoOrden (v75: la tabla manda, el método es la referencia) ════════════════
{
  const TR = construir(['textoRangoOrden', 'bandaDelDia'].concat(RV, V76), { esc, fmtFechaNY }, { consts: ['RANGOS_TABLA', 'RANGOS_TABLA_ANALISIS', 'DIAS_ES'] });
  const ra = { lo: 208, hi: 104, lado: 'call', fecha: '2026-10-12', exp: '2026-10-16', dia_tipo: 'canonico' };
  const hA = TR.textoRangoOrden('META', { lo: 150, hi: 210, fuente: 'tabla', academia: ra, delta: null }, TR.RANGOS_TABLA.META, 1);
  assert(/Método de la academia \(ejercicio de las 11:45\): rango inválido/.test(hA) && !/\$208–\$104/.test(hA) && !/\$104–\$208/.test(hA), 'academia invertida: «rango inválido», ni «$208–$104» ni un orden inventado', hA);
  assert(/^<b style="color:var\(--oro\)">Rango óptimo \$150–\$210<\/b> por contrato · tabla de la academia \(análisis del 19 may\)/.test(hA), '(v75) y PRIMERO la tabla de la academia (válida), que manda, con la fecha de su análisis', hA);
  assert(/Hoy martes: parte baja \$150–\$170 · tolerancia \$145–\$220/.test(hA), '(v75) con la parte del día (martes: baja) y la tolerancia', hA);
  assert(!/Investep/.test(hA), '(v75) en pantalla se dice «academia», no el nombre de la academia');
  const raOk = { ...ra, lo: 150, hi: 205, elegidos: [{ strike: 740, ask: 152, pct: 310 }, { strike: 745, ask: 204, pct: 280 }] };
  const hOk = TR.textoRangoOrden('META', { lo: 150, hi: 210, fuente: 'tabla', academia: raOk, delta: null }, TR.RANGOS_TABLA.META, 1);
  assert(/Rango óptimo \$150–\$210<\/b> por contrato · tabla de la academia/.test(hOk) && hOk.indexOf('tabla de la academia') < hOk.indexOf('Método de la academia'), '(v75) academia válida y tabla: la tabla primero', hOk);
  assert(/<br>Método de la academia \(ejercicio de las 11:45\): \$150–\$205 · con CALLs del 12 oct · exp 10-16 · más valorizados: 740 \(\$152, \+310%\) y 745 \(\$204, \+280%\)/.test(hOk) && !/Rango óptimo \$150–\$205/.test(hOk),
    '(v75) y el método de la academia DESPUÉS, como referencia (con sus contratos más valorizados), sin ser «Rango óptimo»', hOk);
  const hF = TR.textoRangoOrden('META', { lo: 150, hi: 210, fuente: 'tabla', academia: { ...raOk, dia_tipo: 'fuerte', mov_pct: 3.2 }, delta: null }, TR.RANGOS_TABLA.META, 1);
  assert(/Método de la academia \(día fuerte, \+3\.2%\): \$150–\$205/.test(hF), '(v75) el ejercicio del día fuerte lo dice («día fuerte, +3.2%»), no «11:45»', hF);
  const hZ = TR.textoRangoOrden('ZZZ', { lo: 150, hi: 205, fuente: 'academia', academia: raOk, delta: null }, null, 1);
  assert(/^<b style="color:var\(--oro\)">Rango óptimo \$150–\$205<\/b> por contrato · método de la academia \(ejercicio de las 11:45\)/.test(hZ) && /ZZZ no está en la tabla de rangos de la academia/.test(hZ), '(v75) sin tabla del símbolo manda el método, como antes, y se dice que no está en la tabla', hZ);
  const hZi = TR.textoRangoOrden('ZZZ', { lo: 208, hi: 104, fuente: 'academia', academia: ra, delta: null }, null, 1);
  assert(/método de la academia · rango inválido/.test(hZi) && !/\$208/.test(hZi), 'sin tabla y con el método invertido: «rango inválido»', hZi);
  const hD = TR.textoRangoOrden('META', { lo: 150, hi: 205, fuente: 'academia', academia: raOk, delta: { lo: 208, hi: 104, exp: '2026-10-12' } }, null, 1);
  assert(/Referencia por delta 0\.15–0\.30: rango inválido/.test(hD) && !/\$208/.test(hD), 'la referencia por delta invertida: «rango inválido», sin números', hD);
  const hT = TR.textoRangoOrden('ZZZ', { lo: 1, hi: 2, fuente: 'delta', academia: null, delta: { lo: 1, hi: 2 } }, [0, 0, 0, 0, '2026-05-19'], 1);
  assert(/tabla de la academia · rango inválido/.test(hT) && !/\$0–\$0/.test(hT), 'una fila de la tabla con 0–0: «rango inválido» (y no manda)', hT);
  const hS = TR.textoRangoOrden('META', { lo: 150, hi: 210, fuente: 'tabla', academia: null, delta: null }, TR.RANGOS_TABLA.META, 1);
  assert(!/Referencia por delta/.test(hS) && /Método de la academia \(ejercicio de las 11:45\): el worker aún no lo calculó para META/.test(hS), '(v75) tabla sin delta: los números de la tabla NO salen otra vez como «Referencia por delta»; el método, «aún no lo calculó»', hS);
  const hV = TR.textoRangoOrden('NVDA', null, TR.RANGOS_TABLA.NVDA, 3);
  assert(/Rango óptimo \$80–\$170<\/b> por contrato · tabla de la academia \(análisis del 17 feb\) · <span style="color:var\(--rojo\)">tabla vieja: 2026-02-17<\/span>/.test(hV), '(v75) NVDA: la fila es anterior al análisis del grueso de la tabla: «tabla vieja: 2026-02-17»', hV);
  assert(/Hoy jueves: parte alta \$140–\$170/.test(hV), 'jueves: la parte alta', hV);
  const hTs = TR.textoRangoOrden('TSLA', null, TR.RANGOS_TABLA.TSLA, 6);
  assert(/Rango óptimo \$100–\$250<\/b> por contrato · tabla de la academia \(análisis del 19 may\)<br>Próxima sesión, lunes: parte baja \$100–\$150/.test(hTs) && !/tabla vieja/.test(hTs), '(v75) TSLA $100–$250; en domingo, la parte de la próxima sesión (lunes, baja)', hTs);
}

// ════════════════ 5b. v75 (spec77 A4) · componerRango: tabla → método → delta ════════════════
{
  const K = construir(['componerRango', 'semaforoRango', 'textoRangoTarjeta'].concat(RV, V76), { esc }, { consts: ['RANGOS_TABLA'] });
  const rv = { lo: 100, hi: 233, exp: '2026-12-14', spot: 410 }, metodo = { lo: 20, hi: 30, lado: 'call', fecha: '2026-12-11' };
  const t = K.componerRango(rv, metodo, K.RANGOS_TABLA.TSLA);
  igual([t.fuente, t.lo, t.hi], ['tabla', 100, 250], 'TSLA: con tabla, manda la tabla ($100–$250) sobre el método ($20–$30)');
  assert(t.academia === metodo && t.delta === rv && t.exp === '2026-12-14', 'el método queda como referencia (academia) y el delta en delta (con su exp)');
  const m = K.componerRango(rv, metodo, null);
  igual([m.fuente, m.lo, m.hi, m.academia === metodo], ['academia', 20, 30, true], 'sin tabla del símbolo, manda el método');
  const d = K.componerRango(rv, null, null);
  igual([d.fuente, d.lo, d.hi, d.academia, d.delta === rv], ['delta', 100, 233, null, true], 'sin tabla ni método, el delta');
  igual(K.componerRango(null, null, null), null, 'sin nada, null');
  const ti = K.componerRango(rv, metodo, [250, 100, 90, 250, '2026-05-19']);
  igual([ti.fuente, ti.lo, ti.hi], ['academia', 20, 30], 'una tabla que no vale (invertida) no manda: pasa al método');
  igual(K.componerRango(rv, null, [0, 0, 0, 0, '2026-05-19']).fuente, 'delta', 'tabla 0–0 y sin método: el delta');
  igual(K.componerRango(rv, null, [null, 250]).fuente, 'delta', 'tabla con un hueco: no manda');
  const sinRv = K.componerRango(null, metodo, K.RANGOS_TABLA.TSLA);
  igual([sinRv.fuente, sinRv.lo, sinRv.hi, sinRv.delta], ['tabla', 100, 250, null], 'tabla sin delta: lo/hi de la tabla y delta null');
  igual([K.semaforoRango(1.85, t), K.semaforoRango(1.85, m)], ['ok', 'alto'], 'el semáforo del formulario hereda el cambio: una prima de $185 en TSLA está «dentro» (con el método de $20–$30 salía «FUERA»)');
  assert(/\$100–\$250/.test(K.textoRangoTarjeta({ rango_vivo: rv, rango_academia: metodo }, 'TSLA')) && /tabla academia/.test(K.textoRangoTarjeta({ rango_vivo: rv, rango_academia: metodo }, 'TSLA')), 'la tarjeta del ticker de TSLA dice $100–$250 · tabla academia');
  assert(/rangoValido\(tabla\[0\], tabla\[1\]\)/.test(extraer('componerRango')), 'componerRango valida la tabla con rangoValido');
  // todos los que componen el rango lo hacen con la misma función (y heredan el orden nuevo)
  // v76 (spec78): la fila de la tabla, con filaTablaRango (SPXW = SPX)
  igual((FUENTE.match(/componerRango\(p\.rango_vivo \|\| null, p\.rango_academia \|\| null, filaTablaRango\([a-z.]+\)\)/g) || []).length, 2, 'tarjeta del ticker y contexto de la orden: componerRango(rango_vivo, rango_academia, filaTablaRango(símbolo))');
  // v76 (rev jueces): el fill compone SOLO con fila del worker (sin ella, «sin dato» como en v75); la tabla con filaTablaRango
  assert(/rango = data && data\.payload\s*\?\s*componerRango\(data\.payload\.rango_vivo \|\| null, data\.payload\.rango_academia \|\| null, filaTablaRango\(sym\.value\)\)\s*:\s*null;/.test(extraer('abrirFill')), 'y el registro del fill (con fila del worker; sin ella «sin dato», como en v75)');
  assert(!/fuente === 'tabla'|fuente === 'academia'/.test(extraer('textoRangoOrden')), 'el formulario de orden decide qué manda por la fila de la tabla (no por la fuente que traiga el contexto, que puede faltar)');
}

// ════════════════ 5c. v75 (spec77 A3) · Orden lista: la prima del límite frente a la tabla y a la parte del día ════════════════
{
  const O = construir(['rangoOrdenLista', 'textoRangoOrdenLista', 'textoRangoOrdenListaCorto', 'bandaDelDia', 'calcNum'].concat(RV), {}, { consts: ['RANGOS_TABLA'] });
  const T = O.RANGOS_TABLA.TSLA;
  const r = O.rangoOrdenLista(1.85, T, 3);   // jueves: alta $200–$250
  igual(r, { prima: 185, lo: 100, hi: 250, dentro: true, parte: 'alta', banda: [200, 250], enParte: false, finde: false }, 'límite 1.85 el jueves: $185, dentro del rango, fuera de la parte alta');
  igual(O.textoRangoOrdenLista(r), 'Prima $185 por contrato: dentro del rango de la academia ($100–$250), fuera de la parte de hoy (alta, $200–$250)', 'el texto: dentro del rango, fuera de la parte de hoy');
  igual(O.textoRangoOrdenLista(O.rangoOrdenLista('2,10', T, 4)), 'Prima $210 por contrato: dentro del rango de la academia ($100–$250) y de la parte de hoy (alta, $200–$250)', 'con coma decimal (2,10) el viernes: dentro de los dos');
  igual(O.textoRangoOrdenLista(O.rangoOrdenLista(3, T, 4)), 'Prima $300 por contrato: fuera del rango de la academia ($100–$250) y de la parte de hoy (alta, $200–$250)', 'fuera del rango');
  igual([O.rangoOrdenLista(1, T, 0).dentro, O.rangoOrdenLista(1, T, 0).enParte, O.rangoOrdenLista(2.5, T, 3).dentro, O.rangoOrdenLista(2.5, T, 3).enParte, O.rangoOrdenLista(2.51, T, 3).dentro, O.rangoOrdenLista(0.99, T, 0).dentro],
    [true, true, true, true, false, false], 'bordes incluidos: $100 y $250 dentro (y en su parte); $251 y $99 fuera');
  igual(O.rangoOrdenLista(1.5, T, 2).enParte && O.rangoOrdenLista(1.5, T, 0).enParte, true, '$150 es borde de la parte baja y de la media: está en las dos');
  igual(O.textoRangoOrdenLista(O.rangoOrdenLista(1.855, T, 1)), 'Prima $185.50 por contrato: dentro del rango de la academia ($100–$250), fuera de la parte de hoy (baja, $100–$150)', 'una prima con centavos: $185.50');
  const f = O.rangoOrdenLista(1.2, T, 6);
  igual([f.finde, f.parte, f.enParte], [true, 'baja', true], 'domingo: la parte del lunes (baja)');
  assert(/la parte de la próxima sesión \(baja, \$100–\$150\)/.test(O.textoRangoOrdenLista(f)), 'y lo dice: «la parte de la próxima sesión»');
  igual([O.rangoOrdenLista(1.85, null, 3), O.rangoOrdenLista(0, T, 3), O.rangoOrdenLista('x', T, 3), O.rangoOrdenLista(1.85, [250, 100], 3)], [null, null, null, null], 'sin tabla, sin límite > 0 o con una tabla que no vale: null');
  igual([O.textoRangoOrdenLista(null), O.textoRangoOrdenLista({ prima: 185, lo: 250, hi: 100, banda: [0, 0] })], ['', ''], 'sin dato (o con un rango que no vale): nada');
  assert(!/recomiend|deberías|conviene|compra|vende/i.test(O.textoRangoOrdenLista(r) + O.textoRangoOrdenLista(O.rangoOrdenLista(3, T, 4))), 'solo describe: no dice qué hacer');
  // v75 (rev jueces): filas cuyos tercios NO son enteros (AAPL 35–90, SPX 400–600, QQQ 35–55): la parte del día se decide con
  // los MISMOS dólares enteros que se pintan; antes la misma frase decía «fuera de la parte (media, $53–$72)» con una prima de $53
  const TB = O.RANGOS_TABLA;
  igual(O.rangoOrdenLista(0.53, TB.AAPL, 2).banda, [53, 72], 'AAPL el miércoles: la parte media en dólares enteros ($53.33–$71.67 → $53–$72)');
  igual(O.textoRangoOrdenLista(O.rangoOrdenLista(0.53, TB.AAPL, 2)), 'Prima $53 por contrato: dentro del rango de la academia ($35–$90) y de la parte de hoy (media, $53–$72)', 'AAPL $53 el miércoles: dentro de la parte que se pinta ($53–$72)');
  igual(O.textoRangoOrdenLista(O.rangoOrdenLista(0.72, TB.AAPL, 2)), 'Prima $72 por contrato: dentro del rango de la academia ($35–$90) y de la parte de hoy (media, $53–$72)', 'AAPL $72 el miércoles: también (borde)');
  igual(O.textoRangoOrdenLista(O.rangoOrdenLista(0.73, TB.AAPL, 2)), 'Prima $73 por contrato: dentro del rango de la academia ($35–$90), fuera de la parte de hoy (media, $53–$72)', 'AAPL $73 el miércoles: fuera de la parte (control)');
  igual([O.rangoOrdenLista(4.67, TB.SPX, 0).enParte, O.rangoOrdenLista(5.33, TB.SPX, 3).enParte, O.rangoOrdenLista(0.42, TB.QQQ, 1).enParte, O.rangoOrdenLista(4.68, TB.SPX, 0).enParte],
    [true, true, true, false], 'SPX $467 el lunes ($400–$467), SPX $533 el jueves ($533–$600) y QQQ $42 el martes ($35–$42): dentro de la parte que se pinta; SPX $468 el lunes, fuera');
  const frases = [[0.53, 'AAPL', 2], [0.72, 'AAPL', 2], [4.67, 'SPX', 0], [5.33, 'SPX', 3], [0.42, 'QQQ', 1]].map(([l, sym, d]) => O.textoRangoOrdenLista(O.rangoOrdenLista(l, TB[sym], d)));
  const contradice = frases.filter(f => { const m = /Prima \$(\d+) por contrato: .*fuera de la parte de hoy \(\w+, \$(\d+)–\$(\d+)\)/.exec(f); return m && Number(m[1]) >= Number(m[2]) && Number(m[1]) <= Number(m[3]); });
  igual(contradice, [], 'ninguna frase dice «fuera de la parte» con una prima que cae entre los dólares que pinta');
  // v75 (rev jueces): la versión CORTA, para la tarjeta flotante de la señal (detrás de la «Orden lista» corta)
  igual([O.textoRangoOrdenListaCorto(O.rangoOrdenLista(1.85, T, 3)), O.textoRangoOrdenListaCorto(O.rangoOrdenLista(2.1, T, 4)), O.textoRangoOrdenListaCorto(O.rangoOrdenLista(3, T, 4)),
    O.textoRangoOrdenListaCorto(O.rangoOrdenLista(1.2, T, 6)), O.textoRangoOrdenListaCorto(O.rangoOrdenLista(1.855, T, 1))],
  ['prima $185: dentro del rango de la academia, fuera de la parte de hoy', 'prima $210: dentro del rango de la academia y de la parte de hoy', 'prima $300: fuera del rango de la academia',
    'prima $120: dentro del rango de la academia y de la parte de la próxima sesión', 'prima $185.50: dentro del rango de la academia, fuera de la parte de hoy'],
  'la línea corta: dentro / fuera del rango y de la parte (de hoy o de la próxima sesión), sin los $ del rango');
  igual([O.textoRangoOrdenListaCorto(null), O.textoRangoOrdenListaCorto({ prima: 185, lo: 250, hi: 100, banda: [0, 0] })], ['', ''], 'la corta, sin dato: nada');
  assert(!/recomiend|deberías|conviene|compra|vende/i.test(O.textoRangoOrdenListaCorto(r)), 'la corta tampoco dice qué hacer');
  assert(/textoRangoOrdenListaCorto\(k\.rango\)/.test(extraer('olCortaDeSenal')) && /t \+ \(rg \? ' · ' \+ rg : ''\)/.test(extraer('olCortaDeSenal')), 'la tarjeta flotante (olCortaDeSenal) la añade detrás de la Orden lista corta');
}

// ════════════════ 5d. v75 (rev jueces) · el contexto del formulario de orden: la tabla también sin fila en ticker_estado ════════════════
{
  const X = construir(['spreadAlto', 'rangosContextoOrden', 'componerRango', 'avisosOrden', 'semaforoRango', 'requiereOverride', 'enRangoCadena'].concat(RV, V76, V76S), { usd: C.usd },
    { consts: ['RANGOS_TABLA', 'PLANES', 'TICKERS', 'OPS_SEMANA', 'TAMANO_PCT', 'SPREAD_MAX_PCT'] });
  const est = [{ symbol: 'TSLA', payload: { rango_vivo: { lo: 100, hi: 233, exp: '2026-12-14' }, rango_academia: { lo: 20, hi: 30 } } }, { symbol: 'MERCADO', payload: {} }, { symbol: 'ZZZ', payload: { rango_vivo: { lo: 10, hi: 20 } } }];
  const rg = X.rangosContextoOrden(est);
  igual([rg.TSLA.fuente, rg.TSLA.lo, rg.TSLA.hi, rg.TSLA.exp, rg.TSLA.academia.lo], ['tabla', 100, 250, '2026-12-14', 20], 'con fila: lo de siempre (componerRango: la tabla manda, el método y el delta de referencia)');
  igual([rg.ZZZ.fuente, rg.ZZZ.lo, rg.ZZZ.hi, rg.MERCADO], ['delta', 10, 20, null], 'una fila sin tabla: su delta; MERCADO, nada (como antes)');
  igual([rg.AMD && rg.AMD.fuente, rg.AMD && rg.AMD.lo, rg.AMD && rg.AMD.hi, rg.AMD && rg.AMD.academia, rg.AMD && rg.AMD.delta], ['tabla', 150, 235, null, null],
    'AMD está en la tabla de la academia y el worker no lo vigila (sin fila en ticker_estado): su rango es la tabla sola ($150–$235)');
  igual(Object.keys(X.RANGOS_TABLA).filter(k => !rg[k]), [], 'todos los símbolos de la tabla tienen rango en el contexto');
  const f = { symbol: 'AMD', tipo: 'CALL', accion: 'compra', strike: 160, expiracion: '2026-12-18', cantidad: 1, priceType: 'LIMIT', limitPrice: 3, orderTerm: 'DAY' };
  assert(X.avisosOrden(f, { plan: X.PLANES.PLAN_35, rango: rg[f.symbol] || null }).some(a => /Prima \$300 FUERA del rango óptimo \$150–\$235/.test(a)),
    'AMD CALL a 3.00 ($300): el formulario ya avisa «FUERA del rango óptimo $150–$235», el mismo rango que pinta #oRango (antes, sin fila, no avisaba)');
  igual([X.semaforoRango(3, rg.AMD), X.semaforoRango(1.9, rg.AMD)], ['alto', 'ok'], 'y el semáforo del preview (_mz → posiciones.fuera_de_rango) la aplica: $300 FUERA, $190 dentro');
  igual(X.enRangoCadena({ bid: 1.8, ask: 2 }, rg.AMD), 'ok', 'y las marcas «en rango» de la cadena');
  igual(X.rangosContextoOrden(null).TSLA.fuente, 'tabla', 'sin ticker_estado (lectura vacía): la tabla igual');
  assert(/const rangos = rangosContextoOrden\(est\);/.test(extraer('cargarCtxOrden')), 'cargarCtxOrden arma _ord.ctx.rangos con rangosContextoOrden');
}

// ════════════════ 6. hlinesLista: mínimo–máximo de ayer y bajo–alto del target ════════════════
{
  // v67: hlinesLista nombra las líneas como el gráfico (nivelesChart, muestraLinea, la paleta CHART_COL)
  const v67 = tiene('nivelesChart') ? ['nivelesChart', 'muestraLinea'] : [];
  const CH = construir(['hlinesLista', 'techoPisoProximos', 'fmtFechaNY'].concat(RV, v67), { esc, haceCuanto }, { consts: ['decDe'].concat(v67.length ? ['CHART_COL'] : []) });
  const nv = { spot: 100, cierre_ayer: 99.5, max_ayer: 98, min_ayer: 101 };   // invertido
  const h = CH.hlinesLista({ niveles: nv }, { target: 115, target_alto: 105, target_bajo: 125, fuente: 'finviz' }, 2);
  assert(/cierre (de )?ayer \$?99\.50/.test(h) && /ayer: rango inválido/.test(h) && !/101\.00–98\.00/.test(h), 'el mínimo–máximo de ayer invertido no se pinta: «ayer: rango inválido»', h);
  assert(/target (analistas )?\$?115\.00/.test(h) && /bajo–alto: rango inválido/.test(h) && !/125\.00–105\.00/.test(h), 'el bajo–alto del target invertido tampoco (el target sí)', h);
  const ok = CH.hlinesLista({ niveles: { ...nv, max_ayer: 101, min_ayer: 98 } }, { target: 115, target_alto: 125, target_bajo: 105 }, 2);
  assert(/ayer 98\.00–101\.00/.test(ok) && /105\.00–125\.00/.test(ok), 'válidos: como siempre');
  const medio = CH.hlinesLista({ niveles: { ...nv, max_ayer: 101, min_ayer: null } }, { target: 115, target_alto: 125 }, 2);
  assert(/ayer —–101\.00/.test(medio) && /—–125\.00/.test(medio), 'con un solo extremo, el otro es «—» (como siempre: falta, no es inválido)', medio);
}

// ════════════════ 7. barrido: toda función que pinta un lo–hi valida ════════════════
{
  const nombres = [...FUENTE.matchAll(/^(?:async )?function (\w+)\s*\(/gm)].map(m => m[1]);
  const pintan = [];
  for (const n of nombres) {
    let b; try { b = extraer(n); } catch (_) { continue; }
    if (/\.(lo|hi)\b|rango\[0\]|r\[0\]/.test(b) && /–/.test(b)) pintan.push(n);
  }
  const sin = pintan.filter(n => !/rangoValido\(|semaforoRango\(/.test(extraer(n)));
  assert(pintan.length >= 7, 'el barrido encuentra las funciones que pintan un rango (' + pintan.join(', ') + ')');
  igual(sin, [], 'TODAS validan con rangoValido (o con semaforoRango, que lo usa)');
  assert(/function semaforoRango[\s\S]*?rangoValido\(rango\.lo, rango\.hi\)/.test(extraer('semaforoRango')), 'semaforoRango usa rangoValido');
}

C.resumen();
