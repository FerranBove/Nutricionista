import { supabase } from '../supabase.js';
import { comprobar } from './errores.js';
import { leerEntero } from './paginas.js';

const CAMPOS = `id, vigente_desde, verdura_min_g, verdura_max_g, aceite_min_g, aceite_max_g,
  proteinas:pauta_proteinas(categoria_id, raciones),
  cantidades:pauta_cantidades(momento, categoria_id, alimento_id, cantidad, cantidad_cocido, unidad),
  tomas:pauta_tomas(toma, grupo_ca, grupo_es, texto_ca, texto_es, orden),
  consejos:pauta_consejos(texto_ca, texto_es, orden)`;
const porOrden = (filas) => filas.toSorted((a, b) => a.orden - b.orden);

// Todas las versiones, cada una entera
export const leerPautas = async (pacienteId) =>
  (await leerEntero(() => supabase.from('pautas').select(CAMPOS).eq('paciente_id', pacienteId).order('vigente_desde')))
    .map((p) => ({ ...p, tomas: porOrden(p.tomas), consejos: porOrden(p.consejos) }));

export const guardarPauta = async (pacienteId, desde, pauta) =>
  comprobar(await supabase.rpc('guardar_pauta', { p_paciente_id: pacienteId, p_vigente_desde: desde, p_pauta: pauta }));

export const quitarPauta = async (pacienteId, desde) =>
  comprobar(await supabase.from('pautas').delete().eq('paciente_id', pacienteId).eq('vigente_desde', desde));
