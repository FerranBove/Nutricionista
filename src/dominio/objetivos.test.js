import { describe, expect, it } from 'vitest';
import { evaluar } from './objetivos.js';

const minimo = { sentido: 'min', periodo: 'semana', metrica: 'suma', valor: 3 };
const maximo = { sentido: 'max', periodo: 'semana', metrica: 'suma', valor: 2 };
const cardio = { sentido: 'min', periodo: 'semana', metrica: 'dias', valor: 2, umbral_diario: 60 };

describe('evaluar', () => {
  it('distingue sin apuntar de cero', () => {
    expect(evaluar(minimo, [0, null, undefined, 1])).toMatchObject({ total: 1, sinApuntar: 2 });
    expect(evaluar(minimo, [0, 0])).toMatchObject({ total: 0, sinApuntar: 0 });
  });

  it('un mínimo solo falla cuando el periodo ha terminado', () => {
    expect(evaluar(minimo, [1]).estado).toBe('en_curso');
    expect(evaluar(minimo, [1], true).estado).toBe('no_conseguido');
    expect(evaluar(minimo, [1, 2]).estado).toBe('conseguido');
  });

  it('un máximo pasa de dentro a al límite y a superado', () => {
    expect(evaluar(maximo, [1]).estado).toBe('dentro');
    expect(evaluar(maximo, [1, 1]).estado).toBe('al_limite');
    expect(evaluar(maximo, [1, 2]).estado).toBe('superado');
  });

  it('cuenta los días que llegan al umbral, sin sumar minutos', () => {
    expect(evaluar(cardio, [59, 60, 30, 30])).toMatchObject({ total: 1, estado: 'en_curso' });
    expect(evaluar(cardio, [60, 90]).estado).toBe('conseguido');
  });

  it('marca datos incompletos solo si el resultado podría cambiar', () => {
    expect(evaluar(maximo, [1, null], true).incompleto).toBe(true);
    expect(evaluar(minimo, [1, null], true).incompleto).toBe(true);
    expect(evaluar(minimo, [3, null], true).incompleto).toBe(false);
    expect(evaluar(maximo, [3, null], true).incompleto).toBe(false);
    expect(evaluar(maximo, [1, null]).incompleto).toBe(false);
  });
});
