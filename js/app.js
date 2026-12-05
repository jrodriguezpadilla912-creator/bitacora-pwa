'use strict';

/* ---------- Datos (localStorage) ---------- */

const CLAVE_SERVICIOS = 'bitacora.servicios';
const CLAVE_UNIDAD = 'bitacora.unidad';
const UNIDAD_INICIAL = { nombre: 'Mi unidad', km: 0, intervalo: 15000 };

function leer(clave, porDefecto) {
  try {
    const valor = JSON.parse(localStorage.getItem(clave));
    return valor ?? porDefecto;
  } catch {
    return porDefecto;
  }
}

function guardar(clave, valor) {
  localStorage.setItem(clave, JSON.stringify(valor));
}

const obtenerServicios = () => leer(CLAVE_SERVICIOS, []);
const obtenerUnidad = () => ({ ...UNIDAD_INICIAL, ...leer(CLAVE_UNIDAD, {}) });

/* ---------- Utilidades ---------- */

const $ = (selector) => document.querySelector(selector);
const formatoKm = (km) => `${Number(km).toLocaleString('es-MX')} km`;
const formatoDinero = (n) => Number(n).toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
const formatoFecha = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
const hoy = () => new Date().toISOString().slice(0, 10);

function escapar(texto) {
  const div = document.createElement('div');
  div.textContent = texto ?? '';
  return div.innerHTML;
}

let temporizadorAviso;
function avisar(mensaje) {
  const aviso = $('#aviso');
  aviso.textContent = mensaje;
  aviso.classList.add('visible');
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => aviso.classList.remove('visible'), 2500);
}

/** Servicios del más reciente al más antiguo (por fecha y luego por kilometraje). */
function ordenados(servicios) {
  return [...servicios].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.km - a.km);
}

/* ---------- Navegación entre pantallas ---------- */

const PANTALLAS = ['inicio', 'registrar', 'historial', 'acerca'];

function mostrarPantalla() {
  const actual = PANTALLAS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'inicio';
  PANTALLAS.forEach((id) => { document.getElementById(id).hidden = id !== actual; });
  document.querySelectorAll('.navegacion a').forEach((enlace) => {
    const activo = enlace.dataset.pantalla === actual;
    enlace.classList.toggle('activo', activo);
    enlace.toggleAttribute('aria-current', activo);
  });
  window.scrollTo(0, 0);
  if (actual === 'inicio') pintarInicio();
  if (actual === 'historial') pintarHistorial();
}

window.addEventListener('hashchange', mostrarPantalla);

/* ---------- Pantalla Inicio ---------- */

function pintarInicio() {
  const unidad = obtenerUnidad();
  const servicios = ordenados(obtenerServicios());

  $('#nombre-unidad').textContent = unidad.nombre;
  $('#km-actual').textContent = formatoKm(unidad.km);
  $('#stat-servicios').textContent = servicios.length;
  $('#stat-gasto').textContent = formatoDinero(servicios.reduce((total, s) => total + (Number(s.costo) || 0), 0));

  const ultimo = servicios[0];
  $('#ultimo-servicio').innerHTML = ultimo
    ? `<strong>${escapar(ultimo.tipo)}</strong><br>${formatoFecha(ultimo.fecha)} · ${formatoKm(ultimo.km)}${ultimo.taller ? ` · ${escapar(ultimo.taller)}` : ''}`
    : 'Todavía no registras servicios.';

  pintarAvisoAceite(unidad, servicios);
}

function pintarAvisoAceite(unidad, servicios) {
  const caja = $('#aviso-aceite');
  const ultimoAceite = servicios.find((s) => s.tipo === 'Cambio de aceite');

  caja.className = 'tarjeta aviso-aceite';
  if (!ultimoAceite) {
    caja.innerHTML = '<h2>Próximo cambio de aceite</h2><p class="suave">Registra tu último cambio de aceite para calcular el siguiente.</p>';
    return;
  }

  const proximo = Number(ultimoAceite.km) + Number(unidad.intervalo);
  const faltan = proximo - Number(unidad.km);
  const avance = Math.min(100, Math.max(0, ((Number(unidad.km) - ultimoAceite.km) / unidad.intervalo) * 100));
  const estado = faltan <= 0 ? 'vencido' : faltan <= 2000 ? 'pronto' : 'ok';
  const mensaje = faltan <= 0
    ? `¡Ya te pasaste por ${formatoKm(-faltan)}! Agenda tu servicio.`
    : `Faltan ${formatoKm(faltan)} (a los ${formatoKm(proximo)}).`;

  caja.classList.add(estado);
  caja.innerHTML = `<h2>Próximo cambio de aceite</h2><p>${mensaje}</p><div class="barra-progreso"><span style="width:${avance}%"></span></div>`;
}

/* ---------- Pantalla Registrar ---------- */

const formServicio = $('#form-servicio');
formServicio.fecha.value = hoy();

