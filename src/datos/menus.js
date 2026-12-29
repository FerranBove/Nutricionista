import { ordenarHuecos } from '../dominio/menus.js';
import { supabase } from '../supabase.js';
import { comprobar, comprobarUna } from './errores.js';
import { leerEntero } from './paginas.js';

// Del más reciente al más antiguo. El paciente solo recibe los publicados (RLS).
export const leerMenus = async (pacienteId) =>
  (await leerEntero(() => supabase.from('menus')
    .select('id, nombre, estado, vigente_desde, publicado_at, pauta_id, huecos:menu_huecos(dia, momento, proteina_id, plato_id, bloqueado)')
    .eq('paciente_id', pacienteId).order('vigente_desde', { ascending: false }).order('id')))
    .map((m) => ({ ...m, huecos: ordenarHuecos(m.huecos) }));

// Devuelve el id
export const guardarMenu = async (pacienteId, pautaId, menu) =>
  comprobar(await supabase.rpc('guardar_menu', {
    p_id: menu.id, p_paciente_id: pacienteId, p_pauta_id: pautaId, p_nombre: menu.nombre,
    p_vigente_desde: menu.vigente_desde, p_huecos: menu.huecos
  }));

// revisado: lo que se veía al confirmar. Si ya no coincide con lo guardado, no se publica.
export const publicarMenu = async (id, revisado) =>
  comprobar(await supabase.rpc('publicar_menu', { p_id: id, p_revisado: revisado }));

// Cambia uno ya publicado. revisado: las alergias que se veían al confirmar y el menú como se abrió.
export const corregirMenu = async (menu, revisado) =>
  comprobar(await supabase.rpc('corregir_menu', {
    p_id: menu.id, p_nombre: menu.nombre, p_huecos: menu.huecos, p_revisado: revisado
  }));

// Los de todos los pacientes del nutricionista, con sus alergias
export const leerPublicados = () =>
  leerEntero(() => supabase.from('menus')
    .select(`id, estado, vigente_desde, huecos:menu_huecos(proteina_id, plato_id),
      paciente:pacientes(id, nombre, apellidos, otras_alergias, dias_taper, paciente_alergenos(alergeno_id), paciente_alimentos(alimento_id, motivo))`)
    .eq('estado', 'publicado').order('id'));

// El paciente deja de verlo. Se puede cambiar y volver a publicar.
export const despublicarMenu = async (id) =>
  comprobarUna(await supabase.from('menus').update({ estado: 'borrador' }).eq('id', id).eq('estado', 'publicado').select('id'));

// estado: el que se veía. Si ha cambiado en otro dispositivo, no se borra.
export const borrarMenu = async (id, estado) =>
  comprobarUna(await supabase.from('menus').delete().eq('id', id).eq('estado', estado).select('id'));
