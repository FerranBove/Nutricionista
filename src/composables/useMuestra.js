// Datos ficticios de la fase 0. Viven en memoria: al recargar vuelven al inicio.
// En las fases 2 y 4 los sustituyen las consultas de src/datos/.
import { reactive, ref } from 'vue';
import { aTexto, diasDeSemana, lunesDe, sumarDias } from '../dominio/fechas.js';
import {
  borrarRegistro, claveHueco, colocar, crearTablero, mover, registrar, retirar
} from '../dominio/tablero.js';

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

export const OBJETIVOS = [
  { tipo: 'verdura', unidad: 'veces', sentido: 'min', periodo: 'semana', metrica: 'suma', valor: 11 },
  { tipo: 'fruta', unidad: 'veces', sentido: 'min', periodo: 'dia', metrica: 'suma', valor: 1 },
  { tipo: 'chocolate', unidad: 'veces', sentido: 'max', periodo: 'dia', metrica: 'suma', valor: 1 },
  { tipo: 'dulce', unidad: 'veces', sentido: 'max', periodo: 'semana', metrica: 'suma', valor: 1 },
  { tipo: 'salado', unidad: 'veces', sentido: 'max', periodo: 'semana', metrica: 'suma', valor: 2 },
  { tipo: 'cerveza_vino_refresco', unidad: 'veces', sentido: 'max', periodo: 'semana', metrica: 'suma', valor: 4 },
  { tipo: 'destilado', unidad: 'veces', sentido: 'max', periodo: 'semana', metrica: 'suma', valor: 1 },
  { tipo: 'cardio', unidad: 'minutos', sentido: 'min', periodo: 'semana', metrica: 'dias', valor: 4, umbral_diario: 60 },
  { tipo: 'fuerza', unidad: 'si_no', sentido: 'min', periodo: 'semana', metrica: 'dias', valor: 2, umbral_diario: 1 }
];

// Un día por columna, de lunes a domingo
const REGISTROS = {
  verdura: [2, 1, 2, 2, 1, 2, 2],
  fruta: [1, 2, 1, 0, 1, 1, 2],
  chocolate: [1, 0, 1, 1, 0, 1, 0],
  dulce: [0, 0, 0, 0, 0, 1, 0],
  salado: [1, 0, 0, 1, 0, 1, 0],
  cerveza_vino_refresco: [1, 0, 0, 0, 1, 1, 0],
  destilado: [0, 0, 0, 0, 0, 0, 0],
  cardio: [60, 0, 75, 0, 60, 0, 30],
  fuerza: [0, 1, 0, 0, 1, 0, 0]
};

const hoy = ref(aTexto(new Date()));
const registros = reactive({});
const tableros = reactive({});

function apuntarDia(fecha, d) {
  registros[fecha] = Object.fromEntries(
    Object.entries(REGISTROS).map(([tipo, dias]) => [tipo, dias[d]])
  );
}

function iniciarMuestra() {
  const lunes = lunesDe(hoy.value);
  const anterior = sumarDias(lunes, -7);

  let pasada = crearTablero(anterior, PAUTA, MENU);
  for (const [i, h] of pasada.huecos.entries()) {
    pasada = registrar(pasada, h.clave, MENU[i], hoy.value).tablero;
  }
  tableros[anterior] = pasada;
  diasDeSemana(anterior).forEach(apuntarDia);
  delete registros[sumarDias(anterior, 3)].fruta;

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
  diasDeSemana(lunes).forEach((fecha, d) => {
    if (fecha < hoy.value) apuntarDia(fecha, d);
  });
  registros[hoy.value] = { verdura: 1, fruta: 1, cardio: 45 };
}

iniciarMuestra();

// La app puede quedarse abierta de un día para otro
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  hoy.value = aTexto(new Date());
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
    valor: (fecha, tipo) => registros[fecha]?.[tipo] ?? null,
    apuntar(fecha, tipo, valor) {
      registros[fecha] ??= {};
      registros[fecha][tipo] = valor;
    },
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