formServicio.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const datos = Object.fromEntries(new FormData(formServicio));
  const error = $('#error-form');

  if (!datos.tipo) { error.textContent = 'Elige el tipo de servicio.'; return; }
  if (!datos.fecha) { error.textContent = 'Indica la fecha.'; return; }
  if (datos.km === '' || Number(datos.km) < 0) { error.textContent = 'Indica el kilometraje.'; return; }
  error.textContent = '';

  const servicio = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    tipo: datos.tipo,
    fecha: datos.fecha,
    km: Number(datos.km),
    costo: Number(datos.costo) || 0,
    taller: datos.taller.trim(),
    notas: datos.notas.trim(),
  };
  guardar(CLAVE_SERVICIOS, [...obtenerServicios(), servicio]);

  // Si el servicio trae un kilometraje mayor, se actualiza el de la unidad.
  const unidad = obtenerUnidad();
  if (servicio.km > unidad.km) guardar(CLAVE_UNIDAD, { ...unidad, km: servicio.km });

  formServicio.reset();
  formServicio.fecha.value = hoy();
  avisar('Servicio guardado en tu bitácora');
  location.hash = '#historial';
});

/* ---------- Pantalla Historial ---------- */

function pintarHistorial() {
  const texto = $('#buscar').value.trim().toLowerCase();
  const tipo = $('#filtro-tipo').value;
  const lista = $('#lista-servicios');

  const servicios = ordenados(obtenerServicios()).filter((s) =>
    (!tipo || s.tipo === tipo) &&
    (!texto || `${s.taller} ${s.notas} ${s.tipo}`.toLowerCase().includes(texto)),
  );

  if (servicios.length === 0) {
    lista.innerHTML = `<li class="vacio">${obtenerServicios().length ? 'Ningún servicio coincide con la búsqueda.' : 'Tu bitácora está vacía. Registra tu primer servicio.'}</li>`;
    return;
  }

  lista.innerHTML = servicios.map((s) => `
    <li class="servicio">
      <header><strong>${escapar(s.tipo)}</strong><span>${s.costo ? formatoDinero(s.costo) : ''}</span></header>
      <div class="meta">${formatoFecha(s.fecha)} · ${formatoKm(s.km)}${s.taller ? ` · ${escapar(s.taller)}` : ''}</div>
      ${s.notas ? `<p class="notas">${escapar(s.notas)}</p>` : ''}
      <button type="button" data-borrar="${s.id}">Eliminar</button>
    </li>`).join('');
}

$('#buscar').addEventListener('input', pintarHistorial);
$('#filtro-tipo').addEventListener('change', pintarHistorial);
$('#lista-servicios').addEventListener('click', (evento) => {
  const id = evento.target.dataset.borrar;
  if (!id || !confirm('¿Eliminar este servicio de la bitácora?')) return;
  guardar(CLAVE_SERVICIOS, obtenerServicios().filter((s) => s.id !== id));
  pintarHistorial();
  avisar('Servicio eliminado');
});

/* ---------- Datos de la unidad ---------- */

const dialogoUnidad = $('#dialogo-unidad');
const formUnidad = $('#form-unidad');

$('#btn-editar-unidad').addEventListener('click', () => {
  const unidad = obtenerUnidad();
  formUnidad.nombre.value = unidad.nombre;
  formUnidad.km.value = unidad.km;
  formUnidad.intervalo.value = unidad.intervalo;
  dialogoUnidad.showModal();
});

dialogoUnidad.addEventListener('close', () => {
  if (dialogoUnidad.returnValue !== 'guardar') return;
  guardar(CLAVE_UNIDAD, {
    nombre: formUnidad.nombre.value.trim() || UNIDAD_INICIAL.nombre,
    km: Math.max(0, Number(formUnidad.km.value) || 0),
    intervalo: Math.max(1000, Number(formUnidad.intervalo.value) || UNIDAD_INICIAL.intervalo),
  });
  pintarInicio();
  avisar('Unidad actualizada');
});

/* ---------- Acerca: instalar y borrar datos ---------- */

let eventoInstalacion = null;
const botonInstalar = $('#btn-instalar');

window.addEventListener('beforeinstallprompt', (evento) => {
  evento.preventDefault();
  eventoInstalacion = evento;
  botonInstalar.hidden = false;
});

botonInstalar.addEventListener('click', async () => {
  if (!eventoInstalacion) return;
  eventoInstalacion.prompt();
  await eventoInstalacion.userChoice;
  eventoInstalacion = null;
  botonInstalar.hidden = true;
});

window.addEventListener('appinstalled', () => {
  botonInstalar.hidden = true;
  $('#texto-instalar').textContent = 'La app ya está instalada en tu dispositivo.';
});

$('#btn-borrar-todo').addEventListener('click', () => {
  if (!confirm('Se borrarán todos tus servicios y los datos de tu unidad. ¿Continuar?')) return;
  localStorage.removeItem(CLAVE_SERVICIOS);
  localStorage.removeItem(CLAVE_UNIDAD);
  avisar('Datos borrados');
  location.hash = '#inicio';
  pintarInicio();
});

/* ---------- Estado de conexión ---------- */

function pintarConexion() {
  const insignia = $('#estado-conexion');
  insignia.textContent = navigator.onLine ? 'En línea' : 'Sin conexión';
  insignia.classList.toggle('desconectado', !navigator.onLine);
}
window.addEventListener('online', () => { pintarConexion(); avisar('Conexión recuperada'); });
window.addEventListener('offline', () => { pintarConexion(); avisar('Sin conexión: la app sigue funcionando'); });

/* ---------- Service worker ---------- */

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js')
      .then((registro) => console.log('Service worker registrado con alcance:', registro.scope))
      .catch((error) => console.error('No se pudo registrar el service worker:', error));
  });
}

pintarConexion();
mostrarPantalla();
