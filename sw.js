/* Service worker de Mesa de Mercado 2.0 — SOLO el envoltorio (shell). Criterio heredado
   de la mesa privada: JAMÁS cachear datos de mercado. Toda petición a
   *.supabase.co se deja pasar a la red SIEMPRE — una foto vieja no puede
   disfrazarse del mercado de ahora. Offline: abre el shell y falla honesto. */
const VER = 'mesa2-v71';   // v71: app v82 (aviso «Hay una versión nueva · Actualizar»; fuera la espera de las 10:30; pestaña Motor en PAPEL solo para el dueño)
const SHELL = [
  './', './index.html', './app/main.js',
  './vendor/supabase.js', './manifest.webmanifest',
  './icon-192.png', './icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks =>
    Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Datos de mercado / auth / proxy de brókeres: SIEMPRE a la red, nunca caché.
  if (url.hostname.endsWith('supabase.co') || url.hostname.endsWith('fonts.gstatic.com')
      || url.hostname.endsWith('ts.net')) return;
  // v82 (21-dic): el motor de la Mac (127.0.0.1:8790) NUNCA pasa por aquí: si fallaba, el respaldo de abajo devolvía
  // index.html (200) y la app creía que el motor «no responde». Lo de otro origen que no sea Supabase/fuentes, tampoco.
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost' || url.hostname === '[::1]') return;
  // la página de retorno del OAuth de Schwab va SIEMPRE a la red: nunca cachear ?code=
  if (url.pathname.endsWith('/oauth-schwab.html')) return;
  // Shell: network-first con respaldo a caché (offline abre la app).
  // v55 (app v66, A1 «no lo veo publicado»): la navegación, index.html, app/main.js y config.js van a la red con cache
  // 'no-cache' (se revalidan con el servidor: un 304 si no cambiaron). La caché HTTP del navegador (max-age 10 min en GitHub
  // Pages) ya no puede devolver un index.html con el ?v= viejo —y la recarga por versión nueva traer otra vez la vieja— ni un
  // main.js?v=NN de antes de un arreglo publicado con el mismo número. Y lo pedido con cache 'no-store' (la pregunta de
  // versión, index.html?nv=…) no se guarda: antes cada pregunta dejaba una copia en la caché del shell.
  const shell = e.request.mode === 'navigate' || /\/(index\.html|app\/main\.js|config\.js)?$/.test(url.pathname);
  let pet = e.request;
  if (shell && e.request.method === 'GET' && e.request.cache !== 'no-store') {
    try { pet = new Request(e.request, { cache: 'no-cache' }); } catch (_) { pet = e.request; }
  }
  e.respondWith(
    fetch(pet).then(r => {
      if (r.ok && e.request.method === 'GET' && url.origin === location.origin && e.request.cache !== 'no-store') {
        const cp = r.clone(); caches.open(VER).then(c => c.put(e.request, cp));
      }
      return r;
    }).catch(() => caches.match(e.request).then(m => m || caches.match('./index.html')))
  );
});

