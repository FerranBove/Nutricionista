import { beforeAll, expect, it } from 'vitest';
import { crearBase } from './base.js';
import { leerDiccionario } from './leerDiccionario.js';

const doc = leerDiccionario();
let db;
beforeAll(async () => { db = await crearBase(); }, 60_000);
const filas = async (sql) => (await db.query(sql)).rows;
const porId = (lista) => [...lista].sort((a, b) => (a.id < b.id ? -1 : 1));

it('el documento se lee entero', () => {
  expect(doc.categorias).toHaveLength(13);
  expect(doc.alergenos).toHaveLength(14);
  expect(doc.tipos).toHaveLength(9);
  const ids = doc.alimentos.map((a) => a.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids).toEqual(expect.arrayContaining(['pina', 'champinon', 'pan_sin_gluten']));
  expect(doc.alimentos.find((a) => a.id === 'apio')).toMatchObject({ ca: 'Api', alergenos: ['apio'] });
  expect(doc.alimentos.find((a) => a.id === 'salsa_de_soja').alergenos).toEqual(['gluten', 'soja']);
});

it('la base de datos coincide con docs/diccionario.md', async () => {
  expect(await filas('select id, grupo, nombre_ca as ca, nombre_es as es from categorias_alimento order by orden'))
    .toEqual(doc.categorias);
  expect(porId(await filas('select id, nombre_ca as ca, nombre_es as es from alergenos'))).toEqual(porId(doc.alergenos));
  expect(await filas(`select id, nombre_ca as ca, nombre_es as es, unidad, descripcion_ca, descripcion_es
    from tipos_registro order by orden`)).toEqual(doc.tipos);
  expect(porId(await filas(`
    select a.id, categoria_id as categoria, nombre_ca as ca, nombre_es as es,
      array(select alergeno_id from alimento_alergenos where alimento_id = a.id order by 1) as alergenos
    from alimentos a`))).toEqual(porId(doc.alimentos));
});
