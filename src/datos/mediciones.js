import { supabase } from '../supabase.js';
import { comprobar, comprobarUna } from './errores.js';
import { leerEntero } from './paginas.js';

const CAMPOS = 'id, fecha, peso_kg, cintura_max_cm, cintura_min_cm, cadera_cm';

export const leerMediciones = (pacienteId) =>
  leerEntero(() => supabase.from('mediciones').select(CAMPOS).eq('paciente_id', pacienteId).order('fecha'));

export async function guardarMedicion(pacienteId, id, datos) {
  const tabla = supabase.from('mediciones');
  const respuesta = id
    ? await tabla.update(datos).eq('id', id).select('id')
    : await tabla.insert({ ...datos, paciente_id: pacienteId }).select('id');
  // Una medición por día
  if (respuesta.error?.code === '23505') throw new Error('medicion_repetida');
  comprobarUna(respuesta);
}

export const borrarMedicion = async (id) =>
  comprobarUna(await supabase.from('mediciones').delete().eq('id', id).select('id'));
