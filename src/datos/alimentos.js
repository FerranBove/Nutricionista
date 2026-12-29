import { supabase } from '../supabase.js';
import { olvidarDiccionarios } from './diccionarios.js';
import { comprobar, comprobarUna } from './errores.js';

// a = { id (null si es nuevo), categoria_id, nombre_ca, nombre_es, alergenos: [id] }
export async function guardarAlimento(a) {
  const id = comprobar(await supabase.rpc('guardar_alimento', {
    p_id: a.id, p_categoria_id: a.categoria_id, p_nombre_ca: a.nombre_ca, p_nombre_es: a.nombre_es, p_alergenos: a.alergenos
  }));
  olvidarDiccionarios();
  return id;
}

export async function borrarAlimento(id) {
  comprobarUna(await supabase.from('alimentos').delete().eq('id', id).select('id'));
  olvidarDiccionarios();
}
