// Datos ficticios de la fase 0. Viven en memoria: al recargar vuelven al inicio.
// En la fase 4 los sustituyen las consultas de src/datos/.
import { reactive, watch } from 'vue';
import { lunesDe, sumarDias } from '../dominio/fechas.js';
import {
  borrarRegistro, claveHueco, colocar, crearTablero, mover, registrar, retirar
} from '../dominio/tablero.js';
import { hoy } from './useHoy.js';

const PAUTA = {
  huevo: 4,
  carne_blanca: 3,
  pescado_blanco: 2,
  legumbre: 2,
  pescado_azul: 1,
  carne_roja: 1,
  queso: 1
};
export const PROTEINAS = Object.keys(PAUTA);

const MENU = [
  'pescado_azul', 'carne_blanca',
  'legumbre', 'huevo',
  'carne_blanca', 'pescado_blanco',
  'carne_roja', 'huevo',
  'legumbre', 'queso',
  'pescado_blanco', 'huevo',
  'carne_blanca', 'huevo'
];

const tableros = reactive({});

function iniciarMuestra() {
  const lunes = lunesDe(hoy.value);
  const anterior = sumarDias(lunes, -7);

  let pasada = crearTablero(anterior, PAUTA, MENU);
  for (const [i, h] of pasada.huecos.entries()) {
    pasada = registrar(pasada, h.clave, MENU[i], hoy.value).tablero;
  }
  tableros[anterior] = pasada;

  // El viernes por la noche queda libre, con una tarjeta por colocar
  let actual = retirar(
    crearTablero(lunes, PAUTA, MENU),
    claveHueco(sumarDias(lunes, 4), 'cena')
  );
  // La comida del lunes queda sin apuntar, para probar el ejemplo de PLAN.md 2.3
  for (const [i, h] of actual.huecos.entries()) {
    if (i > 0 && h.fecha < hoy.value && h.fecha !== sumarDias(lunes, 4)) {
      actual = registrar(actual, h.clave, MENU[i], hoy.value).tablero;
    }
  }
  tableros[lunes] = actual;
}

iniciarMuestra();

watch(hoy, () => {
  const lunes = lunesDe(hoy.value);
  tableros[lunes] ??= crearTablero(lunes, PAUTA, MENU);
});

// Aplica una función del dominio al tablero de la semana e indica si cambió algo.
function cambiar(lunes, nuevo) {
  const cambia = nuevo !== tableros[lunes];
  if (cambia) tableros[lunes] = nuevo;
  return cambia;
}
const semanaDe = (clave) => lunesDe(clave.split('_')[0]);

export function useMuestra() {
  return {
    hoy,
    tablero: (lunes) => tableros[lunes],
    mover(origen, destino) {
      const lunes = semanaDe(origen);
      return cambiar(lunes, mover(tableros[lunes], origen, destino));
    },
    colocar(proteina, destino) {
      const lunes = semanaDe(destino);
      return cambiar(lunes, colocar(tableros[lunes], proteina, destino));
    },
    retirar(clave) {
      const lunes = semanaDe(clave);
      return cambiar(lunes, retirar(tableros[lunes], clave));
    },
    comer(clave, proteina) {
      const lunes = semanaDe(clave);
      const { tablero, retirada } = registrar(tableros[lunes], clave, proteina, hoy.value);
      cambiar(lunes, tablero);
      return retirada;
    },
    borrarComida(clave) {
      const lunes = semanaDe(clave);
      return cambiar(lunes, borrarRegistro(tableros[lunes], clave));
    }
  };
}
