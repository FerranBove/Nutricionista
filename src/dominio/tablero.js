// Tablero semanal de proteínas (PLAN.md, 2.3).
//
// tablero = { pauta: { [proteina]: raciones }, huecos: [hueco × 14, en orden] }
// hueco   = { clave, fecha, momento, prevista, comida, sugerida }
//   prevista: proteína de la tarjeta colocada, o null
//   comida:   null si no se ha registrado; si no, { proteina, prevista }:
//             lo que se comió (null = sin proteína) y lo que tocaba, para poder deshacer
//   sugerida: proteína propuesta para un hueco que ha quedado libre
//
// Las funciones no modifican el tablero recibido. Si la acción no está
// permitida, devuelven ese mismo tablero.

import { diasDeSemana } from './fechas.js';

export const MOMENTOS = ['comida', 'cena'];

export const claveHueco = (fecha, momento) => `${fecha}_${momento}`;

// menu: 14 proteínas (o null) en orden: comida del lunes, cena del lunes…
export function crearTablero(lunes, pauta, menu = []) {
  const huecos = diasDeSemana(lunes).flatMap((fecha, d) =>
    MOMENTOS.map((momento, m) => ({
      clave: claveHueco(fecha, momento),
      fecha,
      momento,
      prevista: menu[d * 2 + m] ?? null,
      comida: null,
      sugerida: null
    }))
  );
  return { pauta, huecos };
}

export function buscarHueco(tablero, clave) {
  return tablero.huecos.find((h) => h.clave === clave);
}

export function resumen(tablero, proteina) {
  const pauta = tablero.pauta[proteina] ?? 0;
  const comidas = tablero.huecos.filter((h) => h.comida?.proteina === proteina).length;
  const colocadas = tablero.huecos.filter((h) => !h.comida && h.prevista === proteina).length;
  return {
    pauta,
    comidas,
    colocadas,
    porColocar: Math.max(0, pauta - comidas - colocadas),
    exceso: Math.max(0, comidas - pauta)
  };
}

// La sugerencia solo vale mientras el hueco siga libre y la proteína pendiente.
export function sugerenciaDe(tablero, hueco) {
  if (!hueco.sugerida || hueco.prevista || hueco.comida) return null;
  return resumen(tablero, hueco.sugerida).porColocar > 0 ? hueco.sugerida : null;
}

function conCambios(tablero, cambios) {
  return {
    ...tablero,
    huecos: tablero.huecos.map((h) => (cambios[h.clave] ? { ...h, ...cambios[h.clave] } : h))
  };
}

// Si la pauta baja con la semana ya iniciada, sobran tarjetas: se quitan las que
// estén más tarde. Así comidas + colocadas + por colocar vuelve a sumar la pauta.
export function ajustar(tablero) {
  const cambios = {};
  for (const proteina of new Set(tablero.huecos.filter((h) => !h.comida && h.prevista).map((h) => h.prevista))) {
    const { pauta, comidas, colocadas } = resumen(tablero, proteina);
    const caben = Math.max(0, pauta - comidas);
    if (colocadas <= caben) continue;
    const suyas = tablero.huecos.filter((h) => !h.comida && h.prevista === proteina);
    for (const h of suyas.slice(caben)) cambios[h.clave] = { prevista: null, sugerida: null };
  }
  return Object.keys(cambios).length ? conCambios(tablero, cambios) : tablero;
}

// Mueve una tarjeta a un hueco libre, o la intercambia con la que haya.
export function mover(tablero, origen, destino) {
  const de = buscarHueco(tablero, origen);
  const a = buscarHueco(tablero, destino);
  if (!de || !a || de === a || !de.prevista || de.comida || a.comida) return tablero;
  return conCambios(tablero, {
    [origen]: { prevista: a.prevista, sugerida: null },
    [destino]: { prevista: de.prevista, sugerida: null }
  });
}

// Pone una tarjeta pendiente. Si el hueco estaba ocupado, la otra queda por colocar.
export function colocar(tablero, proteina, destino) {
  const a = buscarHueco(tablero, destino);
  if (!a || a.comida || a.prevista === proteina) return tablero;
  if (resumen(tablero, proteina).porColocar === 0) return tablero;
  return conCambios(tablero, { [destino]: { prevista: proteina, sugerida: null } });
}

// Devuelve una tarjeta a «Por colocar».
export function retirar(tablero, clave) {
  const h = buscarHueco(tablero, clave);
  if (!h?.prevista || h.comida) return tablero;
  return conCambios(tablero, { [clave]: { prevista: null, sugerida: null } });
}

