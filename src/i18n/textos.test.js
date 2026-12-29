import { expect, it } from 'vitest';
import ca from './ca.json';
import es from './es.json';

const aplanar = (o, pre = '') =>
  Object.entries(o).flatMap(([k, v]) =>
    typeof v === 'object' ? aplanar(v, `${pre}${k}.`) : [[pre + k, v]]
  );
const variables = (texto) => [...new Set(texto.match(/\{\w+\}/g) ?? [])].sort();

it('catalán y castellano tienen las mismas claves, sin textos vacíos', () => {
  expect(aplanar(es).map(([k]) => k).sort()).toEqual(aplanar(ca).map(([k]) => k).sort());
  for (const [k, v] of [...aplanar(ca), ...aplanar(es)]) expect(v.trim(), k).not.toBe('');
});

it('cada texto usa las mismas variables en los dos idiomas', () => {
  const enEs = Object.fromEntries(aplanar(es));
  for (const [k, v] of aplanar(ca)) expect(variables(enEs[k]), k).toEqual(variables(v));
});
