#!/usr/bin/env node
/* Pruebas de la actualización sola de la PWA (v47+): VERSION_APP desde el ?v= del
   script, versionPublicada, buscarVersionNueva (no-store, solo una versión MAYOR)
   y recargarSiSePuede (espera mientras haya un cuadro abierto o un corte en curso).
   v66 (A1 «no lo veo publicado», spec68 2026-10-31): se pregunta al arrancar, cada 5 min con la Mesa a la vista, en
   visibilitychange, focus, online y pageshow (bfcache) con un mínimo de 15 s entre respuestas; no se recarga con un cuadro,
   una salida o una orden en vuelo ni con un campo de texto enfocado con algo escrito, y entonces lo dice una franja con
   «Actualizar ahora» y la marca «vNN → vMM» junto a la fecha; como mucho 1 recarga por versión cada 10 min
   (sessionStorage) y a la segunda se pide al SW que se actualice («Cierra y vuelve a abrir la Mesa para la vNN»);
   ⚙ Tu cuenta dice la versión (de VERSION_APP) y cuándo se cargó; sw.js v55: navegación e index.html con no-cache y
   sin guardar lo pedido con no-store (se ejecuta sw.js en un contexto de juguete).
   rev68 (revisor de A1): una orden enviada o una cancelación en vuelo frena la recarga aunque el formulario ya se haya
   cerrado («Cancelar» con el POST en vuelo) o no haya formulario (cancelar desde la lista del Copiloto) — 4b; y la
   recarga ya decidida (700 ms) vuelve a mirar al dispararse: un corte o la GTC automática que empiezan en el hueco — 4c;
   la franja aparta el cuadro abierto (body.con-vernueva) y no ofrece «Actualizar ahora» sobre el formulario de una orden — 4d.
   v82 («Tienes que hacer que me salga un mensaje para actualizarla cuando hay versiones actualizadas», Andrés 2026-12-21):
   con la app abierta YA NO se recarga sola nunca (3, 4b); sale un AVISO fijo arriba «Hay una versión nueva de la Mesa (v82).
   Tienes la v81.» con «Actualizar» y ✕ (4a, 4b), más visible y legible en el iPhone (4d, CSS); ✕ lo oculta y vuelve a
   los 30 min, al volver a la app o con otra versión (4c); «Actualizar» pide al SW que se actualice (tope 1,5 s) y recarga,
   con las reglas de siempre: aunque haya un cuadro o texto, nunca con una salida o una orden esperando al bróker ni sobre el
   formulario de una orden — lo dice (4e, 4b) — y vuelve a mirar al dispararse (4f, 4c); «Cierra y vuelve a abrir la Mesa
   para la vNN» si tras recargar sigue la vieja (4g); «Mesa actualizada a la vNN» tras actualizar (4h).
   v82 (juez): el aviso es una barra fija ARRIBA DEL TODO y la página entera baja su alto (no tapa la cabecera de 130 px ni la
   primera tarjeta); con la página desplazada se compensa (nada salta bajo el dedo); se vuelve a medir al girar / estrechar
   (resize + ResizeObserver); un toque en «Actualizar» en los 0,8 s después de salir no cuenta; ⚙ Tu cuenta lleva su propio
   «Actualizar a la vNN» (tras ✕ no había dónde tocar) — 4i y CSS de 4d.
   Funciones REALES del fuente con dependencias falsas (casa_pruebas.js).
   Uso: node test_version.js mesa-2-app/app/main.js */
'use strict';
const fs = require('fs');
const path = require('path');
const C = require(path.join(__dirname, 'casa_pruebas.js'))(process.argv[2], 'test_version.js');
const { FUENTE, assert, igual, construir, nodo } = C;

// ════════════════ 1. VERSION_APP: el ?v= con que index.html cargó main.js ════════════════
const ver = (script) => construir([], { document: script }, { consts: ['VERSION_APP'] }).VERSION_APP;
igual(ver({ currentScript: { src: './app/main.js?v=51' } }), 51, 'main.js?v=51 → 51');
igual(ver({ currentScript: { src: 'https://avaldano2211.github.io/mesa-2/app/main.js?x=1&v=7' } }), 7, 'el v puede ir detrás de otro parámetro (&v=)');
igual(ver({ currentScript: { src: './app/main.js' } }), 0, 'sin ?v= → 0 (y con 0 la app no busca versiones: no sabe cuál corre)');
igual(ver({ currentScript: null }), 0, 'sin currentScript (script cargado a mano) → 0');
igual(ver({ get currentScript() { throw new Error('no'); } }), 0, 'si el navegador revienta al leerlo → 0, sin tumbar la carga');
igual(ver({ currentScript: { src: './app/main.js?v=abc' } }), 0, 'un v que no es número → 0');

// ════════════════ 2. versionPublicada: lo que dice el index.html publicado ════════════════
{
  const V = construir(['versionPublicada']);
  igual(V.versionPublicada('<script src="./config.js?v=52"></script>\n<script src="./app/main.js?v=52"></script>'), 52, 'lee el ?v= de app/main.js del HTML');
  igual(V.versionPublicada('<script src="./app/main.js?v=53">'), 53, 'con solo la línea de main.js también');
  igual(V.versionPublicada('<script src="./config.js?v=52">'), 0, 'el ?v= de config.js NO cuenta: manda el de main.js');
  igual(V.versionPublicada('<html>sin scripts</html>'), 0, 'sin main.js → 0');
  igual([V.versionPublicada(null), V.versionPublicada(''), V.versionPublicada(undefined)], [0, 0, 0], 'sin HTML → 0');
  igual(V.versionPublicada('app/main.js?v=abc'), 0, 'v no numérico → 0');
}

