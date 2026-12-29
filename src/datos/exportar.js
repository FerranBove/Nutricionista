import { supabase } from '../supabase.js';
import { leerDiccionarios } from './diccionarios.js';
import { leerMediciones } from './mediciones.js';
import { leerMenus } from './menus.js';
import { leerNotas } from './notas.js';
import { leerObjetivos } from './objetivos.js';
import { leerFicha } from './pacientes.js';
import { leerEntero } from './paginas.js';
import { leerPautas } from './pautas.js';
import { leerPlatos } from './platos.js';
import { leerComidas } from './tablero.js';

const PRIMERA = '2020-01-06';
const ULTIMA = '9999-12-31';

// Todo lo que hay de un paciente, para exportacion() de dominio/exportacion.js
export async function leerTodo(id) {
  const [ficha, objetivos, pautas, menus, registros, comidas, tablero, mediciones, notas, platos, diccionarios] = await Promise.all([
    leerFicha(id), leerObjetivos(id), leerPautas(id), leerMenus(id),
    leerEntero(() => supabase.from('registros_diarios').select('fecha, tipo_id, valor').eq('paciente_id', id).order('fecha').order('tipo_id')),
    leerComidas(id, PRIMERA, ULTIMA),
    leerEntero(() => supabase.from('tablero_huecos').select('fecha, momento, proteina_id, sugerida_id').eq('paciente_id', id).order('fecha').order('momento')),
    leerMediciones(id), leerNotas(id), leerPlatos(), leerDiccionarios()
  ]);
  if (!ficha) throw new Error('paciente_no_encontrado');
  return { ficha, objetivos, pautas, menus, registros, comidas, tablero, mediciones, notas, platos, alimentos: diccionarios.alimentos, alergenos: diccionarios.alergenos };
}
