import { expect, it } from 'vitest';
import { createI18n } from 'vue-i18n';
import { evaluarPeriodo, evaluarSemana } from '../dominio/objetivos.js';
import ca from '../i18n/ca.json';
import { fraseProgreso } from './useProgreso.js';

const { t } = createI18n({ legacy: false, locale: 'ca', messages: { ca } }).global;
const HOY = '2026-12-30';
const frase = (o, dia, valores = {}) => fraseProgreso(t, o, evaluarPeriodo(o, dia, HOY, (d) => valores[d] ?? null));
const fruta = { sentido: 'min', periodo: 'dia', metrica: 'suma', valor: 1 };
const dulce = { sentido: 'max', periodo: 'semana', metrica: 'suma', valor: 1 };

it('un día pasado sin apuntar lo dice, en lugar de contar cero', () => {
  expect(frase(fruta, '2026-12-29')).toBe('Sense apuntar. Dades incompletes');
  expect(frase(fruta, '2026-12-29', { '2026-12-29': 0 })).toBe('0 de 1 al dia');
  expect(frase(fruta, HOY)).toBe('0 de 1 al dia');
});
it('avisa de los días que faltan en la semana', () => {
  expect(frase(dulce, HOY)).toBe("Te'n queda 1 aquesta setmana. Falten 2 dies per apuntar");
  expect(frase(dulce, '2026-12-21')).toContain('Dades incompletes');
});
it('un máximo de cero no dice que se haya llegado al máximo', () => {
  const nada = { ...dulce, valor: 0 };
  expect(frase(nada, HOY)).toContain("L'objectiu és no passar de zero");
  expect(frase(nada, HOY, { [HOY]: 1 })).toContain('Has passat el màxim');
});
it('resume en la semana un objetivo diario', () => {
  const r = evaluarSemana(fruta, '2026-12-28', HOY, (d) => (d === '2026-12-28' ? 1 : null));
  expect(fraseProgreso(t, fruta, r)).toBe('1 de 7 dies. Falta 1 dia per apuntar');
});
it('sin objetivo', () => expect(fraseProgreso(t, undefined, undefined)).toBe('Sense objectiu'));
