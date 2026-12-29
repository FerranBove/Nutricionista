import { crearToken, hashToken } from '../dominio/enlaces.js';
import { aParametros } from '../dominio/pacientes.js';
import { supabase } from '../supabase.js';
import { comprobar, comprobarUna } from './errores.js';

export const listarPacientes = async () =>
  comprobar(await supabase.from('pacientes').select('id, nombre, apellidos, archivado, usuario_id'));

export async function leerFicha(id) {
  const respuesta = await supabase
    .from('pacientes')
    .select('*, notas_privadas(texto), paciente_alergenos(alergeno_id), paciente_alimentos(alimento_id, motivo)')
    .eq('id', id)
    .maybeSingle();
  // Un identificador mal escrito en la dirección es lo mismo que no existir
  return respuesta.error?.code === '22P02' ? null : comprobar(respuesta);
}

export const guardarFicha = async (id, formulario) =>
  comprobar(await supabase.rpc('guardar_ficha', aParametros(id, formulario)));

export const archivarPaciente = async (id, archivado) =>
  comprobarUna(await supabase.from('pacientes').update({ archivado }).eq('id', id).select('id'));

export const borrarPaciente = async (id) =>
  comprobarUna(await supabase.from('pacientes').delete().eq('id', id).select('id'));

// token_hash no se puede leer: hay que nombrar las columnas
export const listarInvitaciones = async (pacienteId) =>
  comprobar(await supabase.from('invitaciones').select('id, caduca_at, usada_at, anulada_at').eq('paciente_id', pacienteId));

export async function crearInvitacion(pacienteId) {
  const token = crearToken();
  comprobar(await supabase.rpc('crear_invitacion', { p_paciente_id: pacienteId, p_token_hash: await hashToken(token) }));
  return token;
}

export const anularInvitacion = async (id) =>
  comprobarUna(await supabase.from('invitaciones').update({ anulada_at: new Date().toISOString() })
    .eq('id', id).is('usada_at', null).select('id'));