// Registra lo que se ha comido (proteina = null si no llevaba) y recoloca.
// Sirve también para corregir un registro anterior.
// Devuelve { tablero, retirada }, con retirada = { clave, proteina, sugerida } o null.
export function registrar(tablero, clave, proteina, hoy) {
  const h = buscarHueco(tablero, clave);
  if (!h || h.fecha > hoy) return { tablero, retirada: null };

  // Lo que ocupaba el hueco y ahora queda pendiente
  const desplazada = h.comida ? h.comida.proteina : h.prevista;
  const prevista = h.comida ? h.comida.prevista : h.prevista;
  let nuevo = conCambios(tablero, {
    [clave]: { prevista: null, sugerida: null, comida: { proteina, prevista } }
  });
  if (!proteina) return { tablero: nuevo, retirada: null };

  const { pauta, comidas, colocadas } = resumen(nuevo, proteina);
  if (colocadas === 0 || comidas + colocadas <= pauta) return { tablero: nuevo, retirada: null };

  // Sobra una tarjeta: se quita la que esté más tarde en la semana
  const ultima = nuevo.huecos.findLast((x) => !x.comida && x.prevista === proteina);
  const sugerida =
    desplazada && desplazada !== proteina && resumen(nuevo, desplazada).porColocar > 0
      ? desplazada
      : null;
  nuevo = conCambios(nuevo, { [ultima.clave]: { prevista: null, sugerida } });
  return { tablero: nuevo, retirada: { clave: ultima.clave, proteina, sugerida } };
}

// Deshace un registro. La tarjeta que tocaba vuelve a su hueco si sigue por
// colocar; las demás posiciones no se restauran.
export function borrarRegistro(tablero, clave) {
  const comida = buscarHueco(tablero, clave)?.comida;
  if (!comida) return tablero;
  const libre = conCambios(tablero, { [clave]: { comida: null, prevista: null, sugerida: null } });
  return comida.prevista ? colocar(libre, comida.prevista, clave) : libre;
}

// ------------------------------------------------ Guardado (guardar_tablero)

export const DETALLE_VACIO = {
  alimento_proteina_id: null, cantidad_proteina: null, unidad_proteina: null,
  alimento_hidrato_id: null, cantidad_hidrato: null, estado_hidrato: null,
  verdura_g: null, raciones_verdura: null, plato_id: null, nota: ''
};
const DE_PROTEINA = { plato_id: null, alimento_proteina_id: null, cantidad_proteina: null, unidad_proteina: null };

// Añade el detalle a una comida ya registrada
export const detallar = (tablero, clave, detalle) => {
  const comida = buscarHueco(tablero, clave)?.comida;
  return comida ? conCambios(tablero, { [clave]: { comida: { ...comida, detalle } } }) : tablero;
};

// Al corregir una comida se conserva su detalle, menos el de la proteína y el plato si ha cambiado
export const detalleTrasCorregir = (anterior, proteina) => {
  if (!anterior?.detalle) return { ...DETALLE_VACIO };
  return anterior.proteina === proteina ? anterior.detalle : { ...anterior.detalle, ...DE_PROTEINA };
};

export const tieneDetalle = (comida) =>
  Boolean(comida?.detalle) && Object.keys(DETALLE_VACIO).some((k) => comida.detalle[k] !== DETALLE_VACIO[k]);

// Lo guardado: en un hueco con comida, proteina_id es la que tocaba
export const huecosParaGuardar = (tablero) =>
  tablero.huecos.map((h) => ({
    fecha: h.fecha,
    momento: h.momento,
    proteina_id: h.comida ? h.comida.prevista : h.prevista,
    sugerida_id: h.sugerida
  }));

export function comidaParaGuardar(tablero, clave) {
  const { fecha, momento, comida } = buscarHueco(tablero, clave);
  if (!comida) return { fecha, momento, borrar: true };
  return { ...DETALLE_VACIO, ...comida.detalle, fecha, momento, proteina_id: comida.proteina };
}

// Los 14 huecos a partir de lo leído de la base de datos
export function huecosGuardados(lunes, huecos, comidas) {
  const buscar = (filas, h) => filas.find((f) => f.fecha === h.fecha && f.momento === h.momento);
  return crearTablero(lunes, {}).huecos.map((h) => {
    const hueco = buscar(huecos, h);
    const comida = buscar(comidas, h);
    const tocaba = hueco?.proteina_id ?? null;
    if (!comida) return { ...h, prevista: tocaba, sugerida: hueco?.sugerida_id ?? null };
    const detalle = Object.fromEntries(Object.keys(DETALLE_VACIO).map((k) => [k, comida[k]]));
    return { ...h, comida: { proteina: comida.proteina_id, prevista: tocaba, detalle } };
  });
}

// Raciones de verdura de las comidas de un día. Sin detalle no suman nada.
export const racionesDeVerdura = (huecos) =>
  huecos.reduce((s, h) => s + (h.comida?.detalle?.raciones_verdura ?? 0), 0);

// Total del contador de verdura (PLAN.md, 2.2). null = sin apuntar.
export const totalVerdura = (manual, deComidas) => (deComidas > 0 ? (manual ?? 0) + deComidas : manual);
