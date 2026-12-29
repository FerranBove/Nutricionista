import { supabase } from '../supabase.js';
import { comprobar } from './errores.js';
import { leerEntero } from './paginas.js';

let promesa = null;

// Tras cambiar un alimento propio
export const olvidarDiccionarios = () => { promesa = null; };

// Casi no cambian: se piden una vez por visita
export function leerDiccionarios() {
  promesa ??= Promise.all([
    supabase.from('alergenos').select('id, nombre_ca, nombre_es').order('nombre_ca'),
    supabase.from('categorias_alimento').select('id, grupo, nombre_ca, nombre_es').order('orden'),
    leerEntero(() => supabase.from('alimentos').select('id, categoria_id, nombre_ca, nombre_es, nutricionista_id, alimento_alergenos(alergeno_id)').order('nombre_ca').order('id'))
  ])
    .then(([alergenos, categorias, alimentos]) => ({
      alergenos: comprobar(alergenos), categorias: comprobar(categorias),
      alimentos: alimentos.map(({ alimento_alergenos, ...a }) => ({ ...a, alergenos: alimento_alergenos.map((x) => x.alergeno_id) }))
    }))
    .catch((error) => {
      promesa = null;
      throw error;
    });
  return promesa;
}
