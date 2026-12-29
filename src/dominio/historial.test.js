import { describe, expect, it } from 'vitest';
import {
  cumplimiento, fechaValida, hayAnterior, haySiguiente, mover, rango, semanasDelMes, sumarMeses
} from './historial.js';

describe('fechas del historial', () => {
  it('semanas de un mes, también las que quedan a caballo', () => {
    expect(semanasDelMes('2026-12-29')).toEqual(['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
    expect(semanasDelMes('2027-02-10')).toEqual(['2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22']);
    expect(semanasDelMes('2026-08-15')).toHaveLength(6);
  });
  it('cambia de mes sin saltarse los cortos', () => {
    expect(sumarMeses('2027-01-31', 1)).toBe('2027-02-01');
    expect(sumarMeses('2027-01-31', -1)).toBe('2026-12-01');
  });
  it('rango que hay que leer', () => {
    expect(rango('dia', '2026-12-30')).toEqual(['2026-12-28', '2027-01-03']);
    expect(rango('mes', '2027-02-10')).toEqual(['2027-02-01', '2027-02-28']);
  });
  it('no pasa de hoy, y al volver al periodo en curso se queda en hoy', () => {
    const hoy = '2026-12-30';
    expect(mover('dia', hoy, 1, hoy)).toBe(hoy);
    expect(mover('semana', '2026-12-22', 1, hoy)).toBe(hoy);
    expect(mover('mes', '2026-11-05', 1, hoy)).toBe(hoy);
    expect(mover('mes', hoy, -1, hoy)).toBe('2026-11-01');
    expect(mover('dia', '2020-01-06', -1, hoy)).toBe('2020-01-06');
  });
  it('hay siguiente solo si el periodo ya ha terminado', () => {
    expect(haySiguiente('mes', '2026-12-07', '2026-12-30')).toBe(false);
    expect(haySiguiente('mes', '2026-11-30', '2026-12-30')).toBe(true);
    expect(haySiguiente('semana', '2026-12-28', '2026-12-30')).toBe(false);
    expect(haySiguiente('dia', '2026-12-29', '2026-12-30')).toBe(true);
    expect(hayAnterior('mes', '2020-01-15')).toBe(false);
    expect(hayAnterior('mes', '2020-02-15')).toBe(true);
  });
  it('una fecha rara en la dirección se convierte en hoy', () => {
    for (const mala of [undefined, '', 'x', '2026-02-31', '2026-13-01', '2099-01-01']) expect(fechaValida(mala, '2026-12-30')).toBe('2026-12-30');
    expect(fechaValida('2026-12-01', '2026-12-30')).toBe('2026-12-01');
    expect(fechaValida('1999-01-01', '2026-12-30')).toBe('2020-01-06');
  });
});

describe('cumplimiento de una semana', () => {
  const LUNES = '2026-12-21';
  const DESPUES = '2026-12-30';
  const verdura = { sentido: 'min', periodo: 'semana', metrica: 'suma', valor: 7 };
  const dulce = { sentido: 'max', periodo: 'semana', metrica: 'suma', valor: 1 };
  const fruta = { sentido: 'min', periodo: 'dia', metrica: 'suma', valor: 1 };
  const de = (o, valores, hoy = DESPUES) =>
    cumplimiento(o, LUNES, hoy, (d) => valores[Number(d.slice(8)) - 21] ?? null).estado;

  it('mínimos y máximos terminados', () => {
    expect(de(verdura, [1, 1, 1, 1, 1, 1, 1])).toBe('cumplido');
    expect(de(verdura, [1, 0, 0, 0, 0, 0, 0])).toBe('no_cumplido');
    expect(de(dulce, [1, 0, 0, 0, 0, 0, 0])).toBe('cumplido');
    expect(de(dulce, [1, 1])).toBe('no_cumplido');
  });
  it('no da por bueno ni por malo lo que tiene días sin apuntar', () => {
    expect(de(verdura, [1, 1])).toBe('incompleto');
    expect(de(dulce, [0, 0])).toBe('incompleto');
    // Justo en el límite: uno más en los días que faltan ya lo superaría
    expect(de(dulce, [1])).toBe('incompleto');
    expect(de(verdura, [7])).toBe('cumplido');
    expect(de(fruta, [1, 1, 1])).toBe('incompleto');
    expect(de(fruta, [1, 0, 1])).toBe('no_cumplido');
    expect(de(fruta, [1, 1, 1, 1, 1, 1, 1])).toBe('cumplido');
  });
  it('en curso, sin datos, sin objetivo y futura', () => {
    expect(de(verdura, [1], '2026-12-22')).toBe('en_curso');
    expect(de(dulce, [0], '2026-12-22')).toBe('en_curso');
    expect(de(dulce, [2], '2026-12-22')).toBe('no_cumplido');
    expect(de(verdura, [])).toBe('sin_datos');
    expect(de(undefined, [1])).toBe('sin_objetivo');
    expect(de(verdura, [], '2026-12-20')).toBe('futura');
  });
});
