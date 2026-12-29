import { expect, it } from 'vitest';
import { exportacion, nombreArchivo } from './exportacion.js';

const DATOS = {
  ficha: {
    id: 'f', nutricionista_id: 'n', usuario_id: 'u', nombre: 'Prova', notas_privadas: { texto: 'secret' },
    paciente_alergenos: [{ alergeno_id: 'gluten' }], paciente_alimentos: [{ alimento_id: 'ajo', motivo: 'no_gusta' }]
  },
  pautas: [{ id: 'pa', paciente_id: 'f' }],
  menus: [{ id: 'm', paciente_id: 'f', pauta_id: 'pa', huecos: [{ dia: 1, plato_id: 'p1' }, { dia: 2, plato_id: null }] }],
  comidas: [{ fecha: '2026-12-01', alimento_proteina_id: 'pollo', plato_id: null }],
  mediciones: [{ fecha: '2026-12-01', peso_kg: 70 }],
  platos: [{ id: 'p1', nombre_ca: 'Plat', alimentos: [{ alimento_id: 'pasta' }] }, { id: 'p2', nombre_ca: 'Altre', alimentos: [{ alimento_id: 'huevo' }] }],
  alimentos: ['ajo', 'pollo', 'pasta', 'huevo'].map((id) => ({ id, nombre_ca: `${id} ca`, nombre_es: null })),
  alergenos: [{ id: 'gluten', nombre_ca: 'Gluten', nombre_es: 'Gluten' }, { id: 'soja', nombre_ca: 'Soja', nombre_es: 'Soja' }]
};

it('incluye los datos, los platos usados y los nombres, sin identificadores internos', () => {
  const r = exportacion(DATOS, { hoy: '2026-12-29', notasPrivadas: false });
  expect(r).toMatchObject({ formato: 1, exportado: '2026-12-29', ficha: { nombre: 'Prova' }, mediciones: [{ peso_kg: 70 }] });
  expect(r.platos.map((p) => p.id)).toEqual(['p1']);
  expect(Object.keys(r.nombres.alimentos).sort()).toEqual(['ajo', 'pasta', 'pollo']);
  expect(r.nombres.alergenos).toEqual({ gluten: { ca: 'Gluten', es: 'Gluten' } });
  expect(JSON.stringify(r)).not.toMatch(/nutricionista_id|usuario_id|paciente_id/);
});
it('cada menú dice con qué pauta se hizo', () => {
  const r = exportacion(DATOS, { hoy: '2026-12-29', notasPrivadas: false });
  expect(r.menus[0].pauta_id).toBe(r.pautas[0].id);
});
it('las notas privadas solo salen si se piden, y el archivo dice si están', () => {
  expect([true, false].map((notasPrivadas) => exportacion(DATOS, { hoy: '2026-12-29', notasPrivadas }).notas_privadas_incluidas)).toEqual([true, false]);
  expect(JSON.stringify(exportacion(DATOS, { hoy: '2026-12-29', notasPrivadas: false }))).not.toContain('secret');
  expect(exportacion(DATOS, { hoy: '2026-12-29', notasPrivadas: true }).notas_privadas).toBe('secret');
});
it('nombre de archivo sencillo', () => {
  expect(nombreArchivo('Núria  Puig-Çà', '2026-12-29')).toBe('nuria-puig-ca-2026-12-29.json');
  expect(nombreArchivo('李', '2026-12-29')).toBe('paciente-2026-12-29.json');
});
