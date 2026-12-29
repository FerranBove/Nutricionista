import { describe, expect, it } from 'vitest';
import { aTexto, diaSemana, diasDeSemana, lunesDe, sumarDias, conArticulo } from './fechas.js';

describe('fechas', () => {
  it('usa el día local también justo después de medianoche', () => {
    expect(aTexto(new Date(2026, 6, 15, 0, 5))).toBe('2026-07-15');
    expect(aTexto(new Date(2026, 6, 15, 23, 59))).toBe('2026-07-15');
  });

  it('la semana va de lunes a domingo', () => {
    expect(diaSemana('2026-12-28')).toBe(1);
    expect(diaSemana('2027-01-03')).toBe(7);
    expect(lunesDe('2026-12-28')).toBe('2026-12-28');
    expect(lunesDe('2027-01-03')).toBe('2026-12-28');
  });

  it('cruza el cambio de año', () => {
    expect(diasDeSemana('2026-12-28')).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
      '2027-01-01', '2027-01-02', '2027-01-03'
    ]);
  });

  it('no salta ni repite días en los cambios de hora', () => {
    expect(new Date(2026, 2, 29, 12).getTimezoneOffset())
      .not.toBe(new Date(2026, 2, 28, 12).getTimezoneOffset());
    expect(sumarDias('2026-03-28', 1)).toBe('2026-03-29');
    expect(sumarDias('2026-03-29', 1)).toBe('2026-03-30');
    expect(sumarDias('2026-10-25', 1)).toBe('2026-10-26');
    expect(sumarDias('2026-10-26', -1)).toBe('2026-10-25');
  });

  it('respeta los años bisiestos', () => {
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29');
  });
});
it('apostrofa el 1 y el 11 solo en catalán', () => {
  expect(conArticulo('ca', 'de', '2026-12-01', '1 de desembre')).toBe("de l'1 de desembre");
  expect(conArticulo('ca', 'a', '2026-12-11', '11 de desembre')).toBe("a l'11 de desembre");
  expect(conArticulo('ca', 'de', '2026-12-21', '21 de desembre')).toBe('del 21 de desembre');
  expect(conArticulo('es', 'a', '2026-12-01', '1 de diciembre')).toBe('al 1 de diciembre');
});