// ---- Avisos push (los manda el worker del VPS con la llave VAPID) ----
// Payload esperado (JSON): { titulo, cuerpo, tag?, url? } — url es una ruta de
// la app ('#/copiloto'). Si no llega JSON, el texto crudo va de cuerpo.
// v63 (app v74, spec75 B2): el worker 0.1.18 añade { tipo: 'senal' | 'contra', senal: 'fecha_ny|SYMBOL|estrategia_id',
// vale_hasta } (arriba o dentro de `data`). La clave de la señal viaja en la notificación para que tocarla ABRA ESA SEÑAL, y
// las de entrada ('senal') y las de «vas contra la señal de hoy» ('contra') no se van solas (requireInteraction).
// app v74 parte 2 (spec76 E1): el aviso de las 9:00 del worker («¿Con qué plataforma operas hoy?», data { tipo: 'plataforma',
// url: '#/informe' }) guarda su tipo: tocarlo abre el cuadro de la plataforma del día (en el mensaje 'navegar', plataforma:
// true; sin ventana, ./?plataforma=1#/informe). Se cierra solo, como los demás avisos que no son de entrada.
// Clave de la señal con la forma de la casa (la misma regla que la app: RE_CLAVE_SENAL); cualquier otra cosa, ''.
function claveSenalSW(v) {
  const t = String(v == null ? '' : v).trim();
  return /^\d{4}-\d{2}-\d{2}\|[A-Z][A-Z0-9.]{0,9}\|[A-Za-z0-9_]{1,12}$/.test(t) ? t : '';
}
self.addEventListener('push', (e) => {
  let d = {};
  if (e.data) {
    try { d = e.data.json(); } catch (_) { d = { cuerpo: e.data.text() }; }
  }
  if (!d || typeof d !== 'object') d = { cuerpo: String(d == null ? '' : d) };
  const x = (d.data && typeof d.data === 'object') ? d.data : {};
  const u0 = typeof d.url === 'string' ? d.url : x.url;
  const tipo = String(d.tipo || x.tipo || '');
  const senal = claveSenalSW(d.senal != null ? d.senal : x.senal);
  const op = {
    body: String(d.cuerpo || ''),
    // solo rutas internas de la app (#/…): nunca un destino externo del payload
    data: { url: (typeof u0 === 'string' && u0.startsWith('#/')) ? u0 : '#/copiloto' },
    icon: './icon-192.png', badge: './icon-192.png',
  };
  if (senal) op.data.senal = senal;
  if (tipo === 'senal' || tipo === 'contra') { op.data.tipo = tipo; op.requireInteraction = true; }   // no se cierra sola
  else if (tipo === 'plataforma') op.data.tipo = tipo;                                                  // abre el cuadro al tocarlo
  // renotify exige tag no vacío (si no, el navegador lanza TypeError).
  if (d.tag) { op.tag = String(d.tag); op.renotify = true; }
  e.waitUntil(self.registration.showNotification(String(d.titulo || 'Mesa de Mercado 2.0'), op));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const u0 = (e.notification.data && e.notification.data.url) || '#/copiloto';
  const url = (typeof u0 === 'string' && u0.startsWith('#/')) ? u0 : '#/copiloto';
  // v63 (app v74, B2): con la clave de la señal, la app abre ESA tarjeta: en el mensaje 'navegar' y, sin ventana, en
  // ./?senal=<clave>#/copiloto (la app la resalta y limpia el parámetro)
  const senal = claveSenalSW(e.notification.data && e.notification.data.senal);
  const plat = !senal && !!(e.notification.data && e.notification.data.tipo === 'plataforma');   // app v74 parte 2 (E1)
  const abs = new URL('./' + (senal ? '?senal=' + encodeURIComponent(senal) : plat ? '?plataforma=1' : '') + url, self.registration.scope).href;   // siempre dentro de la app
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.url && x.url.startsWith(self.registration.scope)) || cs[0];
    if (!c) return self.clients.openWindow(abs);
    // Enfocar y llevar a la ruta: la app cambia el hash (sin recargar) al
    // recibir el mensaje; si la ruta no es un hash, se navega de verdad.
    return Promise.resolve(c.focus ? c.focus() : c).then(w => {
      const cli = w || c;
      cli.postMessage(senal ? { tipo: 'navegar', url, senal } : plat ? { tipo: 'navegar', url, plataforma: true } : { tipo: 'navegar', url }); return cli;
    }).catch(() => self.clients.openWindow(abs));
  }));
});

// El navegador puede rotar la suscripción push: se vuelve a suscribir con la
// misma llave y se avisa a la app para que guarde el endpoint nuevo en la nube.
self.addEventListener('pushsubscriptionchange', (e) => {
  const key = e.oldSubscription && e.oldSubscription.options && e.oldSubscription.options.applicationServerKey;
  e.waitUntil(
    (key ? self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }) : Promise.resolve())
      .catch(() => null)
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .then(cs => cs.forEach(c => c.postMessage({ tipo: 'resuscribir' })))
  );
});
