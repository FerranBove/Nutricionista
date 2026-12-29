// Tablero y comidas del paciente que ha iniciado sesión. Cada cambio se ve al
// momento y se guarda en orden. Si uno falla, se descartan también los que iban
// detrás, porque partían de él, y se vuelve a lo que hay en la base de datos.
import { computed, reactive, ref } from 'vue';
import { claveError } from '../datos/errores.js';
import { leerPautas } from '../datos/pautas.js';
import { guardarTablero, leerTablero } from '../datos/tablero.js';
import { lunesDe } from '../dominio/fechas.js';
import { pautaVigente, raciones } from '../dominio/pauta.js';
import {
  ajustar, borrarRegistro, buscarHueco, colocar, comidaParaGuardar, crearTablero, detallar, detalleTrasCorregir,
  huecosParaGuardar, mover, registrar, retirar
} from '../dominio/tablero.js';
import { hoy } from './useHoy.js';
import { alSalir, fichaId } from './useSesion.js';

const semanas = reactive({}); // lunes → huecos que se ven; null = sin iniciar
const confirmadas = {}; // lunes → { version, huecos } de la base de datos
const pautas = ref(null);
const errorLectura = ref('');
const errorGuardado = ref('');
const pendientes = ref(0);
let cadena = Promise.resolve();
let tanda = 0; // cambia cuando se descarta lo que estuviera en espera
let cambios = 0;
let fallos = 0;
const borradores = {}; // clave → detalle que aún no consta como guardado
const usado = ref(false);

function confirmar(lunes, leido) {
  confirmadas[lunes] = leido;
  semanas[lunes] = leido.huecos;
}

async function leerSemana(lunes) {
  errorLectura.value = '';
  try {
    for (;;) {
      // Mientras se espera puede haber entrado otro cambio: hasta que no quede ninguno
      let vista;
      do { vista = cadena; await vista; } while (vista !== cadena);
      const antes = cambios;
      const [versiones, leido] = await Promise.all([leerPautas(fichaId.value), leerTablero(fichaId.value, lunes)]);
      // Si se ha tocado algo durante la lectura, puede ser anterior: se vuelve a leer
      if (antes !== cambios) continue;
      pautas.value = versiones;
      confirmar(lunes, leido);
      return;
    }
  } catch (e) {
    console.error(e);
    errorLectura.value = claveError(e);
  }
}

function tablero(lunes) {
  if (!(lunes in semanas) || !pautas.value) return null;
  const pauta = raciones(pautaVigente(pautas.value, lunes));
  // La pauta de esta semana puede haber cambiado con el tablero ya iniciado
  return semanas[lunes] ? ajustar({ pauta, huecos: semanas[lunes] }) : crearTablero(lunes, pauta);
}

async function recuperar(lunes, error) {
  console.error(error);
  fallos++;
  tanda++;
  for (const [l, c] of Object.entries(confirmadas)) semanas[l] = c.huecos;
  // Puede que se guardara y se perdiera la respuesta, o que haya cambiado en otro dispositivo
  try {
    confirmar(lunes, await leerTablero(fichaId.value, lunes));
  } catch (e) {
    console.error(e);
  }
  // Lo tocado mientras tanto partía de una pantalla que ya no es la buena
  tanda++;
  for (const [l, c] of Object.entries(confirmadas)) semanas[l] = c.huecos;
  errorGuardado.value = claveError(error);
}

function aplicar(lunes, nuevo, clave = null) {
  semanas[lunes] = nuevo.huecos;
  errorGuardado.value = '';
  pendientes.value++;
  cambios++;
  usado.value = true;
  const mia = tanda;
  const huecos = huecosParaGuardar(nuevo);
  const comida = clave && comidaParaGuardar(nuevo, clave);
  cadena = cadena.then(async () => {
    if (mia === tanda) {
      try {
        const version = await guardarTablero(lunes, confirmadas[lunes].version, huecos, comida);
        confirmadas[lunes] = { version, huecos: nuevo.huecos };
        if (clave && borradores[clave] === buscarHueco(nuevo, clave).comida?.detalle) delete borradores[clave];
      } catch (e) {
        await recuperar(lunes, e);
      }
    }
    pendientes.value--;
  });
}

const semanaDe = (clave) => lunesDe(clave.split('_')[0]);
// Aplica una función del dominio; si no cambia nada, no se guarda
function cambiar(clave, accion, conComida = false) {
  const lunes = semanaDe(clave);
  const actual = tablero(lunes);
  const nuevo = accion(actual);
  if (nuevo !== actual) aplicar(lunes, nuevo, conComida ? clave : null);
}

alSalir(async (sinGuardar) => {
  if (sinGuardar) {
    tanda++;
    return;
  }
  const antes = fallos;
  await cadena;
  if (fallos !== antes) throw new Error('tablero_sin_guardar');
});
window.addEventListener('beforeunload', (e) => { if (pendientes.value) e.preventDefault(); });

export function useTablero() {
  return {
    tablero, leerSemana, errorLectura, errorGuardado, usado,
    pauta: (lunes) => pautaVigente(pautas.value ?? [], lunes),
    guardando: computed(() => pendientes.value > 0),
    mover: (origen, destino) => cambiar(origen, (t) => mover(t, origen, destino)),
    colocar: (proteina, destino) => cambiar(destino, (t) => colocar(t, proteina, destino)),
    retirar: (clave) => cambiar(clave, (t) => retirar(t, clave)),
    // Devuelve la tarjeta que ha sobrado, o null
    comer(clave, proteina) {
      let retirada = null;
      cambiar(clave, (t) => {
        const anterior = buscarHueco(t, clave).comida;
        const r = registrar(t, clave, proteina, hoy.value);
        retirada = r.retirada;
        return r.tablero === t ? t : detallar(r.tablero, clave, detalleTrasCorregir(anterior, proteina));
      }, true);
      return retirada;
    },
    // Indica si la comida seguía registrada
    detallar(clave, detalle) {
      if (!buscarHueco(tablero(semanaDe(clave)), clave)?.comida) return false;
      borradores[clave] = detalle;
      cambiar(clave, (t) => detallar(t, clave, detalle), true);
      return true;
    },
    // Si no se pudo guardar, lo escrito no se pierde: vuelve a salir en el formulario
    borrador: (clave) => borradores[clave] ?? null,
    borrarComida: (clave) => cambiar(clave, (t) => borrarRegistro(t, clave), true)
  };
}
