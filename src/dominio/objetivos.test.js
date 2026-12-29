import { describe, expect, it } from 'vitest';
import {
  PLANTILLA_OBJETIVOS, TIPOS, evaluar, evaluarPeriodo, evaluarSemana, vigentes
} from './objetivos.js';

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

  it('con un máximo de cero, no tomar nada es estar dentro', () => {
    const nada = { ...maximo, valor: 0 };
    expect(evaluar(nada, [0, 0]).estado).toBe('dentro');
    expect(evaluar(nada, [null, 0], true).incompleto).toBe(true);
    expect(evaluar(nada, [1]).estado).toBe('superado');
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

describe('versiones', () => {
  const v = (tipo_id, vigente_desde, valor, activo = true) => ({ tipo_id, vigente_desde, valor, activo });
  const VERSIONES = [v('fruta', '2026-12-28', 2), v('fruta', '2026-12-14', 1), v('dulce', '2026-12-14', 1), v('dulce', '2026-12-28', 1, false)];

  it('cada semana usa la versión vigente ese lunes', () => {
    expect(vigentes(VERSIONES, '2026-12-07')).toEqual({});
    expect(vigentes(VERSIONES, '2026-12-21').fruta.valor).toBe(1);
    expect(vigentes(VERSIONES, '2026-12-28').fruta.valor).toBe(2);
    expect(vigentes(VERSIONES, '2027-01-04').fruta.valor).toBe(2);
  });
  it('un objetivo desactivado deja de estar desde ese lunes, no antes', () => {
    expect(vigentes(VERSIONES, '2026-12-21').dulce).toBeTruthy();
    expect(vigentes(VERSIONES, '2026-12-28').dulce).toBeUndefined();
  });
  it('la plantilla cubre todos los tipos', () => {
    expect(PLANTILLA_OBJETIVOS.map((o) => o.tipo_id)).toEqual(TIPOS.map((x) => x.id));
  });
});

describe('día y semana', () => {
  const LUNES = '2026-12-28';
  const fruta = { sentido: 'min', periodo: 'dia', metrica: 'suma', valor: 1 };
  const chocolate = { sentido: 'max', periodo: 'dia', metrica: 'suma', valor: 1 };
  const con = (valores) => (d) => valores[(Date.parse(d) - Date.parse(LUNES)) / 86400000] ?? null;

  it('la semana en curso solo mira hasta hoy, y hoy no cuenta como día que falta', () => {
    const r = evaluarSemana(minimo, LUNES, '2026-12-30', con([1, null, null, 5]));
    expect(r).toMatchObject({ total: 1, estado: 'en_curso', faltan: 1, terminado: false });
  });
  it('el domingo la semana sigue abierta; el lunes siguiente ha terminado', () => {
    expect(evaluarSemana(minimo, LUNES, '2027-01-03', con([1])).estado).toBe('en_curso');
    expect(evaluarSemana(minimo, LUNES, '2027-01-04', con([1]))).toMatchObject({ estado: 'no_conseguido', faltan: 6, incompleto: true });
  });
  it('resume un objetivo diario en días cumplidos, sin contar los que no tienen dato', () => {
    expect(evaluarSemana(fruta, LUNES, '2027-01-04', con([1, 2, 0, null, 1, 1, 1]))).toMatchObject({ cumplidos: 5, dias: 7, incompleto: true });
    expect(evaluarSemana(chocolate, LUNES, '2027-01-04', con([0, 1, 2, null, 0, 0, 0]))).toMatchObject({ cumplidos: 5 });
  });
  it('un mínimo diario de hoy está en curso y el de ayer ya no', () => {
    expect(evaluarPeriodo(fruta, '2026-12-29', '2026-12-29', con([])).estado).toBe('en_curso');
    expect(evaluarPeriodo(fruta, '2026-12-28', '2026-12-29', con([]))).toMatchObject({ estado: 'no_conseguido', incompleto: true });
  });
});
