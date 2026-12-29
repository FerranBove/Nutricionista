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
