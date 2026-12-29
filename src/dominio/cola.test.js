import { expect, it } from 'vitest';
import { crearCola } from './cola.js';

it('guarda en orden, uno a uno, y solo el último valor de cada clave', async () => {
  const enviados = [];
  let soltar;
  const cola = crearCola({
    enviar: async (clave, valor) => {
      if (!enviados.length) await new Promise((r) => { soltar = r; });
      enviados.push([clave, valor]);
    }
  });
  const fin = cola.poner('a', 1);
  cola.poner('a', 2);
  cola.poner('b', 1);
  cola.poner('a', 3);
  soltar();
  await fin;
  expect(enviados).toEqual([['a', 1], ['a', 3], ['b', 1]]);
  expect(await cola.reintentar()).toBe(true);
});

it('si falla conserva lo pendiente, avisa y permite reintentar', async () => {
  let red = false;
  const estados = [];
  const guardado = {};
  const cola = crearCola({
    enviar: async (clave, valor) => {
      if (!red) throw new Error('sin red');
      guardado[clave] = valor;
    },
    alCambiar: (e) => estados.push(e)
  });
  await cola.poner('a', 1);
  await cola.poner('b', 2);
  expect(estados.at(-1)).toMatchObject({ pendientes: 2, error: { message: 'sin red' } });
  expect(cola.tiene('a')).toBe(true);
  expect(await cola.reintentar()).toBe(false);
  red = true;
  expect(await cola.reintentar()).toBe(true);
  expect(guardado).toEqual({ a: 1, b: 2 });
  expect(estados.at(-1)).toEqual({ pendientes: 0, error: null });
});

it('un registro rechazado no bloquea a los demás y se conserva', async () => {
  const guardado = {};
  let estado;
  const cola = crearCola({
    enviar: async (clave, valor) => {
      if (clave === 'malo') throw new Error('rechazado');
      guardado[clave] = valor;
    },
    detener: (e) => e.message === 'sin red',
    alCambiar: (e) => { estado = e; }
  });
  cola.poner('malo', 1);
  await cola.poner('b', 2);
  expect(guardado).toEqual({ b: 2 });
  expect(estado).toMatchObject({ pendientes: 1, error: { message: 'rechazado' } });
  expect(cola.claves()).toEqual(['malo']);
  cola.descartar();
  expect(estado).toEqual({ pendientes: 0, error: null });
});
