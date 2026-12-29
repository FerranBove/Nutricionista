import { expect, it } from 'vitest';
import { PLANTILLA_PAUTA } from './pauta.js';
import { conTopes, tienePesos, topeDeGrupo } from './topes.js';

// «[max]60 g de pa»
const ver = (texto, grupo) => conTopes(texto, grupo).map((x) => (x.tope ? `[${x.tope}]` : '') + x.texto).join('').replaceAll('\u00a0', ' ');

it('todo es máximo, menos la fruta y la verdura', () => {
  for (const g of ['Fruita', 'Fruta', 'fruites', 'Verdura', 'Fruita i verdura', 'Verdura y hortalizas', 'Fruta fresca']) expect(topeDeGrupo(g)).toBe('min');
  for (const g of ['Greixos', 'Pa i cereals', 'Fruits secs', 'Frutos secos', 'Làctic', 'Altres']) expect(topeDeGrupo(g)).toBe('max');
});
it('si mezcla fruta con otras cosas, no lo adivina', () => {
  for (const g of ['Fruita i làctic', 'Pan y fruta', 'Iogurt amb fruita']) expect(topeDeGrupo(g)).toBeNull();
  expect(ver('30 g de pa i 150 g de fruita', 'Altres')).toBe('30 g de pa i 150 g de fruita');
});
it('marca cada peso, y de un intervalo deja el número que manda', () => {
  expect(ver('Qualsevol fruita, 120-200 g', 'Fruita')).toBe('Qualsevol fruita, [min]120 g');
  expect(ver('10 – 15 g d\'oli', 'Greixos')).toBe('[max]15 g d\'oli');
  expect(ver('60 g de pa, o 40g de cereals', 'Pa')).toBe('[max]60 g de pa, o [max]40 g de cereals');
  expect(ver('200 ml de llet semi o 1 iogurt', 'Làctic')).toBe('[max]200 ml de llet semi o 1 iogurt');
  expect(ver('0,5 l', 'Altres')).toBe('[max]0,5 l');
});
it('no toca lo que no es un peso ni lo que ya lo dice', () => {
  for (const texto of ['Xocolata del 70 %', '1/2 l de llet', '2 galetes', 'mín. 120 g', 'com a màxim 60 g', 'máximo de 60 g', '']) expect(ver(texto, 'Altres')).toBe(texto);
});
it('con la plantilla, solo la fruta es mínimo, en los dos idiomas', () => {
  for (const x of PLANTILLA_PAUTA.tomas) for (const l of ['ca', 'es']) {
    const topes = conTopes(x[`texto_${l}`], x[`grupo_${l}`]).map((y) => y.tope).filter(Boolean);
    expect(topes.length > 0).toBe(tienePesos(x[`texto_${l}`]));
    expect(topes.every((y) => y === (x.grupo_es === 'Fruta' ? 'min' : 'max'))).toBe(true);
  }
});
