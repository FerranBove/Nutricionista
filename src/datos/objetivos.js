import { supabase } from '../supabase.js';
import { comprobar } from './errores.js';

const CAMPOS = 'tipo_id, vigente_desde, activo, sentido, periodo, metrica, valor, umbral_diario';

export const leerObjetivos = async (pacienteId) =>
  comprobar(await supabase.from('objetivos').select(CAMPOS).eq('paciente_id', pacienteId));

export const guardarObjetivos = async (pacienteId, desde, objetivos) =>
  comprobar(await supabase.rpc('guardar_objetivos', {
    p_paciente_id: pacienteId, p_vigente_desde: desde, p_objetivos: objetivos
  }));

export const quitarObjetivos = async (pacienteId, desde) =>
  comprobar(await supabase.from('objetivos').delete().eq('paciente_id', pacienteId).eq('vigente_desde', desde));
