import { supabase } from '../supabase.js';
import { comprobar, comprobarUna } from './errores.js';
import { leerEntero } from './paginas.js';

// De la más reciente a la más antigua
export const leerNotas = (pacienteId) =>
  leerEntero(() => supabase.from('notas_consulta').select('id, texto, tratada, created_at')
    .eq('paciente_id', pacienteId).order('created_at', { ascending: false }).order('id'));

export const crearNota = async (pacienteId, texto) =>
  comprobar(await supabase.from('notas_consulta').insert({ paciente_id: pacienteId, texto }));

export const marcarNota = async (id, tratada) =>
  comprobarUna(await supabase.from('notas_consulta').update({ tratada }).eq('id', id).select('id'));

export const borrarNota = async (id) =>
  comprobarUna(await supabase.from('notas_consulta').delete().eq('id', id).select('id'));
