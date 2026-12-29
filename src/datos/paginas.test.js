import { expect, it } from 'vitest';
import { PAGINA, leerEntero } from './paginas.js';

const tabla = (total) => {
  const filas = Array.from({ length: total }, (_, i) => i);
  // Como la API: nunca más de PAGINA filas; los dos extremos incluidos
  return () => ({ range: async (a, b) => ({ data: filas.slice(a, Math.min(b + 1, a + PAGINA)), error: null }) });
};
it('lee todas las filas, una vez cada una', async () => {
  for (const n of [0, 1, PAGINA - 1, PAGINA, PAGINA + 1, 2 * PAGINA + 5]) {
    expect(await leerEntero(tabla(n))).toEqual(Array.from({ length: n }, (_, i) => i));
  }
});
it('un error a mitad no devuelve una lista incompleta', async () => {
  const buena = tabla(PAGINA + 5);
  let n = 0;
  const consulta = () => (n++ ? { range: async () => ({ data: null, error: { message: 'x' } }) } : buena());
  await expect(leerEntero(consulta)).rejects.toThrow();
});
