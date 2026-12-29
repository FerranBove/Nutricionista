import { expect, it } from 'vitest';
import { conDiferencias, cumplimientoDesde, puntos, semanasDesde } from './mediciones.js';

const m = (fecha, peso_kg, cadera_cm = null) => ({ id: fecha, fecha, peso_kg, cintura_max_cm: null, cintura_min_cm: null, cadera_cm });

it('compara con la anterior y con la primera, sin restos de decimales', () => {
  const [ultima, segunda, primera] = conDiferencias([m('2026-03-01', 70.3), m('2026-01-01', 71), m('2026-02-01', 70.1)]);
  expect(ultima.fecha).toBe('2026-03-01');
  expect(ultima.valores.peso_kg).toEqual({ valor: 70.3, anterior: 0.2, primero: -0.7 });
  expect(segunda.valores.peso_kg).toEqual({ valor: 70.1, anterior: -0.9, primero: -0.9 });
  expect(primera.valores.peso_kg).toEqual({ valor: 71, anterior: null, primero: null });
});
it('si falta una medida, compara con la última que sí la tenía', () => {
  const [ultima, segunda] = conDiferencias([m('2026-01-01', 70, 100), m('2026-02-01', 69), m('2026-03-01', 68, 98)]);
  expect(segunda.valores.cadera_cm).toEqual({ valor: null, anterior: null, primero: null });
  expect(ultima.valores.cadera_cm).toEqual({ valor: 98, anterior: -2, primero: -2 });
  expect(puntos([m('2026-02-01', 69), m('2026-01-01', 70, 100)], 'cadera_cm')).toEqual([{ fecha: '2026-01-01', valor: 100 }]);
});
it('solo cuenta semanas enteras y terminadas', () => {
  expect(semanasDesde('2026-12-09', '2026-12-29')).toEqual(['2026-12-14', '2026-12-21']);
  expect(semanasDesde('2026-12-14', '2026-12-29')).toEqual(['2026-12-14', '2026-12-21']);
  expect(semanasDesde('2026-12-28', '2026-12-29')).toEqual([]);
  expect(semanasDesde('2020-01-06', '2026-12-29')).toHaveLength(26);
});
it('resume el cumplimiento sin contar semanas sin objetivo', () => {
  const o = { sentido: 'min', periodo: 'semana', metrica: 'suma', valor: 7 };
  const valores = { '2026-12-07': 7, '2026-12-14': 3 };
  const r = cumplimientoDesde(['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'], '2026-12-29',
    (l) => (l >= '2026-12-07' ? o : undefined), (d) => valores[d] ?? null);
  expect(r).toEqual({ cumplidas: 1, falladas: 0, incompletas: 2, total: 3 });
});
