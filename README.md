# Bitácora del Trailero (PWA)

**Bitácora del Trailero** es una app web progresiva (PWA) para que el operador de un tractocamión lleve la bitácora de mantenimiento de su unidad desde el celular. Es el complemento web de **Bitácora Móvil**, una plataforma para refaccionarias de camiones.

La app tiene cuatro pantallas:

- **Inicio:** kilometraje de la unidad, aviso del próximo cambio de aceite, número de servicios, gasto total y último servicio.
- **Registrar:** formulario para registrar un servicio con tipo, fecha, kilometraje, costo, taller y notas.
- **Historial:** lista de servicios con búsqueda, filtro por tipo y opción de eliminar.
- **Acerca:** descripción de la app, botón para instalarla y opción para borrar los datos.

Todos los datos se guardan en el dispositivo con `localStorage`.

## Cómo se implementó la parte PWA

- **`manifest.json`:**
  - nombre, colores, `display: standalone`, `start_url` y `scope`;
  - íconos de 192×192 y 512×512, más una versión *maskable* para Android.
- **`service-worker.js`:**
  - se registra desde `js/app.js`;
  - en `install` guarda en caché los archivos estáticos;
  - en `activate` borra las cachés de versiones anteriores;
  - en `fetch` sirve los archivos estáticos desde la caché. Las páginas las pide primero a la red y, si no hay conexión, usa la copia en caché o `offline.html`.
- **Instalación:** el evento `beforeinstallprompt` activa el botón «Instalar en mi teléfono».
- **Diseño:** es responsive, *mobile first*, y tiene modo oscuro automático.

## Estructura

```
index.html          Pantallas de la app
manifest.json       Configuración de instalación
service-worker.js   Caché y modo sin conexión
offline.html        Página de respaldo sin conexión
css/estilos.css     Estilos
js/app.js           Lógica, localStorage y registro del service worker
icons/              Íconos 192, 512 y maskable
```

## Probar en local

La PWA necesita un servidor, porque un service worker no funciona abriendo el archivo directamente. Usa cualquier servidor estático, por ejemplo la extensión *Live Server* de VS Code, y abre `http://localhost:<puerto>`.

---
Jesús Salvador Rodríguez Padilla · Ingeniería en Desarrollo y Gestión de Software · UTZAC
