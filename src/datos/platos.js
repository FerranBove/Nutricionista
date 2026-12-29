import { supabase } from '../supabase.js';
import { comprobar, comprobarUna } from './errores.js';

const CAMPOS = `id, nombre_ca, nombre_es, preparacion_ca, preparacion_es, proteina_id, apto_comida, apto_cena, apto_taper,
  ingredientes_completos, archivado, alimentos:plato_alimentos(alimento_id, papel, opcional)`;
const TANDA = 500;

// El nutricionista lee los suyos; el paciente, los de sus menús publicados (RLS)
export async function leerPlatos() {
  const todos = [];
  for (;;) {
    const filas = comprobar(await supabase.from('platos').select(CAMPOS).order('id')
      .range(todos.length, todos.length + TANDA - 1));
    todos.push(...filas);
    if (filas.length < TANDA) return todos;
  }
}

export const guardarPlato = async (id, plato) =>
  comprobar(await supabase.rpc('guardar_plato', { p_id: id, p_plato: plato }));

export const archivarPlato = async (id, archivado) =>
  comprobarUna(await supabase.from('platos').update({ archivado }).eq('id', id).select('id'));

export const borrarPlato = async (id) =>
  comprobarUna(await supabase.from('platos').delete().eq('id', id).select('id'));
