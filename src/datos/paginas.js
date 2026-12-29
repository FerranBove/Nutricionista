import { comprobar } from './errores.js';

// La API devuelve 1000 filas como mucho: se piden de 1000 en 1000.
// consultar() crea la consulta, con un orden que no deje empates.
export const PAGINA = 1000;
export async function leerEntero(consultar) {
  const filas = [];
  for (;;) {
    const pagina = comprobar(await consultar().range(filas.length, filas.length + PAGINA - 1));
    filas.push(...pagina);
    if (pagina.length < PAGINA) return filas;
  }
}
