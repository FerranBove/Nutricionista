import { supabase } from '../supabase.js';
import { comprobar } from './errores.js';

let promesa = null;

// Casi no cambian: se piden una vez por visita
export function leerDiccionarios() {
  promesa ??= Promise.all([
    supabase.from('alergenos').select('id, nombre_ca, nombre_es').order('nombre_ca'),
    supabase.from('categorias_alimento').select('id, grupo, nombre_ca, nombre_es').order('orden'),
    supabase.from('alimentos').select('id, categoria_id, nombre_ca, nombre_es').order('nombre_ca')
  ])
    .then(([alergenos, categorias, alimentos]) => ({
      alergenos: comprobar(alergenos), categorias: comprobar(categorias), alimentos: comprobar(alimentos)
    }))
    .catch((error) => {
      promesa = null;
      throw error;
    });
  return promesa;
}
