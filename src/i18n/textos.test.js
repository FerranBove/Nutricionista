import { expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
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

it('todas las claves escritas en el código existen', () => {
  const claves = new Set(aplanar(ca).map(([k]) => k));
  const secciones = Object.keys(ca).join('|');
  const usadas = new RegExp(`['"]((?:${secciones})\\.\\w+(?:\\.\\w+)*)['"]`, 'g');
  let vistas = 0;
  for (const archivo of readdirSync('src', { recursive: true }).filter((f) => /\.(vue|js)$/.test(f) && !f.endsWith('.test.js'))) {
    for (const [, clave] of readFileSync(`src/${archivo}`, 'utf8').matchAll(usadas)) {
      vistas++;
      expect(claves.has(clave), `${archivo}: ${clave}`).toBe(true);
    }
  }
  expect(vistas).toBeGreaterThan(100);
});
