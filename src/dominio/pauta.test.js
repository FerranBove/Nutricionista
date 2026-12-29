import { describe, expect, it } from 'vitest';
import { leerDiccionario } from '../../tests/bd/leerDiccionario.js';
import {
  MAX_RACIONES, PLANTILLA_PAUTA, PROTEINAS, cantidadDe, cantidadesDeFilas, filasDeCantidades,
  pautaVigente, raciones, sumaRaciones
} from './pauta.js';

describe('plantilla', () => {
  it('suma 14 raciones', () => expect(sumaRaciones(PLANTILLA_PAUTA)).toBe(MAX_RACIONES));
  it('no repite ninguna cantidad y solo usa ids del diccionario', () => {
    const ids = new Set(leerDiccionario().alimentos.map((a) => a.id));
    const claves = PLANTILLA_PAUTA.cantidades.map((c) => `${c.momento} ${c.categoria_id} ${c.alimento_id}`);
    expect(new Set(claves).size).toBe(claves.length);
    for (const c of PLANTILLA_PAUTA.cantidades) {
      expect(c.alimento_id ? ids.has(c.alimento_id) : PROTEINAS.includes(c.categoria_id), JSON.stringify(c)).toBe(true);
    }
  });
});

describe('cantidades', () => {
  const buscar = (momento, alimento, categoria) => cantidadDe(PLANTILLA_PAUTA, momento, { alimento, categoria });
  it('manda el alimento concreto y después su categoría', () => {
    expect(buscar('cena', 'queso_curado', 'queso').cantidad).toBe(40);
    expect(buscar('cena', 'merluza', 'pescado_blanco').cantidad).toBe(240);
    const pauta = { cantidades: [{ momento: 'cena', categoria_id: 'queso', cantidad: 1 }, { momento: 'cena', alimento_id: 'queso_curado', cantidad: 2 }] };
    expect(cantidadDe(pauta, 'cena', { alimento: 'queso_curado', categoria: 'queso' }).cantidad).toBe(2);
  });
  it('lo que falta es «sin definir», no lo de la otra comida', () => {
    expect(buscar('cena', 'garbanzo', 'legumbre')).toBeNull();
    expect(buscar('comida', 'pan', 'hidrato')).toBeNull();
    expect(cantidadDe(null, 'cena', { categoria: 'huevo' })).toBeNull();
  });
  it('la tabla va y vuelve sin perder ni inventar nada', () => {
    const filas = filasDeCantidades(PLANTILLA_PAUTA.cantidades);
    expect(filas.slice(0, 7).map((f) => f.categoria_id)).toEqual(PROTEINAS);
    const vuelta = cantidadesDeFilas(filas);
    expect(vuelta).toHaveLength(PLANTILLA_PAUTA.cantidades.length);
    expect(vuelta).toEqual(expect.arrayContaining(PLANTILLA_PAUTA.cantidades));
  });
  it('un campo borrado queda sin definir', () => {
    const [huevo] = filasDeCantidades([]);
    huevo.cena.cantidad = '';
    expect(cantidadesDeFilas([huevo])).toEqual([]);
  });
});

it('en cada semana vale la última versión que ya ha empezado', () => {
  const pautas = [{ vigente_desde: '2026-12-28' }, { vigente_desde: '2026-12-07' }, { vigente_desde: '2027-01-04' }];
  expect(pautaVigente(pautas, '2026-12-21').vigente_desde).toBe('2026-12-07');
  expect(pautaVigente(pautas, '2026-12-28').vigente_desde).toBe('2026-12-28');
  expect(pautaVigente(pautas, '2026-11-30')).toBeNull();
  expect(raciones(null)).toEqual({});
});
