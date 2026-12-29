// Lee las tablas de docs/diccionario.md, para comparar el documento con la base de datos.
import { readFileSync } from 'node:fs';

const sinTildes = (t) => t.normalize('NFD').replace(/\p{M}/gu, '');
const aId = (nombre) => sinTildes(nombre).toLowerCase().replace(/[^a-z0-9]+/g, '_');

export function leerDiccionario(ruta = 'docs/diccionario.md') {
  const filas = { categorias: [], alergenos: [], alimentos: [], tipos: [] };
  const descripciones = {};
  let seccion = '';
  let categoria = '';

  for (const linea of readFileSync(ruta, 'utf8').split(/\r?\n/)) {
    if (linea.startsWith('## ')) seccion = linea.slice(3).trim();
    if (linea.startsWith('### ')) categoria = linea.slice(4).trim();

    const d = linea.match(/^- (\w+): «(.+)» \/ «(.+)»$/);
    if (d && seccion === 'Tipos de registro') descripciones[d[1]] = [d[2], d[3]];

    if (!linea.startsWith('|') || linea.startsWith('|---')) continue;
    const c = linea.split('|').slice(1, -1).map((x) => x.trim());
    if (c[0] === 'id' || c[0] === 'Català') continue;

    if (seccion === 'Categorías') filas.categorias.push({ id: c[0], grupo: c[1], ca: c[2], es: c[3] });
    if (seccion === 'Alérgenos') filas.alergenos.push({ id: c[0], ca: c[1], es: c[2] });
    if (seccion === 'Tipos de registro') filas.tipos.push({ id: c[0], ca: c[1], es: c[2], unidad: c[3] });
    if (seccion === 'Alimentos') {
      const [, ca, enNombre] = c[0].match(/^(.*?)(?: \(alérgeno: (\w+)\))?$/);
      const alergenos = (enNombre ?? c[2] ?? '').split(',').map((x) => x.trim()).filter(Boolean);
      const cat = filas.categorias.find((x) => x.es === categoria);
      if (!cat) throw new Error(`Categoría desconocida: ${categoria}`);
      filas.alimentos.push({ id: aId(c[1]), categoria: cat.id, ca, es: c[1], alergenos: alergenos.sort() });
    }
  }
  for (const t of filas.tipos) [t.descripcion_ca, t.descripcion_es] = descripciones[t.id] ?? [null, null];
  return filas;
}
