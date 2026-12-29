import { supabase } from '../supabase.js';
import { huecosGuardados } from '../dominio/tablero.js';
import { sumarDias } from '../dominio/fechas.js';
import { comprobar } from './errores.js';
import { leerEntero } from './paginas.js';

const COMIDA = `fecha, momento, proteina_id, alimento_proteina_id, cantidad_proteina, unidad_proteina,
  alimento_hidrato_id, cantidad_hidrato, estado_hidrato, verdura_g, raciones_verdura, plato_id, nota`;

export const leerComidas = (pacienteId, desde, hasta) =>
  leerEntero(() => supabase.from('comidas').select(COMIDA)
    .eq('paciente_id', pacienteId).gte('fecha', desde).lte('fecha', hasta).order('fecha').order('momento'));

// { version, huecos }. Versión 0 y huecos null: la semana aún no se ha iniciado.
export async function leerTablero(pacienteId, lunes) {
  const domingo = sumarDias(lunes, 6);
  // La versión se lee antes: si algo cambia entremedias, guardar fallará y se volverá a leer
  const [semana] = comprobar(await supabase.from('tablero_semanas').select('version')
    .eq('paciente_id', pacienteId).eq('semana', lunes));
  if (!semana) return { version: 0, huecos: null };
  const [huecos, comidas] = await Promise.all([
    supabase.from('tablero_huecos').select('fecha, momento, proteina_id, sugerida_id')
      .eq('paciente_id', pacienteId).gte('fecha', lunes).lte('fecha', domingo).then(comprobar),
    leerComidas(pacienteId, lunes, domingo)
  ]);
  return { version: semana.version, huecos: huecosGuardados(lunes, huecos, comidas) };
}

// Devuelve la versión nueva
export const guardarTablero = async (lunes, version, huecos, comida) =>
  comprobar(await supabase.rpc('guardar_tablero', {
    p_semana: lunes, p_version: version, p_huecos: huecos, p_comida: comida
  }));
