// Lo que apunta el paciente que ha iniciado sesión. Vive en memoria mientras la
// página está abierta; al cambiar de cuenta la página se recarga entera.
import { computed, reactive, ref } from 'vue';
import { claveError, esDeRed } from '../datos/errores.js';
import { leerObjetivos } from '../datos/objetivos.js';
import { guardarRegistro, leerRegistros } from '../datos/registros.js';
import { crearCola } from '../dominio/cola.js';
import { lunesDe, sumarDias } from '../dominio/fechas.js';
import { alSalir, fichaId } from './useSesion.js';

const registros = reactive({});
const semanas = reactive({}); // lunes → true cuando está leída
const versiones = ref(null);
const errorLectura = ref('');
const guardado = reactive({ usado: false, pendientes: 0, error: '' });

const cola = crearCola({
  detener: esDeRed,
  enviar: (clave, dato) => guardarRegistro(fichaId.value, ...clave.split('|'), dato),
  alCambiar: ({ pendientes, error }) => {
    guardado.pendientes = pendientes;
    guardado.error = error ? claveError(error) : '';
    if (error) console.error(error);
  }
});

const lecturas = new Set();

async function leerSemana(lunes, releerObjetivos = false) {
  // Lo que aún se está guardando y lo que se apunte mientras llega la lectura
  const tocadas = new Set(cola.claves());
  lecturas.add(tocadas);
  errorLectura.value = '';
  try {
    const [leidos, objetivos] = await Promise.all([
      leerRegistros(fichaId.value, lunes, sumarDias(lunes, 6)),
      releerObjetivos || !versiones.value ? leerObjetivos(fichaId.value) : null
    ]);
    if (objetivos) versiones.value = objetivos;
    for (let i = 0; i < 7; i++) {
      const fecha = sumarDias(lunes, i);
      const nuevo = leidos[fecha] ?? {};
      // Lo apuntado aquí manda sobre una lectura que puede ser anterior
      for (const [tipo, valor] of Object.entries(registros[fecha] ?? {})) {
        if (!tocadas.has(`${fecha}|${tipo}`)) continue;
        if (valor === null) delete nuevo[tipo];
        else nuevo[tipo] = valor;
      }
      registros[fecha] = nuevo;
    }
    semanas[lunes] = true;
  } catch (e) {
    console.error(e);
    errorLectura.value = claveError(e);
  } finally {
    lecturas.delete(tocadas);
  }
}

function apuntar(fecha, tipo, valor, siFalta = false) {
  (registros[fecha] ??= {})[tipo] = valor;
  guardado.usado = true;
  for (const tocadas of lecturas) tocadas.add(`${fecha}|${tipo}`);
  // Si hay algo sin enviar de esta clave, el servidor tiene un valor antiguo: se pisa
  const clave = `${fecha}|${tipo}`;
  return cola.poner(clave, { valor, siFalta: siFalta && !cola.tiene(clave) });
}

alSalir(async (sinGuardar) => {
  if (sinGuardar) cola.descartar();
  else if (!(await cola.reintentar())) throw new Error('sin_guardar');
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cola.reintentar(); });
window.addEventListener('online', () => cola.reintentar());
window.addEventListener('beforeunload', (e) => { if (guardado.pendientes) e.preventDefault(); });

export function useRegistros() {
  return {
    versiones, errorLectura, guardado, leerSemana, apuntar,
    leida: (lunes) => Boolean(semanas[lunes]),
    valor: (fecha, tipo) => registros[fecha]?.[tipo] ?? null,
    reintentar: () => cola.reintentar(),
    // Para mostrarlo sin que parpadee antes de apuntar nada
    estadoGuardado: computed(() => {
      if (!guardado.usado) return '';
      if (guardado.error) return 'error';
      return guardado.pendientes ? 'guardando' : 'guardado';
    }),
    // Al volver a la app puede haber cambios hechos en otro dispositivo
    refrescar: (fecha) => leerSemana(lunesDe(fecha), true)
  };
}
