import { supabase } from '../supabase.js';
import { comprobar } from './errores.js';
import { leerEntero } from './paginas.js';

const CLAVE = 'paciente_id,fecha,tipo_id';

// { [fecha]: { [tipo]: valor } }
export async function leerRegistros(pacienteId, desde, hasta) {
  const filas = await leerEntero(() => supabase.from('registros_diarios').select('fecha, tipo_id, valor')
    .eq('paciente_id', pacienteId).gte('fecha', desde).lte('fecha', hasta).order('fecha').order('tipo_id'));
  const porFecha = {};
  for (const f of filas) (porFecha[f.fecha] ??= {})[f.tipo_id] = f.valor;
  return porFecha;
}

// valor null: vuelve a «sin apuntar». siFalta: no pisa lo que ya hubiera.
export async function guardarRegistro(pacienteId, fecha, tipo, { valor, siFalta = false }) {
  const tabla = supabase.from('registros_diarios');
  comprobar(
    valor === null
      ? await tabla.delete().eq('paciente_id', pacienteId).eq('fecha', fecha).eq('tipo_id', tipo)
      : await tabla.upsert({ paciente_id: pacienteId, fecha, tipo_id: tipo, valor }, { onConflict: CLAVE, ignoreDuplicates: siFalta })
  );
}
