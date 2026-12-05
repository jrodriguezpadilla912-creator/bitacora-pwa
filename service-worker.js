/* Service worker de Bitácora del Trailero.
 * - install: guarda en caché los archivos estáticos (app shell).
 * - activate: borra cachés de versiones anteriores.
 * - fetch: archivos estáticos desde caché (cache first); páginas desde la red
 *   con respaldo en caché y, si no hay nada, la página offline.html.
 */
const VERSION = 'bitacora-v1';

const ARCHIVOS_ESTATICOS = [
  './',
  './index.html',
  './offline.html',
  './manifest.json',
  './css/estilos.css',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(ARCHIVOS_ESTATICOS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((clave) => clave !== VERSION).map((clave) => caches.delete(clave))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  if (peticion.method !== 'GET' || new URL(peticion.url).origin !== self.location.origin) {
    return;
  }

  // Navegación (abrir la app o recargar): primero la red, si falla la copia en caché.
  if (peticion.mode === 'navigate') {
    evento.respondWith(
      fetch(peticion)
        .then((respuesta) => {
          if (respuesta.ok) {
            const copia = respuesta.clone();
            caches.open(VERSION).then((cache) => cache.put(peticion, copia));
          }
          return respuesta;
        })
        .catch(async () => (await caches.match(peticion, { ignoreSearch: true }))
          || (await caches.match('./index.html'))
          || caches.match('./offline.html')),
    );
    return;
  }

  // Archivos estáticos: primero la caché; si no está, se descarga y se guarda.
  evento.respondWith(
    caches.match(peticion).then((enCache) => enCache || fetch(peticion)
      .then((respuesta) => {
        if (respuesta.ok) {
          const copia = respuesta.clone();
          caches.open(VERSION).then((cache) => cache.put(peticion, copia));
        }
        return respuesta;
      })
      .catch(() => new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }))),
  );
});