// ════════════════ 3. buscarVersionNueva: no-store, una sola vez a la vez, SOLO mayor, mínimo de 15 s ════════════════
// v82: lo que encuentra se AVISA (avisarVersionNueva); ya no se recarga sola
const tiene = (n) => { try { C.extraer(n); return true; } catch (_) { return false; } };
const ESTADO = "let _buscandoVersion = false, _versionPendiente = 0; const _verEstado = { ultima: 0, timer: 0, atascada: 0, oculta: 0, ocultaHasta: 0, recargando: 0 };";
function armarBusqueda(E) {
  E = Object.assign({ version: 51, ok: true, html: '<script src="./app/main.js?v=52">', lanzar: null, diferir: false }, E || {});
  const reg = { fetches: [], avisos: [], reloads: 0 };
  const M = construir(['buscarVersionNueva', 'versionPublicada'], {
    VERSION_APP: E.version,
    fetch: async (url, op) => {
      reg.fetches.push({ url, op });
      if (E.lanzar) throw new Error(E.lanzar);
      if (E.diferir) await E.diferir.promesa;
      return { ok: E.ok, text: async () => E.html };
    },
    avisarVersionNueva: () => reg.avisos.push(true),
    recargarSiSePuede: () => reg.reloads++,          // (la de antes de la v82: si se llamara, sería una recarga sola)
    location: { reload: () => reg.reloads++ },
  }, { consts: ['VERSION_MIN_MS'].filter(C.existeConst), prefijo: ESTADO, sufijo: 'function __pendiente() { return _versionPendiente; } function __buscando() { return _buscandoVersion; } function __estado() { return _verEstado; }', extras: ['__pendiente', '__buscando', '__estado'] });
  return { M, reg, E };
}
(async () => {
  {
    const { M, reg } = armarBusqueda();
    await M.buscarVersionNueva();
    igual(reg.fetches.length, 1, 'se pide el index.html publicado');
    assert(/^\.\/index\.html\?nv=\d+$/.test(reg.fetches[0].url), 'con un parámetro nv= distinto cada vez (rompe la caché del navegador)', reg.fetches[0].url);
    igual(reg.fetches[0].op.cache, 'no-store', 'y con cache: no-store (el service worker no puede servir un index viejo)');
    igual([reg.avisos.length, reg.reloads, M.__pendiente()], [1, 0, 52], '(v82) publicada 52 > corre 51: queda pendiente y sale el AVISO; NO se recarga sola');
    igual(M.__buscando(), false, 'la bandera de búsqueda se suelta al terminar');
    // v66: focus + pageshow + visibilitychange llegan juntos al volver: una sola pregunta en 15 s
    await M.buscarVersionNueva(); await M.buscarVersionNueva();
    igual(reg.fetches.length, 1, '(v66) otra pregunta antes de 15 s de una respuesta buena no sale (al volver llegan tres eventos juntos)');
    M.__estado().ultima = Date.now() - 16000;
    await M.buscarVersionNueva();
    igual(reg.fetches.length, 2, '(v66) pasados 15 s vuelve a preguntar');
    igual([reg.avisos.length, reg.reloads], [2, 0], '(v82) y si sigue pendiente, el aviso se vuelve a pedir (sale otra vez si se cerró hace más de 30 min), nunca una recarga');
    igual(C.existeConst('VERSION_MIN_MS') && C.extraerConst('VERSION_MIN_MS'), 'const VERSION_MIN_MS = 15000;', '(v66) el mínimo es de 15 s');
  }
  { const { M, reg } = armarBusqueda({ html: '<script src="./app/main.js?v=51">' }); await M.buscarVersionNueva(); igual([reg.avisos.length, M.__pendiente()], [0, 0], 'la misma versión: nada que hacer'); }
  { const { M, reg } = armarBusqueda({ html: '<script src="./app/main.js?v=50">' }); await M.buscarVersionNueva(); igual(reg.avisos.length, 0, 'una publicada MENOR (rollback o caché rara) no avisa: solo mayor'); }
  { const { M, reg } = armarBusqueda({ html: '<html>sin scripts</html>' }); await M.buscarVersionNueva(); igual(reg.avisos.length, 0, 'un index.html sin main.js (0) no avisa'); }
  {
    const { M, reg, E } = armarBusqueda({ ok: false });
    await M.buscarVersionNueva(); igual(reg.avisos.length, 0, 'una respuesta no ok (404/500 de Pages) no avisa'); igual(M.__buscando(), false, 'y suelta la bandera');
    E.ok = true; await M.buscarVersionNueva();
    igual([reg.fetches.length, reg.avisos.length], [2, 1], '(v66) una respuesta mala no cuenta para el mínimo de 15 s: la siguiente ocasión pregunta ya');
  }
  {
    const { M, reg, E } = armarBusqueda({ lanzar: 'sin red' });
    await M.buscarVersionNueva();
    igual([reg.avisos.length, M.__buscando()], [0, false], 'sin red: no revienta, no avisa y suelta la bandera');
    E.lanzar = null; await M.buscarVersionNueva();
    igual([reg.fetches.length, reg.avisos.length], [2, 1], 'en la siguiente ocasión vuelve a mirar y ya avisa');
  }
  { const { M, reg } = armarBusqueda({ version: 0 }); await M.buscarVersionNueva(); igual(reg.fetches.length, 0, 'con VERSION_APP 0 (no se sabe qué corre) ni se pregunta'); }
  {
    const d = C.diferido();
    const { M, reg } = armarBusqueda({ diferir: d });
    const p1 = M.buscarVersionNueva(), p2 = M.buscarVersionNueva();
    igual([reg.fetches.length, M.__buscando()], [1, true], 'dos búsquedas a la vez (arranque + visibilitychange) = UN fetch');
    d.resolver(); await p1; await p2;
    igual([reg.avisos.length, M.__buscando()], [1, false], 'y un solo aviso');
  }

  // ════════════════ 4. v82 · el AVISO de versión nueva: sale, no recarga sola, ✕ y vuelve, «Actualizar» ════════════════
  // «Tienes que hacer que me salga un mensaje para actualizarla cuando hay versiones actualizadas» (Andrés 2026-12-21).
  const AVISO = ['avisarVersionNueva', 'versionAlVolver', 'porQueNoActualizar', 'avisoVersionActualizada', 'motivoNoRecargar', 'campoConTexto', 'recargaYaIntentada',
    'anotarRecarga', 'pedirActualizarSW', 'franjaVersion', 'marcarFranjaVersion', 'pintarVersionCab', 'actualizarAhora', 'textoVersionApp', 'ocultarFranjaVersion'];
  // v82 (juez): las dos nuevas van aparte (sin ellas, el resto de la sección corre igual y cada hallazgo falla por su cuenta)
  const JUEZ = ['remedirFranjaVersion', 'botonActualizarCuenta'];
  const sesionFalsa = (inicial, rota) => {
    const alm = Object.assign({}, inicial || {});
    return { alm, getItem: (k) => { if (rota) throw new Error('bloqueado'); return k in alm ? alm[k] : null; }, setItem: (k, v) => { if (rota) throw new Error('bloqueado'); alm[k] = String(v); } };
  };
  function armarAviso(E) {
    E = Object.assign({ pendiente: 82, version: 81, modal: null, corte: false, venta: false, ord: null, escrituras: 0, activo: null, sesion: null, sesionRota: false,
      local: null, localRoto: false, sw: 'ok', altoFranja: 65, formOrden: false, scrollY: 0 }, E || {});
    const reg = { toasts: [], timers: [], reloads: 0, updates: 0, busquedas: 0, dom: {}, cab: { texto: '', oculto: true }, body: {}, vars: {}, scrolls: [], observados: [] };
    // v82 (juez): la vista empieza a 200 px de lo alto de la página y baja el alto del aviso con body.con-vernueva (el padding-top
    // del body); la ventana está desplazada scrollY px (scrollBy lo mueve)
    const win = { get scrollY() { return E.scrollY; }, scrollBy: (x, y) => { reg.scrolls.push(y); E.scrollY += y; } };
    reg.dom['#vista'] = { getBoundingClientRect: () => ({ top: 200 + (reg.body['con-vernueva'] ? parseInt(reg.vars['--vernueva-alto'] || '64', 10) : 0) - E.scrollY }) };
    if (E.formOrden) reg.dom['#modalOrden'] = { id: 'modalOrden' };   // rev68: el formulario de una orden abierto
    const ss = sesionFalsa(E.sesion, E.sesionRota), ls = sesionFalsa(E.local, E.localRoto);
    const verCab = { set textContent(t) { reg.cab.texto = t; }, get textContent() { return reg.cab.texto; }, classList: { toggle: (c, on) => { if (c === 'oculto') reg.cab.oculto = !!on; } } };
    const $ = (s) => (s === '#verCab' ? verCab : reg.dom[s] || null);
    const doc = {
      querySelector: (s) => (s === '.modal' ? E.modal : null),
      get activeElement() { return E.activo; },
      createElement: () => { const n = { innerHTML: '', id: '', className: '', attrs: {}, offsetHeight: E.altoFranja, setAttribute(k, v) { n.attrs[k] = v; }, remove() { delete reg.dom['#' + n.id]; } }; return n; },
      body: { appendChild: (n) => { reg.dom['#' + n.id] = n; }, classList: { toggle: (c, on) => { reg.body[c] = !!on; } } },
      documentElement: { style: { setProperty: (k, v) => { reg.vars[k] = v; } } },
    };
    const swDif = C.diferido(), corte = { enCurso: E.corte };
    const sw = E.sw === 'no' ? undefined : { getRegistration: () => { reg.updates++; return E.sw === 'cuelga' ? swDif.promesa : Promise.resolve({ update: () => Promise.resolve() }); } };
    const M = construir(AVISO.concat(JUEZ.filter(tiene)), {
      document: doc, $, esc: C.esc, VERSION_APP: E.version, VERSION_CARGADA_MS: Date.parse('2026-10-31T14:42:00Z'),
      _corte: corte, _venta: { enCurso: E.venta }, _ord: E.ord, _escriturasBroker: E.escrituras, toast: (t) => reg.toasts.push(t),
      setTimeout: (fn, ms) => { reg.timers.push({ fn, ms }); return reg.timers.length; },
      location: { reload: () => reg.reloads++ }, sessionStorage: ss, localStorage: ls, buscarVersionNueva: () => { reg.busquedas++; },
      navigator: { serviceWorker: sw }, window: win,
      ResizeObserver: function (fn) { this.observe = (n) => reg.observados.push({ n, fn }); },
      ymdNY: C.ymdNY, horaNY: (ms) => new Intl.DateTimeFormat('es', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms)),
      fechaCorta: (ymd) => Number(String(ymd).slice(8, 10)) + ' ' + ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'][Number(String(ymd).slice(5, 7)) - 1],
    }, { consts: ['VERSION_REAPARECE_MS', 'VERSION_RECARGA_TOPE_MS', 'VERSION_RECARGA_K', 'VERSION_RECARGA_VENTANA_MS', 'VERSION_VISTA_K', 'VERSION_TOQUE_MIN_MS'].filter(C.existeConst),
      prefijo: ESTADO.replace('_versionPendiente = 0', '_versionPendiente = ' + E.pendiente),
      sufijo: 'function __estado() { return _verEstado; } function __pend(v) { _versionPendiente = v; }', extras: ['__estado', '__pend'] });
    // v82 (juez): el aviso salió hace rato (pasó el 0,8 s en que un toque no cuenta)
    const viejo = () => { if (M.__estado().pintado) M.__estado().pintado -= 5000; };
    return { M, reg, E, ss, ls, swDif, corte, viejo };
  }
  const franja = (reg) => reg.dom['#verNueva'] ? reg.dom['#verNueva'].innerHTML : '';
  const AVISO_82 = '<span><b>Hay una versión nueva de la Mesa (v82).</b> Tienes la v81.</span><button type="button" onclick="MZ.actualizarAhora()">Actualizar</button>' +
    '<button type="button" class="vercerrar" onclick="MZ.ocultarFranjaVersion()" aria-label="Ocultar este aviso">✕</button>';
  const respirar3 = async () => { await C.respirar(); await C.respirar(); await C.respirar(); };
  if (!AVISO.every(tiene)) C.falla('(v82) faltan funciones del aviso de versión nueva: ' + AVISO.filter(n => !tiene(n)).join(', '));
  else {
    assert(!tiene('recargarSiSePuede') && !/recargarSiSePuede/.test(FUENTE), '(v82) ya no existe la recarga sola (recargarSiSePuede): solo «Actualizar» recarga');
    for (const n of ['buscarVersionNueva', 'avisarVersionNueva', 'versionAlVolver', 'franjaVersion', 'ocultarFranjaVersion']) {
      assert(!/location\.reload/.test(C.extraer(n)), '(v82) ' + n + ' no recarga nunca');
    }
    { const { M, reg } = armarAviso({ pendiente: 0 }); M.avisarVersionNueva(); igual([reg.timers.length, reg.toasts.length, reg.reloads, franja(reg), reg.cab.oculto], [0, 0, 0, '', true], 'sin versión pendiente no hay aviso'); }
    // (a) el aviso sale, con la versión que corre y la nueva
    {
      const { M, reg } = armarAviso();
      M.avisarVersionNueva();
      igual(franja(reg), AVISO_82, '(v82) hay versión nueva: sale el AVISO «Hay una versión nueva de la Mesa (v82). Tienes la v81.» con «Actualizar» y ✕');
      igual([reg.dom['#verNueva'].className, reg.dom['#verNueva'].attrs.role], ['vernueva', 'status'], '(v82) es el aviso fijo de arriba (.vernueva) y lo lee el lector de pantalla (role status)');
      igual([reg.cab.texto, reg.cab.oculto], ['v81 → v82', false], '(v66) y junto a la fecha de la cabecera sigue «v81 → v82»');
      igual([reg.reloads, reg.toasts.length, reg.timers.length], [0, 0, 0], '(v82) NO se recarga sola aunque no haya nada abierto (hasta la v81 se recargaba a los 700 ms)');
      igual([reg.body['con-vernueva'], reg.vars['--vernueva-alto']], [true, '65px'], '(rev68) con el aviso a la vista, el body lleva .con-vernueva y su alto (--vernueva-alto) para apartar un cuadro abierto');
      const nodo0 = reg.dom['#verNueva'];
      M.avisarVersionNueva(); M.avisarVersionNueva();
      igual([reg.dom['#verNueva'] === nodo0, franja(reg), reg.reloads, reg.timers.length], [true, AVISO_82, 0, 0], '(v82) cada pregunta de 5 min que la vuelve a encontrar deja el MISMO aviso (no se repinta ni apila esperas)');
      assert(/ · hay una nueva \(v82\): toca «Actualizar»$/.test(M.textoVersionApp()), '(v82) ⚙ Tu cuenta: «hay una nueva (v82): toca «Actualizar»» (ya no manda «al aviso de arriba»: tras ✕ no está)', M.textoVersionApp());
    }
    // (b) ninguna situación la recarga sola: ni libre, ni con cuadro, salida, orden o texto
    for (const [nombre, E] of [['nada abierto', {}], ['un cuadro abierto', { modal: {} }], ['un corte en curso', { corte: true }], ['una venta con cancelación', { venta: true }],
      ['una orden enviándose', { ord: { enviando: true }, modal: {} }], ['una escritura al bróker en vuelo', { escrituras: 1 }], ['texto a medias', { activo: { tagName: 'INPUT', type: 'text', value: 'x' } }],
      ['el formulario de una orden', { modal: {}, formOrden: true }]]) {
      const { M, reg } = armarAviso(E);
      M.avisarVersionNueva();
      for (const t of reg.timers.slice()) t.fn();
      await C.respirar();
      igual([reg.reloads, franja(reg)], [0, AVISO_82], '(v82) con ' + nombre + ': sale el mismo aviso con «Actualizar» y NO se recarga sola (ni a los 15 s)');
    }
    // (c) ✕: se oculta; vuelve a los 30 min, al volver a la app o con otra versión
    {
      const { M, reg } = armarAviso();
      M.avisarVersionNueva();
      M.ocultarFranjaVersion();
      igual([franja(reg), reg.cab.texto, reg.cab.oculto, reg.body['con-vernueva']], ['', 'v81 → v82', false, false], '(v82) ✕ oculta el aviso (el cuadro vuelve a su sitio); la marca de la cabecera sigue');
      igual(reg.timers.map(t => t.ms), [30 * 60000], '(v82) y programa su regreso a los 30 min');
      M.avisarVersionNueva(); M.avisarVersionNueva();
      igual(franja(reg), '', '(v82) las preguntas de cada 5 min no lo sacan antes de los 30 min');
      M.ocultarFranjaVersion();
      igual(reg.timers.length, 1, '(v82) cerrarlo otra vez no apila otro regreso');
      M.__estado().ocultaHasta = Date.now() - 1;    // pasaron los 30 min
      reg.timers[0].fn();
      igual([franja(reg), reg.reloads], [AVISO_82, 0], '(v82) a los 30 min, si sigue pendiente, VUELVE a salir (y sigue sin recargar)');
      igual(C.existeConst('VERSION_REAPARECE_MS') && C.extraerConst('VERSION_REAPARECE_MS').replace(/\s*\/\/.*$/, ''), 'const VERSION_REAPARECE_MS = 30 * 60000;', '(v82) el regreso es de 30 min');
    }
    {
      const { M, reg } = armarAviso();
      M.avisarVersionNueva(); M.ocultarFranjaVersion();
      M.versionAlVolver();
      igual([franja(reg), reg.busquedas], [AVISO_82, 1], '(v82) al VOLVER a la app (visibilitychange, focus, pageshow) el aviso cerrado vuelve a salir y se pregunta otra vez');
    }
    {
      const { M, reg } = armarAviso({ pendiente: 0 });
      M.versionAlVolver();
      igual([franja(reg), reg.busquedas], ['', 1], '(v82) al volver sin nada pendiente: solo se pregunta');
    }
    {
      const { M, reg } = armarAviso();
      M.avisarVersionNueva(); M.ocultarFranjaVersion();
      M.__pend(83); M.avisarVersionNueva();
      assert(/Hay una versión nueva de la Mesa \(v83\)\./.test(franja(reg)), '(v82) cerrado el de la v82, si se publica OTRA (v83) sale enseguida', franja(reg));
    }
    // (d) «Actualizar»: pide al SW que se actualice y recarga
    {
      const { M, reg, ss, viejo } = armarAviso();
      M.avisarVersionNueva();
      M.actualizarAhora();
      igual([reg.toasts.length, reg.updates, reg.reloads], [0, 0, 0], '(v82 juez) un toque en «Actualizar» en cuanto sale el aviso (< 0,8 s: el dedo iba a lo de debajo, Cortar o Vender) NO recarga, ni avisa');
      igual(C.existeConst('VERSION_TOQUE_MIN_MS') && C.extraerConst('VERSION_TOQUE_MIN_MS').replace(/\s*\/\/.*$/, ''), 'const VERSION_TOQUE_MIN_MS = 800;', '(v82 juez) esa ventana es de 0,8 s');
      viejo();
      M.actualizarAhora();
      igual([reg.toasts[0], reg.updates], ['Actualizando la Mesa a la v82…', 1], '(v82) «Actualizar»: «Actualizando la Mesa a la v82…» y le pide al service worker que mire sw.js (registration.update)');
      await respirar3();
      igual(reg.reloads, 1, '(v82) cuando el service worker contesta, recarga (location.reload)');
      const anot = JSON.parse(ss.alm.mz_recarga_version || 'null');
      assert(anot && anot.v === 82 && Math.abs(Date.now() - anot.ts) < 5000, '(v66) y anota en sessionStorage la versión y la hora (el freno del bucle)', JSON.stringify(anot));
      M.actualizarAhora(); await respirar3();
      igual(reg.reloads, 2, '(v82) tocarlo otra vez (si la recarga no llegó) vuelve a intentarlo');
    }
    {
      const { M, reg, swDif } = armarAviso({ sw: 'cuelga' });
      M.actualizarAhora(); M.actualizarAhora();
      await respirar3();
      igual([reg.reloads, reg.updates], [0, 1], '(v82) dos toques seguidos = UNA petición al SW y una recarga');
      const tope = reg.timers.find(t => t.ms === 1500);
      assert(!!tope, '(v82) con un tope de 1,5 s por si el service worker no contesta');
      tope.fn();
      igual(reg.reloads, 1, '(v82) si el SW no contesta en 1,5 s, recarga igual');
      swDif.resolver(null); await respirar3();
      igual(reg.reloads, 1, '(v82) y si contesta después, no recarga dos veces');
    }
    { const { M, reg } = armarAviso({ sw: 'no' }); M.actualizarAhora(); await respirar3(); igual(reg.reloads, 1, '(v82) sin service worker (navegador sin SW) «Actualizar» recarga igual'); }
    { const { M, reg } = armarAviso({ modal: {} }); M.actualizarAhora(); await respirar3(); igual(reg.reloads, 1, '(v66) «Actualizar» es el toque de Andrés: recarga aunque haya un cuadro abierto (la calculadora, ⚙)'); }
    { const { M, reg } = armarAviso({ activo: { tagName: 'INPUT', type: 'text', value: 'x' } }); M.actualizarAhora(); await respirar3(); igual(reg.reloads, 1, '(v66) «Actualizar» con texto a medias: recarga (a sabiendas)'); }
    // (e) los bloqueos de siempre: con una salida o una orden esperando al bróker NO recarga y dice por qué
    for (const [nombre, E, re] of [['un corte', { corte: true }, /^Espera a que termine la salida en curso/], ['una venta con cancelación', { venta: true }, /^Espera a que termine la salida en curso/],
      ['una orden enviándose', { ord: { enviando: true } }, /^Espera a que termine la orden/], ['una orden indeterminada', { ord: { indeterminado: true } }, /^Espera a que termine la orden/],
      ['una escritura al bróker en vuelo (sin formulario)', { escrituras: 1 }, /^Espera a que termine la orden/],
      ['el formulario de una orden abierto', { modal: {}, formOrden: true }, /^Cierra antes el formulario de la orden/]]) {
      const { M, reg, ss } = armarAviso(E);
      M.avisarVersionNueva();
      M.actualizarAhora();
      await respirar3();
      assert(reg.reloads === 0 && re.test(reg.toasts[0] || '') && reg.updates === 0 && !ss.alm.mz_recarga_version && franja(reg) === AVISO_82,
        '(v82) «Actualizar» con ' + nombre + ': NO recarga, dice por qué («' + (reg.toasts[0] || '') + '») y el aviso se queda', JSON.stringify(reg.toasts));
    }
    // (f) lo que empieza en el hueco entre el toque y la recarga (rev68): al dispararse vuelve a mirar
    {
      const { M, reg, ss, swDif, corte } = armarAviso({ sw: 'cuelga' });
      M.actualizarAhora();
      corte.enCurso = true;                         // en el hueco empieza un corte
      swDif.resolver(null); await respirar3();
      assert(reg.reloads === 0 && /^Espera a que termine la salida en curso/.test(reg.toasts.slice(-1)[0] || '') && !ss.alm.mz_recarga_version,
        '(v82) un corte que empieza en el hueco: al dispararse NO recarga, lo dice y no se anota como intentada', JSON.stringify(reg.toasts));
      corte.enCurso = false;
      M.actualizarAhora(); await respirar3();
      igual(reg.reloads, 1, '(v82) terminado el corte, el siguiente toque actualiza');
    }
    // (g) atascada: ya se recargó por ella y sigue la vieja
    {
      const hace = (ms) => JSON.stringify({ v: 82, ts: Date.now() - ms });
      const { M, reg } = armarAviso({ sesion: { mz_recarga_version: hace(60000) } });
      M.avisarVersionNueva();
      await C.respirar();
      igual(franja(reg), '<span><b>Cierra y vuelve a abrir la Mesa para la v82.</b> Sigue cargando la v81.</span><button type="button" onclick="MZ.actualizarAhora()">Actualizar</button><button type="button" class="vercerrar" onclick="MZ.ocultarFranjaVersion()" aria-label="Ocultar este aviso">✕</button>',
        '(v66) tras recargar sigue la vieja (caché): el aviso dice «Cierra y vuelve a abrir la Mesa para la v82.»');
      igual([reg.reloads, reg.updates], [0, 1], '(v66) sin recargar otra vez (sin bucle) y pidiendo al service worker que se actualice');
      M.avisarVersionNueva(); M.avisarVersionNueva(); await C.respirar();
      igual([reg.reloads, reg.updates], [0, 1], '(v66) las preguntas siguientes no recargan ni vuelven a molestar al SW');
      assert(/ya está la v82: cierra y vuelve a abrir la Mesa/.test(M.textoVersionApp()), '(v66) ⚙ Tu cuenta también lo dice');
    }
    for (const [nombre, s] of [['hace 11 min', { mz_recarga_version: JSON.stringify({ v: 82, ts: Date.now() - 11 * 60000 }) }], ['de OTRA versión', { mz_recarga_version: JSON.stringify({ v: 81, ts: Date.now() - 1000 }) }],
      ['del futuro (reloj cambiado)', { mz_recarga_version: JSON.stringify({ v: 82, ts: Date.now() + 3600000 }) }], ['ilegible', { mz_recarga_version: '{roto' }]]) {
      const { M, reg } = armarAviso({ sesion: s }); M.avisarVersionNueva();
      igual(franja(reg), AVISO_82, '(v66) una anotación ' + nombre + ' no la da por atascada: el aviso normal');
    }
    { const { M, reg, viejo } = armarAviso({ sesionRota: true }); M.avisarVersionNueva(); viejo(); M.actualizarAhora(); await respirar3(); igual([franja(reg), reg.reloads], [AVISO_82, 1], '(v66) sin sessionStorage (bloqueado) el aviso sale y «Actualizar» recarga, sin reventar'); }
    // (h) tras actualizar: «Mesa actualizada a la vNN»
    {
      const { M, ls } = armarAviso({ pendiente: 0, version: 82, local: { mz_version_vista: '81' } });
      igual(M.avisoVersionActualizada(), 'Mesa actualizada a la v82', '(v82) arranca la v82 donde antes corrió la v81: «Mesa actualizada a la v82»');
      igual(ls.alm.mz_version_vista, '82', '(v82) y anota la versión que corre (localStorage)');
      igual(M.avisoVersionActualizada(), '', '(v82) una sola vez: la siguiente carga de la v82 no lo repite');
    }
    { const { M, ls } = armarAviso({ pendiente: 0, version: 82 }); igual([M.avisoVersionActualizada(), ls.alm.mz_version_vista], ['', '82'], '(v82) la primera vez en este aparato no hay «actualizada» (no se sabe qué corría): solo se anota'); }
    { const { M } = armarAviso({ pendiente: 0, version: 82, local: { mz_version_vista: '83' } }); igual(M.avisoVersionActualizada(), '', '(v82) volver a una MENOR (rollback) no es «actualizada»'); }
    {
      const { M, ss } = armarAviso({ pendiente: 0, version: 82, local: { mz_version_vista: '82' }, sesion: { mz_recarga_version: JSON.stringify({ v: 82, ts: Date.now() - 2000 }) } });
      igual(M.avisoVersionActualizada(), 'Mesa actualizada a la v82', '(v82) esta pestaña tocó «Actualizar» por la v82 (otra pestaña de la Mac ya la anotó en localStorage): también lo dice');
      igual([JSON.parse(ss.alm.mz_recarga_version).avisada, M.avisoVersionActualizada()], [true, ''], '(v82) y una sola vez');
    }
    { const { M } = armarAviso({ pendiente: 0, version: 82, local: { mz_version_vista: '82' }, sesion: { mz_recarga_version: JSON.stringify({ v: 83, ts: Date.now() - 2000 }) } }); igual(M.avisoVersionActualizada(), '', '(v82) se tocó «Actualizar» por la v83 y llegó la v82 (caché): no dice «actualizada a la v83» ni a la v82'); }
    { const { M } = armarAviso({ pendiente: 0, version: 0, local: { mz_version_vista: '81' } }); igual(M.avisoVersionActualizada(), '', '(v82) sin número de versión no dice nada'); }
    { const { M } = armarAviso({ pendiente: 0, version: 82, localRoto: true, sesionRota: true }); igual(M.avisoVersionActualizada(), '', '(v82) sin localStorage ni sessionStorage (bloqueados) no revienta'); }
    // (i) v82 (juez) · el aviso no tapa nada en reposo: la página baja su alto, sin saltar si estaba desplazada
    {
      const { M, reg, E } = armarAviso({ scrollY: 0 });
      M.avisarVersionNueva();
      igual([reg.body['con-vernueva'], reg.vars['--vernueva-alto'], reg.scrolls], [true, '65px', []], '(v82 juez) arriba del todo (sin desplazar): la página baja el alto del aviso (cabecera incluida) y no se desplaza nada');
      M.ocultarFranjaVersion();
      igual([reg.body['con-vernueva'], reg.scrolls, E.scrollY], [false, [], 0], '(v82 juez) ✕ sin desplazar: la página sube a su sitio, sin desplazamientos');
    }
    {
      const { M, reg, E } = armarAviso({ scrollY: 300 });
      const vistaTop = () => reg.dom['#vista'].getBoundingClientRect().top;
      const t0 = vistaTop();
      M.avisarVersionNueva();
      igual([reg.scrolls, vistaTop()], [[65], t0], '(v82 juez) con la página DESPLAZADA, al salir el aviso se compensa (+65 px): lo que Andrés miraba (Cortar, Vender) NO salta bajo el dedo');
      reg.dom['#verNueva'].offsetHeight = 77;    // gira el iPhone o se estrecha la ventana de la Mac: el texto se parte en más líneas
      if (M.remedirFranjaVersion) M.remedirFranjaVersion(); else C.falla('(v82 juez) falta remedirFranjaVersion (volver a medir el aviso)');
      igual([reg.vars['--vernueva-alto'], reg.scrolls, vistaTop()], ['77px', [65, 12], t0], '(v82 juez) al girar / estrechar se VUELVE A MEDIR el alto (64→77: el cuadro ya no queda 5 px debajo del aviso) y la vista sigue quieta');
      M.ocultarFranjaVersion();
      igual([reg.body['con-vernueva'], reg.scrolls, vistaTop()], [false, [65, 12, -77], t0], '(v82 juez) ✕ con la página desplazada: la página sube y se compensa (−77 px): nada salta');
      E.scrollY = 0; if (M.remedirFranjaVersion) M.remedirFranjaVersion();
      igual([reg.body['con-vernueva'], reg.scrolls.length], [false, 3], '(v82 juez) sin aviso a la vista, volver a medir no hace nada');
    }
    {
      const { M, reg } = armarAviso();
      M.avisarVersionNueva();
      igual(reg.observados.map(o => o.n === reg.dom['#verNueva']), [true], '(v82 juez) el aviso lleva un ResizeObserver (girar, estrechar, la letra que llega tarde): cambia de alto → se vuelve a medir');
      reg.dom['#verNueva'].offsetHeight = 90; if (reg.observados[0]) reg.observados[0].fn();
      igual(reg.vars['--vernueva-alto'], '90px', '(v82 juez) …y su aviso vuelve a medir');
      M.avisarVersionNueva(); M.ocultarFranjaVersion(); M.versionAlVolver();
      igual(reg.observados.length, 2, '(v82 juez) un observador por aviso pintado (el repintado de cada 5 min no añade otro)');
    }
    // ⚙ Tu cuenta: su propio «Actualizar» (tras ✕ no había dónde tocar durante 30 min)
    {
      const { M, reg, viejo } = armarAviso();
      M.avisarVersionNueva(); viejo(); M.ocultarFranjaVersion();
      igual(franja(reg), '', '(v82 juez) aviso cerrado con ✕…');
      igual(M.botonActualizarCuenta ? M.botonActualizarCuenta() : '(no existe)', '<button class="pri" id="cpActualizar" type="button" style="width:100%;margin-top:8px" onclick="MZ.actualizarAhora()">Actualizar a la v82</button>',
        '(v82 juez) …⚙ Tu cuenta lleva «Actualizar a la v82» (el mismo actualizarAhora, con sus bloqueos)');
      M.actualizarAhora(); await respirar3();
      igual(reg.reloads, 1, '(v82 juez) y tocarlo actualiza');
    }
    { const { M } = armarAviso({ pendiente: 0 }); igual(M.botonActualizarCuenta ? M.botonActualizarCuenta() : '(no existe)', '', '(v82 juez) sin versión pendiente, ⚙ no lleva botón'); }
    { const { M } = armarAviso({ pendiente: 81 }); igual(M.botonActualizarCuenta ? M.botonActualizarCuenta() : '(no existe)', '', '(v82 juez) ni con una «pendiente» que no es mayor'); }
    assert(/\$\{esc\(textoVersionApp\(\)\)\}<\/div>\$\{botonActualizarCuenta\(\)\}/.test(C.extraer('abrirCuenta')), '(v82 juez) ⚙ Tu cuenta pinta el botón justo debajo de la versión');
    // la versión que corre: ⚙ Tu cuenta y la cabecera
    {
      const { M, reg } = armarAviso({ pendiente: 0, version: 66 });
      igual(M.textoVersionApp(Date.parse('2026-10-31T20:00:00Z')), 'Mesa 2.0 · versión 66 · cargada hoy a las 10:42 ET', '(v66) ⚙ Tu cuenta: «Mesa 2.0 · versión 66» y la hora NY en que se cargó');
      igual(M.textoVersionApp(Date.parse('2026-11-02T15:00:00Z')), 'Mesa 2.0 · versión 66 · cargada el 31 oct a las 10:42 ET', '(v66) cargada otro día: se dice el día (una pestaña abierta desde hace días se delata)');
      M.pintarVersionCab();
      igual([reg.cab.texto, reg.cab.oculto], ['', true], '(v66) sin versión pendiente, la cabecera NO lleva marca');
      M.__pend(67);
      M.pintarVersionCab();
      igual([reg.cab.texto, reg.cab.oculto], ['v66 → v67', false], '(v66) y con una: «v66 → v67»');
    }
    { const { M } = armarAviso({ pendiente: 0, version: 0 }); assert(/^Mesa 2\.0 · versión sin número · /.test(M.textoVersionApp()), '(v66) sin ?v= no se inventa un número'); }
    assert(!/\b6\d\b/.test(C.extraer('textoVersionApp')) && /VERSION_APP/.test(C.extraer('textoVersionApp')), '(v66) el número sale de VERSION_APP: no está escrito a mano');
    assert(/id="cpVersion"[^>]*>\$\{esc\(textoVersionApp\(\)\)\}<\/div>/.test(C.extraer('abrirCuenta')), '(v66) ⚙ Tu cuenta pinta textoVersionApp()');
    // motivoNoRecargar: un campo de texto enfocado con algo escrito (lo usa «Actualizar» para saber qué se pierde; no lo frena)
    {
      const campo = (tagName, type, value, extra) => Object.assign({ tagName, type, value }, extra || {});
      const casos = [
        [campo('INPUT', 'text', 'nota a medias'), 'texto', 'un input de texto con algo escrito'],
        [campo('TEXTAREA', undefined, 'AAPL rompió el techo…'), 'texto', 'un textarea con algo escrito (la nota del Diario)'],
        [campo('INPUT', 'number', '1.35'), 'texto', 'un número a medias (la prima)'],
        [campo('INPUT', 'password', 'x'), 'texto', 'la contraseña nueva a medio escribir'],
        [{ tagName: 'DIV', isContentEditable: true, textContent: 'hola' }, 'texto', 'un contenteditable con texto'],
        [campo('INPUT', 'text', ''), '', 'un input vacío'],
        [campo('TEXTAREA', undefined, '   \n '), '', 'solo espacios'],
        [campo('INPUT', 'checkbox', 'on'), '', 'una casilla no es texto'],
        [campo('BUTTON', 'button', 'Ver'), '', 'un botón no es texto'],
        [{ tagName: 'DIV', isContentEditable: false, textContent: 'algo' }, '', 'un div normal no es texto'],
        [null, '', 'sin nada enfocado'],
      ];
      for (const [activo, esperado, msg] of casos) { const { M } = armarAviso({ activo }); igual(M.motivoNoRecargar(), esperado, '(v66) motivoNoRecargar: ' + msg); }
    }
    // toast con duración (el «Mesa actualizada» se queda 5 s)
    {
      const regT = { ms: [], nodos: [] };
      const T = construir(['toast'], { document: { createElement: () => { const n = { remove() {} }; return n; }, body: { appendChild: (n) => regT.nodos.push(n) } }, setTimeout: (f, ms) => regT.ms.push(ms) });
      T.toast('a'); T.toast('Mesa actualizada a la v82', 5000);
      igual([regT.ms, regT.nodos.map(n => n.textContent), regT.nodos[0].className], [[2200, 5000], ['a', 'Mesa actualizada a la v82'], 'toast'], '(v82) toast(t) dura 2,2 s como siempre y toast(t, 5000) 5 s');
    }
  }

  // ════════════════ 4d. rev68 · el aviso no tapa la hoja abierta ════════════════
  // El revisor de A1: el aviso (fijo a 64 px bajo la muesca, encima del .modal) tapaba la primera banda de las hojas altas:
  // a 375×812 el ✕ de la calculadora quedaba bajo el ✕ del aviso y el título del formulario de orden bajo el aviso.
  if (AVISO.every(tiene)) {
    {
      const { M, reg } = armarAviso({ modal: {}, altoFranja: 70 });
      M.avisarVersionNueva();
      igual([reg.body['con-vernueva'], reg.vars['--vernueva-alto']], [true, '70px'], '(rev68) con el aviso a la vista, el body lleva .con-vernueva y su alto medido (--vernueva-alto: 70px) para apartar el cuadro');
      M.ocultarFranjaVersion();
      igual(reg.body['con-vernueva'], false, '(rev68) ✕ lo quita y el cuadro vuelve a su sitio');
      M.__pend(83); M.avisarVersionNueva();
      igual(reg.body['con-vernueva'], true, '(rev68) con otra versión vuelve a salir (y vuelve a apartar el cuadro)');
      M.franjaVersion('');
      igual([franja(reg), reg.body['con-vernueva']], ['', false], '(rev68) franjaVersion sin estado lo quita y el body pierde .con-vernueva');
    }
    const raiz = path.resolve(path.dirname(process.argv[2]), '..'), index = path.join(raiz, 'index.html');
    if (fs.existsSync(index)) {
      const css = fs.readFileSync(index, 'utf8');
      // v82 (juez): barra ARRIBA DEL TODO (top 0, la muesca dentro) y la página entera baja su alto: en reposo no tapa la cabecera
      // (130 px a 375 con «worker caído»: calculadora, ⚙, 🔔) ni la primera tarjeta de la vista (Cortar, Vender)
      assert(/\.vernueva\{[^}]*position:fixed;top:0;/.test(css) && /\.vernueva\{[^}]*padding:calc\(env\(safe-area-inset-top\) \+ 8px\)/.test(css),
        '(v82 juez) el aviso es una barra fija arriba del todo (top 0) con la muesca del iPhone dentro de su relleno');
      assert(!/\.vernueva\{[^}]*top:calc\(env\(safe-area-inset-top\) \+ 64px\)/.test(css), '(v82 juez) ya no flota a 64 px sobre la cabecera y la vista');
      assert(/body\.con-vernueva\{padding-top:var\(--vernueva-alto,64px\)\}/.test(css), '(v82 juez) con el aviso, la página ENTERA (cabecera y vista) empieza debajo: padding-top del body = su alto medido');
      assert(/body\.con-vernueva header\.top\{padding-top:12px\}/.test(css), '(v82 juez) y la cabecera deja el relleno de la muesca (ya lo lleva el aviso)');
      assert(!/body\.con-vernueva #(avisoBrk|avisoPush|platDia)/.test(css), '(v82 juez) las franjas de encima de la vista ya no llevan su propio margen (bajaría dos veces)');
      assert(/body\.con-vernueva \.modal\{padding-top:calc\(var\(--vernueva-alto,64px\) \+ 8px\)\}/.test(css), '(rev68) con .con-vernueva el .modal empieza por debajo del aviso (su alto, muesca incluida, + 8 px)');
      assert(/body\.con-vernueva \.avsen\{top:calc\(var\(--vernueva-alto,64px\) \+ 60px\)\}/.test(css), '(v82 juez) las tarjetas de señal, bajo la cabecera que bajó');
      assert(/body\.con-vernueva \.modal>\.hoja\{max-height:min\(92dvh,100%\)\}/.test(css), '(rev68) …y la hoja cabe en lo que queda (max-height: min(92dvh, 100%))');
      // v82: es EL aviso, no una franja discreta: legible en el iPhone y en la Mac
      const regla = (sel) => { const m = new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}').exec(css); return m ? m[1] : ''; };
      const fv = regla('.vernueva'), bv = regla('.vernueva button'), cv = regla('.vernueva .vercerrar');
      assert(/font-size:14px/.test(fv) && /border:2px solid var\(--oro\)/.test(fv), '(v82) el aviso se ve: letra de 14 px (antes 12) y borde oro de 2 px', fv);
      assert(/min-height:44px/.test(bv) && /font:700 14px/.test(bv), '(v82) «Actualizar» se toca bien con el dedo (44 px de alto, 14 px)', bv);
      assert(/min-width:44px/.test(cv), '(v82) y ✕ también (44 px)', cv);
      assert(/\.vernueva span\{[^}]*overflow-wrap:anywhere/.test(css), '(v82) a 375 px el texto se parte (no desborda)');
    }
  }

  // ════════════════ 4b. rev68 · una escritura al bróker EN VUELO frena «Actualizar» aunque el formulario ya no esté ════════════════
  // El revisor de A1: «Cancelar» sigue activo con el POST de la orden en vuelo (no tiene tope) y cerrarOrden pone _ord = null;
  // motivoNoRecargar solo miraba _ord, así que se recargaba con la orden en el aire: la fila se quedaba en «preview» y no
  // salía el «Verifica en E*TRADE». Igual al cancelar desde la lista del Copiloto (sin cuadro). v82: lo frena en «Actualizar».
  {
    const NOMB = ['ordenPlace', 'cerrarOrden', 'expirarPreviewHuerfana', 'cancelarOrden', 'motivoNoRecargar', 'campoConTexto',   // v83: sin las de Schwab
      'actualizarAhora', 'porQueNoActualizar', 'recargaYaIntentada', 'anotarRecarga', 'pedirActualizarSW'].filter(tiene);
    const hayContador = C.existeConst('_escriturasBroker');
    const armarEnvio = (op) => {
      op = Object.assign({ falla: false, modal: true }, op || {});
      const reg = { reloads: 0, timers: [], anotado: [], alerts: [], toasts: [], posts: [] };
      let modal = op.modal;
      const err = nodo(), btn = nodo();
      const doc = { activeElement: null, querySelector: (s) => (s === '.modal' && modal) ? nodo() : null };
      const $ = (s) => s === '#oErr' ? err : s === '#oBtnPlace' ? btn : s === '#modalOrden' ? (modal ? { remove() { modal = false; } } : null) : null;
      const pend = { '/etrade/orden/place': C.diferido(), '/etrade/orden/cancel': C.diferido() };
      const sb = { from: () => ({ update: (o) => ({ eq: async () => { reg.anotado.push(o.estado); return { error: null }; } }) }) };
      const post = async (ruta) => { reg.posts.push(ruta); if (op.falla) throw new Error('No pude contactar el proxy (¿Funnel activo?).'); return pend[ruta].promesa; };
      const M = construir(NOMB, {
        $, document: doc, sb, armadoHasta: () => Date.now() + 60000, pedirPin: async () => true, etCreds: () => ({ t: 'x' }),
        etPost: (cr, ruta) => post(ruta), swPost: (ruta) => post(ruta),
        mensajeError: () => null, swMensajeError: () => null, recortarJson: (o) => o, etDiaVencido: () => false, etCuentaKey: async () => 'k1',
        swCreds: () => ({ token: 't' }), swVencido: () => false, swCuenta: async () => 'HASH', confirm: () => true, texto401Ordenes: (m) => m,
        marcarCancelando: async () => {}, fueraMarcarCancelando: () => {}, ordenesActualizar: () => {},
        toast: (m) => reg.toasts.push(m), ruta: () => {}, alert: (m) => reg.alerts.push(m),
        location: { reload: () => reg.reloads++ },
        setTimeout: (f, ms) => { reg.timers.push({ f, ms }); return reg.timers.length; }, clearTimeout: () => {}, clearInterval: () => {},
        sessionStorage: { getItem: () => null, setItem: () => {} }, navigator: {},
      }, { consts: ['VERSION_RECARGA_TOPE_MS', 'VERSION_RECARGA_K', 'VERSION_RECARGA_VENTANA_MS', 'VERSION_TOQUE_MIN_MS'].filter(C.existeConst).concat(hayContador ? ['_escriturasBroker'] : []),
        prefijo: "let _ord = null; const _corte = { enCurso: false }; const _venta = { enCurso: false };\n" +
          "let _versionPendiente = 67; const _verEstado = { ultima: 0, timer: 0, atascada: 0, oculta: 0, ocultaHasta: 0, recargando: 0 };",
        sufijo: 'function __set(o) { _ord = o; } function __ord() { return _ord; }', extras: ['__set', '__ord'] });
      const form = (broker) => ({ orden: { x: 1 }, previewIds: [1], caduca: Date.now() + 120000, filaId: 9, estadoFila: 'preview', accountIdKey: 'k1', timer: null, broker });
      return { M, reg, pend, form };
    };
    for (const broker of ['etrade']) {   // v83: Schwab salió de la app (abajo: un formulario de Schwab no envía nada)
      const nombre = 'E*TRADE';
      const { M, reg, pend, form } = armarEnvio();
      M.__set(form(broker));
      igual(M.motivoNoRecargar(), 'cuadro', `(rev68) ${nombre}: con el formulario de orden abierto, el motivo es «cuadro»`);
      const envio = M.ordenPlace();
      await C.respirar();
      igual([reg.posts, M.motivoNoRecargar()], [[`/${broker}/orden/place`], 'orden'], `(rev68) ${nombre}: tras «Enviar», el POST sale y el motivo es «orden»`);
      M.cerrarOrden();                                  // «Cancelar» sigue activo durante el envío
      igual([M.__ord(), M.motivoNoRecargar()], [null, 'orden'], `(rev68) ${nombre}: «Cancelar» con el POST en vuelo cierra el formulario, pero la orden sigue en el aire («orden»)`);
      M.actualizarAhora(); await C.respirar(); await C.respirar();
      assert(reg.reloads === 0 && /^Espera a que termine la orden/.test(reg.toasts.slice(-1)[0] || ''),
        `(v82) ${nombre}: «Actualizar» con el POST aún en vuelo NO recarga y dice «Espera a que termine la orden»`, JSON.stringify(reg.toasts));
      pend[`/${broker}/orden/place`].resolver({ status: 502, data: {} });   // el proxy contesta tarde y sin forma: indeterminada
      await envio;
      igual([reg.anotado, reg.alerts.length, M.motivoNoRecargar()], [['error'], 1, ''], `(rev68) ${nombre}: la respuesta llega y se anota («error» + «Verifica…»); entonces sí se puede`);
      M.actualizarAhora(); await C.respirar(); await C.respirar(); await C.respirar();
      igual(reg.reloads, 1, `(v82) ${nombre}: y «Actualizar» actualiza con la orden ya anotada`);
    }
    {
      // v83: un formulario de Schwab (abierto antes de actualizar) no envía nada ni frena «Actualizar»; cancelar una de Schwab, tampoco
      const { M, reg, form } = armarEnvio();
      M.__set(form('schwab'));
      await M.ordenPlace();
      igual([reg.posts, reg.anotado], [[], []], '(v83) Schwab: «Enviar» no hace ningún POST ni anota nada');
      M.cerrarOrden();
      igual(M.motivoNoRecargar(), '', '(v83) …y no deja frenada la actualización');
      const r = await M.cancelarOrden(7, '123', 'schwab');
      igual([r, reg.posts, M.motivoNoRecargar()], [false, [], ''], '(v83) cancelar una de Schwab: nada sale, nada se frena');
    }
    for (const [broker, fn] of [['etrade', 'cancelarOrden']]) {
      const { M, reg, pend } = armarEnvio({ modal: false });   // la lista de órdenes del Copiloto: sin cuadro
      const c = M.cancelarOrden(7, '123', 'etrade');
      await C.respirar(); await C.respirar();
      igual([reg.posts, M.motivoNoRecargar()], [[`/${broker}/orden/cancel`], 'orden'], `(rev68) ${fn} desde la lista del Copiloto (sin cuadro): con la cancelación en vuelo el motivo es «orden»`);
      M.actualizarAhora(); await C.respirar();
      igual(reg.reloads, 0, `(v82) ${fn}: «Actualizar» espera a que el bróker conteste la cancelación`);
      pend[`/${broker}/orden/cancel`].resolver({ status: 200, data: {} });
      igual([await c, M.motivoNoRecargar()], [true, ''], `(rev68) ${fn}: contestada la cancelación, el freno se suelta`);
    }
    {
      const { M, reg, form } = armarEnvio({ falla: true });
      M.__set(form('etrade'));
      await M.ordenPlace();
      M.cerrarOrden();
      igual([reg.anotado, M.motivoNoRecargar()], [['error'], ''], '(rev68) un envío que revienta (proxy caído) suelta el freno al terminar (finally): no se queda bloqueada para siempre');
      const r2 = await M.cancelarOrden(7, '123', 'etrade');
      igual([r2, M.motivoNoRecargar()], [false, ''], '(rev68) …y una cancelación que revienta, también');
    }
  }

  // ════════════════ 4c. rev68 · «Actualizar» vuelve a mirar al dispararse ════════════════
  // El revisor de A1: un corte, una venta o la GTC automática que empiezan en el hueco entre la decisión y la recarga se perdían
  // (el corte en su primera espera; la GTC quedaba marcada como abierta en localStorage y nunca se reintentaba). v82: el hueco
  // es la espera al service worker (≤ 1,5 s) tras tocar «Actualizar».
  if (tiene('porQueNoActualizar')) {
    const armarHueco = (ls) => {
      const reg = { reloads: 0, timers: [], toasts: [], ordenesAbiertas: 0, sesion: {} };
      let modal = false;
      const cancel = C.diferido(), sw = C.diferido();
      const doc = { activeElement: null, querySelector: (s) => (s === '.modal' && modal) ? {} : null };
      const sb = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 5, estado: 'abierta', broker: 'etrade', symbol: 'SPY', direccion: 'PUT', strike: 680, contratos: 2 } }) }) }) }) };
      const M = construir(['actualizarAhora', 'porQueNoActualizar', 'motivoNoRecargar', 'campoConTexto', 'recargaYaIntentada', 'anotarRecarga', 'pedirActualizarSW',
        'cortarPosicion', 'abrirGtcAutomatico', 'gtcAutoYaAbierto', 'gtcAutoMarcar'], {
        document: doc, sb, $: (s) => (s === '#modalOrden' && modal ? {} : null), localStorage: ls, toast: (m) => reg.toasts.push(m), alert: () => {}, confirm: () => true, ruta: () => {},
        BROKER_NOMBRE: { etrade: 'E*TRADE' }, brokersOperables: () => ['etrade'],
        cancelarVentasVivas: async () => cancel.promesa, bidDeContrato: async () => ({ bid: 1.2, estado: 'REALTIME' }), preSalida: () => ({ limitPrice: 1.5 }),   // v80 (spec82 C6): { bid, estado }
        abrirOrden: () => { modal = true; reg.ordenesAbiertas++; }, ordenPreview: async () => {}, ordenPlace: async () => {}, gtcAutoEnviaSola: () => ({ enviar: true }),
        location: { reload: () => reg.reloads++ },
        setTimeout: (f, ms) => { reg.timers.push({ f, ms }); return reg.timers.length; },
        sessionStorage: { getItem: (k) => reg.sesion[k] || null, setItem: (k, v) => { reg.sesion[k] = v; } },
        navigator: { serviceWorker: { getRegistration: () => sw.promesa } },
      }, {
        consts: ['VERSION_RECARGA_TOPE_MS', 'VERSION_RECARGA_K', 'VERSION_RECARGA_VENTANA_MS', 'GTC_AUTO_K'].concat(['VERSION_TOQUE_MIN_MS'].filter(C.existeConst)).concat(C.existeConst('_escriturasBroker') ? ['_escriturasBroker'] : []),
        prefijo: "let _ord = null; const _venta = { enCurso: false }; const _corte = { enCurso: false };\n" +
          "let _versionPendiente = 67; const _verEstado = { ultima: 0, timer: 0, atascada: 0, oculta: 0, ocultaHasta: 0, recargando: 0 };",
        sufijo: 'function __corte() { return _corte; }', extras: ['__corte'],
      });
      return { M, reg, cancel, sw, cerrarCuadro: () => { modal = false; } };
    };
    // (a) el corte que empieza en el hueco
    {
      const { M, reg, cancel, sw } = armarHueco(C.localStorageFalso());
      M.actualizarAhora();
      igual([reg.toasts[0], reg.reloads], ['Actualizando la Mesa a la v67…', 0], '(v82) vía libre: «Actualizando la Mesa a la v67…» y espera al service worker');
      M.actualizarAhora();
      igual(reg.timers.filter(t => t.ms === 1500).length, 1, '(v82) otro toque en el hueco no programa otra recarga');
      const corte = M.cortarPosicion(5);
      await C.respirar(); await C.respirar();
      igual([M.__corte().enCurso, M.motivoNoRecargar()], [true, 'corte'], '(rev68) en el hueco Andrés toca «Cortar» y confirma: corte en curso');
      sw.resolver(null); await C.respirar(); await C.respirar(); await C.respirar();
      assert(reg.reloads === 0 && /^Espera a que termine la salida en curso/.test(reg.toasts.slice(-1)[0] || '') && reg.sesion.mz_recarga_version === undefined,
        '(rev68) al dispararse VUELVE A MIRAR: no recarga con el corte en curso, lo dice y no se anota como intentada', JSON.stringify(reg.toasts));
      cancel.resolver('abortado'); await corte;
      M.actualizarAhora(); await C.respirar(); await C.respirar(); await C.respirar();
      assert(reg.reloads === 1 && JSON.parse(reg.sesion.mz_recarga_version || 'null').v === 67, '(v82) terminado el corte, el siguiente toque actualiza (y entonces sí se anota la recarga)');
    }
    // (b) la GTC automática que se abre en el hueco: ni se recarga ni se pierde
    {
      const ls = C.localStorageFalso();
      const { M, reg, sw, cerrarCuadro } = armarHueco(ls);
      const pos = { id: 41, broker: 'etrade', symbol: 'SPY', direccion: 'PUT', strike: 680, contratos: 2, prima_fill: 1.2, plan_pct: 10 };
      M.actualizarAhora();
      M.abrirGtcAutomatico([pos]);
      igual([reg.ordenesAbiertas, M.gtcAutoYaAbierto(41)], [1, true], '(rev68) en el hueco llega el fill y se abre la GTC automática (marcada en localStorage)');
      sw.resolver(null); await C.respirar(); await C.respirar(); await C.respirar();
      assert(reg.reloads === 0 && /^Cierra antes el formulario de la orden/.test(reg.toasts.slice(-1)[0] || ''), '(rev68) la recarga no sale con su formulario abierto (lo dice): el envío automático (900 ms) llega a salir', JSON.stringify(reg.toasts));
      assert(!!reg.timers.find(t => t.ms === 900), '(rev68) …y el envío automático de la GTC sigue programado');
      cerrarCuadro();
      M.actualizarAhora(); await C.respirar(); await C.respirar(); await C.respirar();
      igual(reg.reloads, 1, '(v82) cerrado el cuadro (la GTC ya enviada), «Actualizar» actualiza');
    }
  }

  // ════════════════ 5. el cableado en el fuente ════════════════
  assert(/if \(document\.visibilityState === 'hidden'\) \{ _ocultaDesde = Date\.now\(\); return; \}\s*\n\s*versionAlVolver\(\);/.test(FUENTE), '(v82) al volver a la app (visibilitychange → visible), ANTES de cualquier otra cosa: el aviso cerrado vuelve y se busca versión nueva (versionAlVolver)');
  assert(/setTimeout\(buscarVersionNueva, 5000\)/.test(FUENTE), 'al arrancar se busca a los 5 s');
  assert(/window\._mzTimerVersion = setInterval\(\(\) => \{ if \(document\.visibilityState !== 'hidden'\) buscarVersionNueva\(\); \}, VERSION_CADA_MS\)/.test(FUENTE), '(v66) y cada VERSION_CADA_MS con la Mesa a la vista, con el timer colgado de window (una sola vez aunque arrancar corra dos veces)');
  igual(C.existeConst('VERSION_CADA_MS') && C.extraerConst('VERSION_CADA_MS'), 'const VERSION_CADA_MS = 5 * 60000;', '(v66) cada 5 min (antes 10)');
  assert(/if \(!window\._mzTimerVersion\)/.test(FUENTE), 'el timer no se duplica');
  assert(/window\.addEventListener\('focus', \(\) => \{ versionAlVolver\(\); \}\);/.test(FUENTE), '(v82) en focus (volver a la ventana de la computadora): versionAlVolver');
  assert(/window\.addEventListener\('online', \(\) => \{ buscarVersionNueva\(\); \}\);/.test(FUENTE), '(v66) en online (vuelve la red)');
  assert(/window\.addEventListener\('resize', \(\) => \{ remedirFranjaVersion\(\); \}\);/.test(FUENTE), '(v82 juez) en resize (girar el iPhone, estrechar la ventana): se vuelve a medir el aviso');
  assert(/new ResizeObserver\(\(\) => remedirFranjaVersion\(\)\)\.observe\(el\)/.test(C.extraer('franjaVersion')), '(v82 juez) y con un ResizeObserver sobre el aviso, al crearlo');
  assert(/window\.addEventListener\('pageshow', \(e\) => \{ if \(e && e\.persisted\) versionAlVolver\(\); \}\);/.test(FUENTE), '(v82) en pageshow desde el bfcache (persisted): versionAlVolver');
  assert(/if \(!window\._mzAvisoVersion\) \{ window\._mzAvisoVersion = true; setTimeout\(\(\) => \{ try \{ const t = avisoVersionActualizada\(\); if \(t\) toast\(t, 5000\); \} catch \(_\) \{\} \}, 1500\); \}/.test(FUENTE),
    '(v82) al cargar (una sola vez), si es una actualización: «Mesa actualizada a la vNN» 5 s');
  assert(/typeof _corte !== 'undefined' && _corte && _corte\.enCurso/.test(C.extraer('motivoNoRecargar')), 'motivoNoRecargar consulta _corte con typeof: no depende del orden de carga');
  assert(/register\('\.\/sw\.js', \{ updateViaCache: 'none' \}\)[\s\S]{0,120}reg\.update\(\)/.test(FUENTE), '(v66) el service worker se registra con updateViaCache none y, al arrancar, update()');
  // index.html y sw.js del repo, si están al lado del main.js que se prueba
  const raiz = path.join(path.dirname(process.argv[2]), '..');
  const index = path.join(raiz, 'index.html'), sw = path.join(raiz, 'sw.js');
  if (fs.existsSync(index)) {
    const html = fs.readFileSync(index, 'utf8');
    const vMain = /app\/main\.js\?v=(\d+)/.exec(html), vConf = /config\.js\?v=(\d+)/.exec(html);
    assert(vMain && vConf && vMain[1] === vConf[1], 'index.html carga config.js y app/main.js con el MISMO ?v= (' + (vMain && vMain[1]) + ')', (vMain && vMain[1]) + ' vs ' + (vConf && vConf[1]));
    const V = construir(['versionPublicada']);
    assert(V.versionPublicada(html) > 0, 'versionPublicada lee el index.html real del repo (v' + V.versionPublicada(html) + ')');
    const mod = C.cargarModuloEntero({ src: './app/main.js?v=' + vMain[1] });
    assert(mod.cargo, 'main.js entero carga en el DOM de juguete', mod.error);
    if (mod.cargo) {
      igual(mod.ev('VERSION_APP'), Number(vMain[1]), 'dentro del módulo REAL, VERSION_APP es el ?v= del script');
      igual([typeof mod.win.MZ.actualizarAhora, typeof mod.win.MZ.ocultarFranjaVersion], ['function', 'function'], '(v66) «Actualizar» y ✕ cuelgan de window.MZ');
    }
    assert(/<div class="fecha"><span class="vercab oculto" id="verCab"><\/span><span id="fecha">—<\/span><\/div>/.test(html), '(v66) la marca de versión va junto a la fecha de la cabecera (oculta mientras no haya una pendiente); la fecha sigue en #fecha');
    const css = (html.match(/<style>[\s\S]*?<\/style>/) || [''])[0];
    const zFranja = Number((/\.vernueva\{[^}]*z-index:(\d+)/.exec(css) || [])[1]), zModal = Number((/\.modal\{[^}]*z-index:(\d+)/.exec(css) || [])[1]), zToast = Number((/\.toast\{[^}]*z-index:(\d+)/.exec(css) || [])[1]);
    assert(zFranja > zModal && zFranja > zToast && zFranja > 60, '(v66) el aviso va por encima de un cuadro abierto (z-index ' + zFranja + ' > .modal ' + zModal + ', los cuadros de 55/60 y el toast ' + zToast + ')');
    assert(/\.vernueva\{[^}]*left:0;right:0;margin:0 auto;max-width:720px/.test(css) && /\.vernueva\{[^}]*box-sizing:border-box/.test(css), '(v82 juez) cabe a 375 px (de lado a lado, sin desbordar) y en la Mac no pasa de 720 px, centrado');
  }
  if (fs.existsSync(sw)) {
    const swTxt = fs.readFileSync(sw, 'utf8');
    assert(/const VER = 'mesa2-v\d+'/.test(swTxt), 'sw.js lleva su propia versión de caché (mesa2-vN)');
    assert(!/app\/main\.js\?v=/.test(swTxt), 'el service worker no fija un ?v= de main.js en su lista de shell (index.html decide la versión)');
    // ════════════════ 6. sw.js EJECUTADO en un contexto de juguete (v55, app v66) ════════════════
    const vm = require('vm');
    const oyentes = {}, guardadas = [], pedidas = [];
    class RequestFalso {
      constructor(entrada, init) {
        const base = typeof entrada === 'string' ? { url: entrada, method: 'GET', mode: 'cors', cache: 'default' } : entrada;
        this.url = base.url; this.method = base.method || 'GET'; this.mode = base.mode === 'navigate' ? 'same-origin' : base.mode;
        this.cache = (init && init.cache) || base.cache || 'default'; this.redirect = base.redirect; this.copia = !!init;
      }
    }
    const ctx = { self: { addEventListener: (t, f) => { oyentes[t] = f; }, registration: { scope: 'https://avaldano2211.github.io/mesa-2/' }, clients: {} },
      location: { origin: 'https://avaldano2211.github.io' }, URL, Request: RequestFalso, Promise, console,
      fetch: (r) => { pedidas.push(r); return Promise.resolve({ ok: true, status: 200, clone() { return this; } }); },
      caches: { open: () => Promise.resolve({ put: (req) => { guardadas.push(req.url); }, addAll: () => Promise.resolve() }), match: () => Promise.resolve(null), keys: () => Promise.resolve([]), delete: () => Promise.resolve(true) } };
    vm.createContext(ctx);
    vm.runInContext(swTxt, ctx, { filename: 'sw.js' });
    igual(/const VER = '(mesa2-v\d+)'/.exec(swTxt)[1], 'mesa2-v73', '(v84) sw.js VER mesa2-v73 (la caché vieja se borra al activarse)');
    const pedir = async (req) => { let resp = null; pedidas.length = 0; oyentes.fetch({ request: req, respondWith: (p) => { resp = p; } }); if (resp) await resp; await C.respirar(); return resp; };
    const B = 'https://avaldano2211.github.io/mesa-2/';
    guardadas.length = 0;
    await pedir({ url: B, method: 'GET', mode: 'navigate', cache: 'default', redirect: 'manual' });
    assert(pedidas.length === 1 && pedidas[0].cache === 'no-cache' && pedidas[0].copia, '(v66) una NAVEGACIÓN (recarga, abrir la PWA) va a la red con cache no-cache: la caché HTTP no puede devolver el index.html viejo', JSON.stringify(pedidas[0]));
    igual(pedidas[0].redirect, 'manual', '(v66) conservando el modo de redirección de la navegación');
    igual(guardadas, [B], '(v66) y se guarda para abrir sin red');
    guardadas.length = 0;
    await pedir({ url: B + 'index.html', method: 'GET', mode: 'cors', cache: 'default' });
    igual([pedidas[0].cache, guardadas.length], ['no-cache', 1], '(v66) index.html pedido como recurso también con no-cache');
    guardadas.length = 0;
    const nv = { url: B + 'index.html?nv=1730000000000', method: 'GET', mode: 'cors', cache: 'no-store' };
    await pedir(nv);
    assert(pedidas[0] === nv && guardadas.length === 0, '(v66) la pregunta de versión (index.html?nv=…, no-store) va tal cual y NO se guarda en la caché (antes dejaba una copia por pregunta)');
    guardadas.length = 0;
    const js = { url: B + 'app/main.js?v=66', method: 'GET', mode: 'no-cors', cache: 'default' };
    await pedir(js);
    assert(pedidas[0].cache === 'no-cache' && pedidas[0].url === js.url && guardadas[0] === js.url, '(v66) main.js?v=66 también se revalida (no-cache: un arreglo publicado con el mismo número no se queda en la caché HTTP) y se guarda para abrir sin red');
    guardadas.length = 0;
    await pedir({ url: B + 'config.js?v=66', method: 'GET', mode: 'no-cors', cache: 'default' });
    igual([pedidas[0].cache, guardadas.length], ['no-cache', 1], '(v66) config.js?v=66 igual');
    guardadas.length = 0;
    const ico = { url: B + 'icon-192.png', method: 'GET', mode: 'no-cors', cache: 'default' };
    await pedir(ico);
    assert(pedidas[0] === ico, '(v66) lo demás del shell (iconos, vendor) va como siempre');
    const r0 = await pedir({ url: 'https://pcslhnnaohsdouddlfyv.supabase.co/rest/v1/senales', method: 'GET', mode: 'cors', cache: 'default' });
    igual([r0, pedidas.length], [null, 0], 'Supabase NUNCA pasa por el service worker (ni caché ni respondWith): la regla de siempre');
  }

  C.resumen();
})().catch(e => { console.log('FALLA: excepción inesperada → ' + (e && e.stack || e)); process.exit(1); });

// v82 (21-dic): el service worker no se mete con el motor de la Mac (127.0.0.1): si no, un fallo devolvía index.html.
{
  const swTxt = require('fs').readFileSync(require('path').join(__dirname, '..', 'sw.js'), 'utf8');
  const i = swTxt.indexOf("url.hostname === '127.0.0.1'"), j = swTxt.indexOf('e.respondWith(');
  if (!(i > 0 && j > 0 && i < j)) { console.log('FALLA: sw.js deja pasar 127.0.0.1 antes de respondWith'); process.exitCode = 1; }
  else console.log('ok: sw.js no intercepta el motor de la Mac (127.0.0.1)');
}
